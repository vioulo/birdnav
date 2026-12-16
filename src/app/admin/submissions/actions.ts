"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/auth";
import { approveSubmission, rejectSubmission } from "@/services/users/submission-service";

function readBack(formData: FormData) {
  const searchParams = new URLSearchParams();
  const page = Math.max(1, Number(formData.get("page") || 1) || 1);
  const status = String(formData.get("status") || "PENDING");
  const keyword = String(formData.get("q") || "").trim();

  if (page > 1) searchParams.set("page", String(page));
  if (status && status !== "PENDING") searchParams.set("status", status);
  if (keyword) searchParams.set("q", keyword);

  return searchParams;
}

export async function approveSubmissionAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const catId = Number(formData.get("catId"));
  const searchParams = readBack(formData);

  if (!id || !catId) {
    searchParams.set("error", "请选择收录分类。");
    redirect(`/admin/submissions?${searchParams.toString()}`);
  }

  try {
    await approveSubmission({ adminId: admin.id, submissionId: id, catId });
  } catch (error) {
    searchParams.set("error", error instanceof Error ? error.message : "审核失败。");
    redirect(`/admin/submissions?${searchParams.toString()}`);
  }

  revalidatePath("/admin/submissions");
  revalidatePath("/");
  searchParams.set("success", "提交已通过并收录。");
  redirect(`/admin/submissions?${searchParams.toString()}`);
}

export async function rejectSubmissionAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const reason = String(formData.get("reason") || "").trim();
  const searchParams = readBack(formData);

  try {
    await rejectSubmission({ adminId: admin.id, submissionId: id, reason });
  } catch (error) {
    searchParams.set("error", error instanceof Error ? error.message : "审核失败。");
    redirect(`/admin/submissions?${searchParams.toString()}`);
  }

  revalidatePath("/admin/submissions");
  searchParams.set("success", "提交已驳回，用户会收到通知。");
  redirect(`/admin/submissions?${searchParams.toString()}`);
}
