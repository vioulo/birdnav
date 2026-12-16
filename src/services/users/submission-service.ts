import "server-only";

import { recordAuditLog } from "@/lib/audit";
import { normalizeBookmarkUrl } from "@/lib/bookmark-transfer";
import { getMailConfig, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { buildDefaultSiteSlug, createUniqueSiteSlug } from "@/lib/site-slug";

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
  const mail = await getMailConfig();

  if (user?.email && user.status === "ACTIVE" && mail.ready) {
    await sendMail(
      { to: user.email, subject: params.title, text: `${params.body}${params.link ? `\n\n${params.link}` : ""}` },
      mail.config,
    ).catch(() => {});
  }
}

export async function submitBookmarkForReview(params: {
  ownerId: number;
  bookmarkId: number;
  note?: string;
}) {
  const bookmark = await prisma.bookmark.findFirst({
    where: { id: params.bookmarkId, ownerId: params.ownerId },
  });

  if (!bookmark) {
    return { ok: false as const, message: "书签不存在。" };
  }

  const pending = await prisma.submission.findFirst({
    where: { bookmarkId: bookmark.id, status: "PENDING" },
    select: { id: true },
  });

  if (pending) {
    return { ok: false as const, message: "该收藏已在审核队列中。" };
  }

  const existingSite = await prisma.site.findFirst({
    where: { url: normalizeBookmarkUrl(bookmark.url) },
    select: { id: true },
  });

  const submission = await prisma.submission.create({
    data: {
      ownerId: params.ownerId,
      bookmarkId: bookmark.id,
      siteId: existingSite?.id ?? null,
      title: bookmark.title,
      url: bookmark.url,
      note: params.note?.slice(0, 500) || bookmark.note,
    },
  });

  return { ok: true as const, submissionId: submission.id, duplicateOfSiteId: existingSite?.id };
}

export async function approveSubmission(params: {
  adminId: number;
  submissionId: number;
  catId: number;
}) {
  const submission = await prisma.submission.findUnique({
    where: { id: params.submissionId },
  });

  if (!submission || submission.status !== "PENDING") {
    throw new Error("提交不存在或已处理。");
  }

  const existingSite = await prisma.site.findFirst({
    where: { url: normalizeBookmarkUrl(submission.url) },
  });

  const site = existingSite
    ? existingSite
    : await prisma.site.create({
        data: {
          catId: params.catId,
          name: submission.title.slice(0, 160),
          slug: await createUniqueSiteSlug(buildDefaultSiteSlug(submission.url)),
          url: submission.url.slice(0, 500),
          description: submission.note?.slice(0, 500) || null,
          isPublished: true,
          publishedAt: new Date(),
        },
      });

  await prisma.$transaction([
    prisma.submission.update({
      where: { id: submission.id },
      data: {
        status: "APPROVED",
        siteId: site.id,
        reviewedById: params.adminId,
        reviewedAt: new Date(),
      },
    }),
    prisma.bookmark.updateMany({
      where: { id: submission.bookmarkId ?? -1 },
      data: { status: "ACTIVE", siteId: site.id, visibility: "PUBLIC" },
    }),
  ]);

  await recordAuditLog({
    userId: params.adminId,
    action: "submission.approve",
    targetType: "submission",
    targetId: submission.id,
    summary: `通过提交 ${submission.title}`,
    payload: { siteId: site.id, createdSite: !existingSite },
  });

  await createNotification({
    userId: submission.ownerId,
    title: "提交已通过",
    body: `你提交的「${submission.title}」已收录到导航站。`,
    link: `/site/${site.slug}`,
  });
}

export async function rejectSubmission(params: {
  adminId: number;
  submissionId: number;
  reason: string;
}) {
  const reason = params.reason.trim().slice(0, 500);

  if (!reason) {
    throw new Error("驳回必须填写原因。");
  }

  const submission = await prisma.submission.findUnique({
    where: { id: params.submissionId },
  });

  if (!submission || submission.status !== "PENDING") {
    throw new Error("提交不存在或已处理。");
  }

  await prisma.submission.update({
    where: { id: submission.id },
    data: {
      status: "REJECTED",
      reviewNote: reason,
      reviewedById: params.adminId,
      reviewedAt: new Date(),
    },
  });

  await recordAuditLog({
    userId: params.adminId,
    action: "submission.reject",
    targetType: "submission",
    targetId: submission.id,
    summary: `驳回提交 ${submission.title}`,
    payload: { reason },
  });

  await createNotification({
    userId: submission.ownerId,
    title: "提交被驳回",
    body: `「${submission.title}」未通过审核：${reason}`,
    link: "/me",
  });
}

export async function reportTarget(params: {
  reporterId: number | null;
  targetType: "site" | "profile";
  targetId: number;
  targetLabel: string;
  reason: string;
}) {
  const reason = params.reason.trim().slice(0, 500);

  if (!reason) {
    throw new Error("请填写举报原因。");
  }

  await prisma.report.create({
    data: {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: params.targetId,
      targetLabel: params.targetLabel.slice(0, 200),
      reason,
    },
  });
}

export async function resolveReport(params: {
  adminId: number;
  reportId: number;
  resolution: "RESOLVED" | "DISMISSED";
  note?: string;
}) {
  const report = await prisma.report.update({
    where: { id: params.reportId },
    data: {
      status: params.resolution,
      resolution: params.note?.slice(0, 500) || null,
      resolvedAt: new Date(),
    },
  });

  await recordAuditLog({
    userId: params.adminId,
    action: `report.${params.resolution.toLowerCase()}`,
    targetType: "report",
    targetId: report.id,
    summary: `${params.resolution === "RESOLVED" ? "处理" : "驳回"}举报 #${report.id} ${report.targetLabel}`,
    payload: { note: params.note ?? null },
  });
}

export async function markNotificationsRead(userId: number) {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}

