"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { buildMeHref } from "@/app/me/schema";
import { logoutSession, requireUser } from "@/lib/auth";
import { discoverSiteIconUrl } from "@/lib/site-icon";
import {
  markNotificationsRead,
  submitBookmarkForReview,
} from "@/services/users/submission-service";
import { importBookmarksHtml, IMPORT_MAX_BYTES } from "@/services/users/user-transfer-service";
import {
  createOwnBookmark,
  createOwnCategory,
  deleteOwnBookmark,
  deleteOwnCategory,
  moveOwnBookmark,
  moveOwnCategory,
  setOwnBookmarkVisibility,
  updateOwnBookmark,
  updateOwnCategory,
} from "@/services/users/user-space-service";

function readReturnPath(formData: FormData) {
  return {
    page: Math.max(1, Number(formData.get("page") || 1) || 1),
    cat: String(formData.get("cat") || "").trim(),
    q: String(formData.get("q") || "").trim(),
  };
}

function readBookmarkForm(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const iconUrl = String(formData.get("iconUrl") ?? "").trim();
  const catIdRaw = String(formData.get("catId") ?? "").trim();
  const visibility = formData.get("visibility") === "PUBLIC" ? "PUBLIC" : "PRIVATE";
  const catId = catIdRaw ? Number(catIdRaw) : null;

  if (!title || title.length > 160) {
    throw new Error("标题不能为空且不能超过 160 字。");
  }

  if (!/^https?:\/\//i.test(url) || url.length > 500) {
    throw new Error("链接必须以 http:// 或 https:// 开头。");
  }

  if (note.length > 500 || iconUrl.length > 500) {
    throw new Error("备注或图标地址过长。");
  }

  return { title, url, note, iconUrl, catId, visibility } as const;
}

function revalidateSpacePaths() {
  revalidatePath("/me");
}

export async function createCategoryAction(formData: FormData) {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const back = readReturnPath(formData);

  if (!name || name.length > 120) {
    redirect(buildMeHref({ ...back, error: "分类名称不能为空且不能超过 120 字。" }));
  }

  try {
    await createOwnCategory(user.id, name);
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建分类失败。";
    redirect(buildMeHref({ ...back, error: message }));
  }

  revalidateSpacePaths();
  redirect(buildMeHref({ ...back, success: "分类已创建。" }));
}

export async function updateCategoryAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  const back = readReturnPath(formData);

  if (!id || !name) {
    redirect(buildMeHref({ ...back, error: "分类参数无效。" }));
  }

  try {
    await updateOwnCategory(user.id, id, name);
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新分类失败。";
    redirect(buildMeHref({ ...back, error: message }));
  }

  revalidateSpacePaths();
  redirect(buildMeHref({ ...back, success: "分类已更新。" }));
}

export async function moveCategoryAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const delta = Number(formData.get("delta")) || 0;
  const back = readReturnPath(formData);

  try {
    await moveOwnCategory(user.id, id, delta);
  } catch (error) {
    const message = error instanceof Error ? error.message : "排序失败。";
    redirect(buildMeHref({ ...back, error: message }));
  }

  revalidateSpacePaths();
  redirect(buildMeHref(back));
}

export async function deleteCategoryAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const back = readReturnPath(formData);

  if (id) {
    await deleteOwnCategory(user.id, id);
  }

  revalidateSpacePaths();
  redirect(buildMeHref({ ...back, success: "分类已删除，其中书签保留为未分类。" }));
}

export async function createBookmarkAction(formData: FormData) {
  const user = await requireUser();
  const back = readReturnPath(formData);
  const input = readBookmarkForm(formData);
  const iconUrl =
    !input.iconUrl && formData.get("fetchIcon") === "on"
      ? // Reuses the SSRF-guarded fetcher used by the site admin.
        (await discoverSiteIconUrl(input.url)) ?? ""
      : input.iconUrl;

  try {
    await createOwnBookmark(user.id, { ...input, iconUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建书签失败。";
    redirect(buildMeHref({ ...back, error: message }));
  }

  revalidateSpacePaths();
  redirect(buildMeHref({ ...back, success: "书签已添加。" }));
}

export async function updateBookmarkAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const back = readReturnPath(formData);

  if (!id) {
    redirect(buildMeHref({ ...back, error: "书签参数无效。" }));
  }

  try {
    await updateOwnBookmark(user.id, id, readBookmarkForm(formData));
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新书签失败。";
    redirect(buildMeHref({ ...back, error: message }));
  }

  revalidateSpacePaths();
  redirect(buildMeHref({ ...back, success: "书签已更新。" }));
}

export async function toggleBookmarkVisibilityAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const visibility = formData.get("visibility") === "PUBLIC" ? "PUBLIC" : "PRIVATE";
  const back = readReturnPath(formData);

  try {
    await setOwnBookmarkVisibility(user.id, id, visibility);
  } catch (error) {
    const message = error instanceof Error ? error.message : "切换可见性失败。";
    redirect(buildMeHref({ ...back, error: message }));
  }

  revalidateSpacePaths();
  redirect(buildMeHref({ ...back, success: visibility === "PUBLIC" ? "已设为公开。" : "已设为私有。" }));
}

export async function moveBookmarkAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const delta = Number(formData.get("delta")) || 0;
  const back = readReturnPath(formData);

  try {
    await moveOwnBookmark(user.id, id, delta);
  } catch (error) {
    const message = error instanceof Error ? error.message : "排序失败。";
    redirect(buildMeHref({ ...back, error: message }));
  }

  revalidateSpacePaths();
  redirect(buildMeHref(back));
}

export async function deleteBookmarkAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const back = readReturnPath(formData);

  if (id) {
    await deleteOwnBookmark(user.id, id);
  }

  revalidateSpacePaths();
  redirect(buildMeHref({ ...back, success: "书签已删除。" }));
}

export async function importBookmarksAction(formData: FormData) {
  const user = await requireUser();
  const back = readReturnPath(formData);
  const file = formData.get("file");

  if (!(file instanceof File) || !file.size) {
    redirect(buildMeHref({ ...back, error: "请选择书签 HTML 文件。" }));
  }

  if (file.size > IMPORT_MAX_BYTES) {
    redirect(buildMeHref({ ...back, error: "文件超过 2 MB 上限。" }));
  }

  const result = await importBookmarksHtml(user.id, await file.text());

  if (!result.ok) {
    redirect(buildMeHref({ ...back, error: result.message }));
  }

  revalidateSpacePaths();
  redirect(
    buildMeHref({
      ...back,
      success: `导入完成：新增 ${result.created} 条，跳过 ${result.skipped} 条，分类 ${result.folders} 个。`,
    }),
  );
}

export async function submitBookmarkAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const note = String(formData.get("note") || "").trim();
  const back = readReturnPath(formData);

  if (!id) {
    redirect(buildMeHref({ ...back, error: "书签参数无效。" }));
  }

  const result = await submitBookmarkForReview({ ownerId: user.id, bookmarkId: id, note });

  if (!result.ok) {
    redirect(buildMeHref({ ...back, error: result.message }));
  }

  revalidateSpacePaths();
  redirect(
    buildMeHref({
      ...back,
      success: result.duplicateOfSiteId
        ? "该站点已收录，提交已进入审核，可用于申请更新信息。"
        : "已提交，等待管理员审核。",
    }),
  );
}

export async function markNotificationsReadAction(formData: FormData) {
  const user = await requireUser();
  const back = readReturnPath(formData);

  await markNotificationsRead(user.id);
  redirect(buildMeHref(back));
}

export async function logoutUserAction() {
  await logoutSession();
  redirect("/");
}
