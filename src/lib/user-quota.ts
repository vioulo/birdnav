import "server-only";

import { getOptionValue } from "@/lib/options";
import { prisma } from "@/lib/prisma";

export type UserQuota = {
  maxBookmarks: number;
  maxCategories: number;
  maxPublicItems: number;
};

function readQuota(value: string, fallback: number) {
  const parsed = Number.parseInt(value, 10);

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export async function getUserQuota(): Promise<UserQuota> {
  const [bookmarks, categories, publicItems] = await Promise.all([
    getOptionValue("user.max_bookmarks"),
    getOptionValue("user.max_categories"),
    getOptionValue("user.max_public_items"),
  ]);

  return {
    maxBookmarks: readQuota(bookmarks, 500),
    maxCategories: readQuota(categories, 20),
    maxPublicItems: readQuota(publicItems, 50),
  };
}

export type QuotaCheck = { ok: true } | { ok: false; message: string };

export async function assertBookmarkQuota(ownerId: number): Promise<QuotaCheck> {
  const quota = await getUserQuota();
  const count = await prisma.bookmark.count({ where: { ownerId } });

  if (count >= quota.maxBookmarks) {
    return { ok: false, message: `书签数量已达上限（${quota.maxBookmarks}）。` };
  }

  return { ok: true };
}

export async function assertCategoryQuota(ownerId: number): Promise<QuotaCheck> {
  const quota = await getUserQuota();
  const count = await prisma.userCategory.count({ where: { ownerId } });

  if (count >= quota.maxCategories) {
    return { ok: false, message: `分类数量已达上限（${quota.maxCategories}）。` };
  }

  return { ok: true };
}

export async function assertPublicQuota(ownerId: number): Promise<QuotaCheck> {
  const quota = await getUserQuota();
  const count = await prisma.bookmark.count({
    where: { ownerId, visibility: "PUBLIC", status: "ACTIVE" },
  });

  if (count >= quota.maxPublicItems) {
    return { ok: false, message: `公开条目数量已达上限（${quota.maxPublicItems}）。` };
  }

  return { ok: true };
}
