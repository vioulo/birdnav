import "server-only";

import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const RATING_MIN = 0;
export const RATING_MAX = 100;

// Plain mean of every rating, rounded to one decimal. With no ratings the
// cached value stays 0 ("评分不足").
export function computeAverageRating(scores: number[]): number {
  if (!scores.length) {
    return 0;
  }

  const sum = scores.reduce((total, score) => total + score, 0);
  return Math.round((sum / scores.length) * 10) / 10;
}

export type SiteRatingSummary = {
  average: number;
  count: number;
  mine: { score: number; comment: string; updatedAt: Date } | null;
};

export async function getSiteRatingSummary(
  siteId: number,
  viewerId: number | null,
): Promise<SiteRatingSummary> {
  const [aggregate, mine] = await Promise.all([
    prisma.siteRating.aggregate({
      where: { siteId },
      _avg: { score: true },
      _count: { _all: true },
    }),
    viewerId
      ? prisma.siteRating.findUnique({
          where: { siteId_userId: { siteId, userId: viewerId } },
          select: { score: true, comment: true, updatedAt: true },
        })
      : Promise.resolve(null),
  ]);

  return {
    average: Math.round((aggregate._avg.score ?? 0) * 10) / 10,
    count: aggregate._count._all,
    mine,
  };
}

export type RateResult = { ok: true } | { ok: false; message: string };

export async function rateSite(params: {
  siteId: number;
  userId: number;
  score: number;
  comment: string;
}): Promise<RateResult> {
  const score = Math.trunc(params.score);
  const comment = params.comment.trim();

  if (!Number.isFinite(score) || score < RATING_MIN || score > RATING_MAX) {
    return { ok: false, message: `评分需在 ${RATING_MIN}–${RATING_MAX} 之间。` };
  }

  if (!comment) {
    return { ok: false, message: "请填写评分说明。" };
  }

  const site = await prisma.site.findFirst({
    where: { id: params.siteId, isPublished: true },
    select: { id: true, name: true },
  });

  if (!site) {
    return { ok: false, message: "站点不存在。" };
  }

  await prisma.siteRating.upsert({
    where: { siteId_userId: { siteId: site.id, userId: params.userId } },
    create: {
      siteId: site.id,
      userId: params.userId,
      score,
      comment: comment.slice(0, 500),
    },
    update: { score, comment: comment.slice(0, 500) },
  });

  // Recompute the cached aggregate from the log table (the source of truth).
  const scores = await prisma.siteRating.findMany({
    where: { siteId: site.id },
    select: { score: true },
  });

  await prisma.site.update({
    where: { id: site.id },
    data: {
      rating: computeAverageRating(scores.map((item) => item.score)),
      ratingCount: scores.length,
    },
  });

  await recordAuditLog({
    userId: params.userId,
    action: "site.rate",
    targetType: "site",
    targetId: site.id,
    summary: `评分站点 ${site.name}：${score}`,
    payload: { score },
  });

  return { ok: true };
}

export async function listSiteRatings(siteId: number, take = 20) {
  return prisma.siteRating.findMany({
    where: { siteId },
    orderBy: { updatedAt: "desc" },
    take,
    select: {
      id: true,
      score: true,
      comment: true,
      updatedAt: true,
      user: { select: { username: true, slug: true } },
    },
  });
}
