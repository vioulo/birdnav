"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/auth";
import { resolveReport } from "@/services/users/submission-service";

function buildReportsHref(type: "success" | "error", message: string) {
  const searchParams = new URLSearchParams();
  searchParams.set(type, message);
  return `/admin/reports?${searchParams.toString()}`;
}

export async function resolveReportAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const resolution = formData.get("resolution") === "DISMISSED" ? "DISMISSED" : "RESOLVED";
  const note = String(formData.get("note") || "").trim();

  if (!id) {
    redirect(buildReportsHref("error", "举报参数无效。"));
  }

  await resolveReport({ adminId: admin.id, reportId: id, resolution, note });
  revalidatePath("/admin/reports");
  redirect(buildReportsHref("success", "举报已处理。"));
}
