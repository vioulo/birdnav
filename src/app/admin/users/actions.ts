"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { buildUsersFeedbackHref } from "@/app/admin/users/schema";
import { requireAdmin } from "@/lib/auth";
import {
  parseUserCreateForm,
  parseUserPasswordResetForm,
  parseUserRoleUpdateForm,
  parseUserStatusUpdateForm,
} from "@/lib/validation";
import {
  createAdminUser,
  getUserActionErrorMessage,
  resetAdminUserPassword,
  updateAdminUserRole,
  updateAdminUserStatus,
} from "@/services/users/user-admin-service";

function revalidateUserAdminPaths() {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
}

function readPageAndKeyword(formData: FormData) {
  return {
    page: Math.max(1, Number(formData.get("page") || 1) || 1),
    keyword: String(formData.get("q") || "").trim(),
  };
}

export async function createUserAction(formData: FormData) {
  const admin = await requireAdmin();
  const { page, keyword } = readPageAndKeyword(formData);
  const parsed = parseUserCreateForm(formData);

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "参数无效。";
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  try {
    await createAdminUser({
      adminId: admin.id,
      username: parsed.data.username,
      email: parsed.data.email,
      password: parsed.data.password,
      role: parsed.data.role,
    });
  } catch (error) {
    const message = getUserActionErrorMessage(error, "创建用户失败。");
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  revalidateUserAdminPaths();
  redirect(buildUsersFeedbackHref(page, "success", "用户已创建。", keyword));
}

export async function updateUserRoleAction(formData: FormData) {
  const admin = await requireAdmin();
  const { page, keyword } = readPageAndKeyword(formData);
  const parsed = parseUserRoleUpdateForm(formData);

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "参数无效。";
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  try {
    await updateAdminUserRole({
      adminId: admin.id,
      userId: parsed.data.userId,
      role: parsed.data.role,
    });
  } catch (error) {
    const message = getUserActionErrorMessage(error, "角色更新失败。");
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  revalidateUserAdminPaths();
  redirect(buildUsersFeedbackHref(page, "success", "角色更新成功。", keyword));
}

export async function updateUserStatusAction(formData: FormData) {
  const admin = await requireAdmin();
  const { page, keyword } = readPageAndKeyword(formData);
  const parsed = parseUserStatusUpdateForm(formData);

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "参数无效。";
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  try {
    await updateAdminUserStatus({
      adminId: admin.id,
      userId: parsed.data.userId,
      status: parsed.data.status,
    });
  } catch (error) {
    const message = getUserActionErrorMessage(error, "状态更新失败。");
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  revalidateUserAdminPaths();
  redirect(buildUsersFeedbackHref(page, "success", "状态更新成功。", keyword));
}

export async function resetUserPasswordAction(formData: FormData) {
  const admin = await requireAdmin();
  const { page, keyword } = readPageAndKeyword(formData);
  const parsed = parseUserPasswordResetForm(formData);

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "参数无效。";
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  try {
    await resetAdminUserPassword({
      adminId: admin.id,
      userId: parsed.data.userId,
      nextPassword: parsed.data.nextPassword,
    });
  } catch (error) {
    const message = getUserActionErrorMessage(error, "密码重置失败。");
    redirect(buildUsersFeedbackHref(page, "error", message, keyword));
  }

  revalidateUserAdminPaths();
  redirect(buildUsersFeedbackHref(page, "success", "密码已重置，该用户会话已失效。", keyword));
}
