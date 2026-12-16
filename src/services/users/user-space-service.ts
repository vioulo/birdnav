import "server-only";

import type { ContentStatus, Visibility } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { assertBookmarkQuota, assertCategoryQuota, assertPublicQuota } from "@/lib/user-quota";

export type BookmarkInput = {
  title: string;
  url: string;
  note?: string;
  iconUrl?: string | null;
  catId?: number | null;
  visibility: Visibility;
};

async function nextSortOrder(ownerId: number, catId: number | null) {
  const last = await prisma.bookmark.findFirst({
    where: { ownerId, catId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  return (last?.sortOrder ?? -1) + 1;
}

async function assertOwnedCategory(ownerId: number, catId: number | null | undefined) {
  if (!catId) {
    return;
  }

  const category = await prisma.userCategory.findUnique({
    where: { id: catId },
    select: { ownerId: true },
  });

  if (!category || category.ownerId !== ownerId) {
    throw new Error("分类不存在或无权使用。");
  }
}

export async function createOwnCategory(ownerId: number, name: string) {
  const quota = await assertCategoryQuota(ownerId);

  if (!quota.ok) {
    throw new Error(quota.message);
  }

  const last = await prisma.userCategory.findFirst({
    where: { ownerId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  return prisma.userCategory.create({
    data: { ownerId, name, sortOrder: (last?.sortOrder ?? -1) + 1 },
  });
}

export async function updateOwnCategory(ownerId: number, categoryId: number, name: string) {
  const result = await prisma.userCategory.updateMany({
    where: { id: categoryId, ownerId },
    data: { name },
  });

  if (!result.count) {
    throw new Error("分类不存在。");
  }
}

export async function moveOwnCategory(ownerId: number, categoryId: number, delta: number) {
  const current = await prisma.userCategory.findFirst({
    where: { id: categoryId, ownerId },
    select: { id: true, sortOrder: true },
  });

  if (!current) {
    throw new Error("分类不存在。");
  }

  const neighbor = await prisma.userCategory.findFirst({
    where: {
      ownerId,
      sortOrder: delta > 0 ? { gt: current.sortOrder } : { lt: current.sortOrder },
    },
    orderBy: { sortOrder: delta > 0 ? "asc" : "desc" },
    select: { id: true, sortOrder: true },
  });

  if (!neighbor) {
    return;
  }

  await prisma.$transaction([
    prisma.userCategory.update({ where: { id: current.id }, data: { sortOrder: neighbor.sortOrder } }),
    prisma.userCategory.update({ where: { id: neighbor.id }, data: { sortOrder: current.sortOrder } }),
  ]);
}

export async function deleteOwnCategory(ownerId: number, categoryId: number) {
  await prisma.userCategory.deleteMany({ where: { id: categoryId, ownerId } });
}

export async function createOwnBookmark(ownerId: number, input: BookmarkInput) {
  const quota = await assertBookmarkQuota(ownerId);

  if (!quota.ok) {
    throw new Error(quota.message);
  }

  if (input.visibility === "PUBLIC") {
    const publicQuota = await assertPublicQuota(ownerId);

    if (!publicQuota.ok) {
      throw new Error(publicQuota.message);
    }
  }

  await assertOwnedCategory(ownerId, input.catId);

  return prisma.bookmark.create({
    data: {
      ownerId,
      title: input.title,
      url: input.url,
      note: input.note || null,
      iconUrl: input.iconUrl || null,
      catId: input.catId || null,
      visibility: input.visibility,
      sortOrder: await nextSortOrder(ownerId, input.catId || null),
    },
  });
}

export async function updateOwnBookmark(ownerId: number, bookmarkId: number, input: BookmarkInput) {
  const existing = await prisma.bookmark.findFirst({
    where: { id: bookmarkId, ownerId },
    select: { visibility: true },
  });

  if (!existing) {
    throw new Error("书签不存在。");
  }

  if (input.visibility === "PUBLIC" && existing.visibility !== "PUBLIC") {
    const publicQuota = await assertPublicQuota(ownerId);

    if (!publicQuota.ok) {
      throw new Error(publicQuota.message);
    }
  }

  await assertOwnedCategory(ownerId, input.catId);

  await prisma.bookmark.updateMany({
    where: { id: bookmarkId, ownerId },
    data: {
      title: input.title,
      url: input.url,
      note: input.note || null,
      iconUrl: input.iconUrl || null,
      catId: input.catId || null,
      visibility: input.visibility,
    },
  });
}

export async function setOwnBookmarkVisibility(
  ownerId: number,
  bookmarkId: number,
  visibility: Visibility,
) {
  const existing = await prisma.bookmark.findFirst({
    where: { id: bookmarkId, ownerId },
    select: { visibility: true },
  });

  if (!existing) {
    throw new Error("书签不存在。");
  }

  if (visibility === "PUBLIC" && existing.visibility !== "PUBLIC") {
    const publicQuota = await assertPublicQuota(ownerId);

    if (!publicQuota.ok) {
      throw new Error(publicQuota.message);
    }
  }

  await prisma.bookmark.updateMany({
    where: { id: bookmarkId, ownerId },
    data: { visibility },
  });
}

export async function moveOwnBookmark(ownerId: number, bookmarkId: number, delta: number) {
  const current = await prisma.bookmark.findFirst({
    where: { id: bookmarkId, ownerId },
    select: { id: true, catId: true, sortOrder: true },
  });

  if (!current) {
    throw new Error("书签不存在。");
  }

  const neighbor = await prisma.bookmark.findFirst({
    where: {
      ownerId,
      catId: current.catId,
      sortOrder: delta > 0 ? { gt: current.sortOrder } : { lt: current.sortOrder },
    },
    orderBy: { sortOrder: delta > 0 ? "asc" : "desc" },
    select: { id: true, sortOrder: true },
  });

  if (!neighbor) {
    return;
  }

  await prisma.$transaction([
    prisma.bookmark.update({ where: { id: current.id }, data: { sortOrder: neighbor.sortOrder } }),
    prisma.bookmark.update({ where: { id: neighbor.id }, data: { sortOrder: current.sortOrder } }),
  ]);
}

export async function deleteOwnBookmark(ownerId: number, bookmarkId: number) {
  await prisma.bookmark.deleteMany({ where: { id: bookmarkId, ownerId } });
}

export async function setOwnBookmarkStatus(
  ownerId: number,
  bookmarkId: number,
  status: ContentStatus,
) {
  await prisma.bookmark.updateMany({ where: { id: bookmarkId, ownerId }, data: { status } });
}
