"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

function buildHref(userId: number, type: "success" | "error", message: string) {
  const searchParams = new URLSearchParams();
  searchParams.set(type, message);
  return `/admin/users/${userId}?${searchParams.toString()}`;
}

export async function hideUserBookmarkAction(formData: FormData) {
  const admin = await requireAdmin();
  const userId = Number(formData.get("userId"));
  const bookmarkId = Number(formData.get("id"));
  const hide = formData.get("hide") === "1";

  if (!userId || !bookmarkId) {
    redirect(buildHref(userId, "error", "参数无效。"));
  }

  const bookmark = await prisma.bookmark.update({
    where: { id: bookmarkId },
    data: { status: hide ? "HIDDEN" : "ACTIVE" },
  });

  await recordAuditLog({
    userId: admin.id,
    action: hide ? "bookmark.hide" : "bookmark.restore",
    targetType: "bookmark",
    targetId: bookmark.id,
    summary: `${hide ? "隐藏" : "恢复"}用户书签 ${bookmark.title}`,
    payload: { ownerId: bookmark.ownerId },
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath(`/u`);
  redirect(buildHref(userId, "success", hide ? "书签已隐藏。" : "书签已恢复。"));
}

export async function hideAllUserContentAction(formData: FormData) {
  const admin = await requireAdmin();
  const userId = Number(formData.get("userId"));

  if (!userId) {
    redirect(buildHref(userId, "error", "参数无效。"));
  }

  if (admin.id === userId) {
    redirect(buildHref(userId, "error", "不能处理自己的内容。"));
  }

  const [bookmarks, sites] = await prisma.$transaction([
    prisma.bookmark.updateMany({
      where: { ownerId: userId, status: { not: "HIDDEN" } },
      data: { status: "HIDDEN" },
    }),
    prisma.site.updateMany({
      where: { submissions: { some: { ownerId: userId, status: "APPROVED" } } },
      data: { isPublished: false },
    }),
  ]);

  await recordAuditLog({
    userId: admin.id,
    action: "user.content.hide_all",
    targetType: "user",
    targetId: userId,
    summary: `下架用户 #${userId} 的全部内容`,
    payload: { bookmarks: bookmarks.count, sites: sites.count },
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/");
  redirect(buildHref(userId, "success", `已下架 ${bookmarks.count} 条书签、${sites.count} 个站点。`));
}
