"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { rateSite } from "@/services/users/rating-service";

export async function rateSiteAction(formData: FormData) {
  const user = await requireUser();
  const siteId = Number(formData.get("siteId"));
  const slug = String(formData.get("slug") || "");
  const back = `/site/${encodeURIComponent(slug)}`;

  if (!siteId) {
    redirect(`${back}?ratingError=${encodeURIComponent("站点参数无效。")}`);
  }

  const result = await rateSite({
    siteId,
    userId: user.id,
    score: Number(formData.get("score")),
    comment: String(formData.get("comment") || ""),
  });

  if (!result.ok) {
    redirect(`${back}?ratingError=${encodeURIComponent(result.message)}#ratings`);
  }

  revalidatePath(back);
  redirect(`${back}?ratingSuccess=${encodeURIComponent("评分已保存。")}#ratings`);
}
