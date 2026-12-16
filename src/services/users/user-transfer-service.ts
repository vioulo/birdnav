import "server-only";

import { normalizeBookmarkUrl, parseNetscapeBookmarks } from "@/lib/bookmark-transfer";
import { prisma } from "@/lib/prisma";
import { assertBookmarkQuota } from "@/lib/user-quota";

export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_MAX_ITEMS = 5000;
const IMPORT_CHUNK_SIZE = 200;

export type ImportResult =
  | { ok: true; created: number; skipped: number; folders: number }
  | { ok: false; message: string };

export async function importBookmarksHtml(ownerId: number, html: string): Promise<ImportResult> {
  if (Buffer.byteLength(html, "utf8") > IMPORT_MAX_BYTES) {
    return { ok: false, message: "文件超过 2 MB 上限。" };
  }

  const parsed = parseNetscapeBookmarks(html);

  if (parsed.length > IMPORT_MAX_ITEMS) {
    return { ok: false, message: `条目超过 ${IMPORT_MAX_ITEMS} 条上限。` };
  }

  const quota = await assertBookmarkQuota(ownerId);

  if (!quota.ok) {
    return { ok: false, message: quota.message };
  }

  // Deduplicate inside the file and against what the user already has.
  const existing = await prisma.bookmark.findMany({
    where: { ownerId },
    select: { url: true },
  });
  const seen = new Set(existing.map((bookmark) => normalizeBookmarkUrl(bookmark.url)));
  const unique: Array<{ title: string; url: string; note: string; folder: string }> = [];

  for (const item of parsed) {
    const key = normalizeBookmarkUrl(item.url);

    if (!key || seen.has(key)) {
      continue;
    }

    seen.add(key);
    unique.push(item);
  }

  if (!unique.length) {
    return { ok: true, created: 0, skipped: parsed.length, folders: 0 };
  }

  const folderNames = [...new Set(unique.map((item) => item.folder).filter(Boolean))];
  const categoryByFolder = new Map<string, number>();
  const existingCategories = await prisma.userCategory.findMany({
    where: { ownerId },
    select: { id: true, name: true },
  });
  const categoryByName = new Map(existingCategories.map((category) => [category.name, category.id]));
  let nextSortOrder = existingCategories.length;

  for (const folder of folderNames) {
    const name = folder.split(" / ").at(-1)?.slice(0, 120) || folder.slice(0, 120);
    let categoryId = categoryByName.get(name);

    if (!categoryId) {
      const category = await prisma.userCategory.create({
        data: { ownerId, name, sortOrder: nextSortOrder++ },
      });
      categoryId = category.id;
      categoryByName.set(name, categoryId);
    }

    categoryByFolder.set(folder, categoryId);
  }

  // Chunked writes keep a large import from building one huge statement.
  let created = 0;

  for (let offset = 0; offset < unique.length; offset += IMPORT_CHUNK_SIZE) {
    const chunk = unique.slice(offset, offset + IMPORT_CHUNK_SIZE);

    await prisma.$transaction(
      chunk.map((item, index) =>
        prisma.bookmark.create({
          data: {
            ownerId,
            title: item.title.slice(0, 160),
            url: item.url.slice(0, 500),
            note: item.note.slice(0, 500) || null,
            catId: categoryByFolder.get(item.folder) ?? null,
            visibility: "PRIVATE",
            sortOrder: offset + index,
          },
        }),
      ),
    );

    created += chunk.length;
  }

  return { ok: true, created, skipped: parsed.length - created, folders: folderNames.length };
}

export async function exportBookmarks(ownerId: number) {
  return prisma.userCategory.findMany({
    where: { ownerId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: {
      bookmarks: {
        where: { status: { not: "REJECTED" } },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
  });
}

export async function exportUncategorizedBookmarks(ownerId: number) {
  return prisma.bookmark.findMany({
    where: { ownerId, catId: null, status: { not: "REJECTED" } },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
}
