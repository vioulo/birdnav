import "server-only";

import { Prisma } from "@prisma/client";

import { recordAuditLog } from "@/lib/audit";
import { normalizeSiteUrl } from "@/lib/bookmark-transfer";
import { queueMail } from "@/lib/mail-queue";
import { prisma } from "@/lib/prisma";
import { buildDefaultSiteSlug, createUniqueSiteSlug } from "@/lib/site-slug";
import { stripUrlParams } from "@/lib/utils";

export async function createNotification(params: {
  userId: number;
  title: string;
  body: string;
  link?: string | null;
}) {
  await prisma.notification.create({
    data: {
      userId: params.userId,
      title: params.title,
      body: params.body,
      link: params.link || null,
    },
  });

  // Best effort email; the in-app notification above is the source of truth.
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { email: true, status: true },
  });

  if (user?.email && user.status === "ACTIVE") {
    await queueMail({
      to: user.email,
      template: "notification",
      templateParams: { title: params.title, body: params.body, link: params.link ?? "" },
    }).catch(() => {});
  }
}

export async function submitBookmarkForReview(params: {
  ownerId: number;
  bookmarkId: number;
}) {
  const bookmark = await prisma.bookmark.findFirst({
    where: { id: params.bookmarkId, ownerId: params.ownerId },
  });

  if (!bookmark) {
    return { ok: false as const, message: "书签不存在。" };
  }

  if (bookmark.submissionStatus === "PENDING") {
    return { ok: false as const, message: "该收藏已在审核队列中。" };
  }

  if (bookmark.submissionStatus === "APPROVED") {
    return { ok: false as const, message: "该收藏已收录到公开导航。" };
  }

  const existingSite = await prisma.site.findUnique({
    where: { url: normalizeSiteUrl(bookmark.url) },
    select: { id: true },
  });

  await prisma.bookmark.update({
    where: { id: bookmark.id },
    data: {
      submissionStatus: "PENDING",
      submittedAt: new Date(),
      reviewedAt: null,
      reviewedById: null,
      reviewNote: null,
    },
  });

  return { ok: true as const, bookmarkId: bookmark.id, duplicateOfSiteId: existingSite?.id };
}

async function ensurePublicSite(params: {
  bookmark: {
    id: number;
    title: string;
    url: string;
    note: string | null;
    iconUrl: string | null;
  };
  catId: number;
}) {
  const normalizedUrl = normalizeSiteUrl(params.bookmark.url);
  const existingSite = await prisma.site.findUnique({
    where: { url: normalizedUrl },
  });

  if (existingSite) {
    return { site: existingSite, created: false };
  }

  try {
    const site = await prisma.site.create({
      data: {
        catId: params.catId,
        name: params.bookmark.title.slice(0, 160),
        slug: await createUniqueSiteSlug(buildDefaultSiteSlug(normalizedUrl)),
        url: normalizedUrl,
        iconUrl: params.bookmark.iconUrl ? stripUrlParams(params.bookmark.iconUrl) : null,
        description: params.bookmark.note?.slice(0, 500) || null,
        isPublished: true,
        publishedAt: new Date(),
      },
    });

    return { site, created: true };
  } catch (error) {
    // Concurrent approvals of the same URL can race on the unique index.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const site = await prisma.site.findUniqueOrThrow({ where: { url: normalizedUrl } });
      return { site, created: false };
    }

    throw error;
  }
}

export async function approveSubmission(params: {
  adminId: number;
  bookmarkId: number;
  catId: number;
}) {
  const bookmark = await prisma.bookmark.findUnique({
    where: { id: params.bookmarkId },
  });

  if (!bookmark || bookmark.submissionStatus !== "PENDING") {
    throw new Error("提交不存在或已处理。");
  }

  const { site, created } = await ensurePublicSite({
    bookmark: {
      id: bookmark.id,
      title: bookmark.title,
      url: bookmark.url,
      note: bookmark.note,
      iconUrl: bookmark.iconUrl,
    },
    catId: params.catId,
  });

  await prisma.bookmark.update({
    where: { id: bookmark.id },
    data: {
      submissionStatus: "APPROVED",
      siteId: site.id,
      visibility: "PUBLIC",
      status: "ACTIVE",
      reviewedById: params.adminId,
      reviewedAt: new Date(),
      reviewNote: null,
    },
  });

  await recordAuditLog({
    userId: params.adminId,
    action: "submission.approve",
    targetType: "bookmark",
    targetId: bookmark.id,
    summary: `通过提交 ${bookmark.title}`,
    payload: { siteId: site.id, createdSite: created },
  });

  await createNotification({
    userId: bookmark.ownerId,
    title: "提交已通过",
    body: `你提交的「${bookmark.title}」已收录到导航站。`,
    link: `/site/${site.slug}`,
  });
}

export async function rejectSubmission(params: {
  adminId: number;
  bookmarkId: number;
  reason: string;
}) {
  const reason = params.reason.trim().slice(0, 500);

  if (!reason) {
    throw new Error("驳回必须填写原因。");
  }

  const bookmark = await prisma.bookmark.findUnique({
    where: { id: params.bookmarkId },
  });

  if (!bookmark || bookmark.submissionStatus !== "PENDING") {
    throw new Error("提交不存在或已处理。");
  }

  await prisma.bookmark.update({
    where: { id: bookmark.id },
    data: {
      submissionStatus: "REJECTED",
      reviewNote: reason,
      reviewedById: params.adminId,
      reviewedAt: new Date(),
    },
  });

  await recordAuditLog({
    userId: params.adminId,
    action: "submission.reject",
    targetType: "bookmark",
    targetId: bookmark.id,
    summary: `驳回提交 ${bookmark.title}`,
    payload: { reason },
  });

  await createNotification({
    userId: bookmark.ownerId,
    title: "提交被驳回",
    body: `「${bookmark.title}」未通过审核：${reason}`,
    link: "/me/bookmarks",
  });
}

export async function markNotificationsRead(userId: number) {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}
