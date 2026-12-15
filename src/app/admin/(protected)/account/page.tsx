import { redirect } from "next/navigation";

import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { changeAdminPassword, requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { parsePasswordChangeForm } from "@/lib/validation";

function buildAccountFeedbackHref(type: "success" | "error", message: string) {
  const searchParams = new URLSearchParams();
  searchParams.set(type, message);
  return `/admin/account?${searchParams.toString()}`;
}

async function updatePassword(formData: FormData) {
  "use server";

  const admin = await requireAdmin();
  const parsed = parsePasswordChangeForm(formData);

  if (!parsed.success) {
    redirect(
      buildAccountFeedbackHref(
        "error",
        parsed.error.issues[0]?.message || "密码信息无效。",
      ),
    );
  }

  const result = await changeAdminPassword({
    userId: admin.id,
    currentPassword: parsed.data.currentPassword,
    nextPassword: parsed.data.nextPassword,
  });

  if (!result.ok) {
    redirect(buildAccountFeedbackHref("error", result.message));
  }

  await recordAuditLog({
    userId: admin.id,
    action: "admin.password.update",
    targetType: "user",
    targetId: admin.id,
    summary: `管理员 ${admin.username} 更新了登录密码`,
    payload: {
      revokedOtherSessions: true,
    },
  });

  redirect(buildAccountFeedbackHref("success", "密码修改成功，旧会话已失效。"));
}

export default async function AdminAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const params = await searchParams;
  const admin = await requireAdmin();
  const successMessage = params.success?.trim();
  const errorMessage = params.error?.trim();

  return (
    <>
      <AdminPageHeader
        eyebrow="Account"
        title="账户安全"
        description="查看当前登录身份与权限，并定期更换后台密码。"
      />

      <AdminFeedback success={successMessage} error={errorMessage} />

      <section className="admin-account-card">
        <div className="admin-account-avatar" aria-hidden="true">
          {admin.username.slice(0, 1).toUpperCase()}
        </div>
        <div className="admin-account-profile">
          <p className="admin-account-label">登录账号</p>
          <p className="admin-account-name">{admin.username}</p>
          <p className="admin-account-meta">管理员 · ID {admin.id}</p>
        </div>
        <div className="admin-account-permission">
          <p className="admin-account-label">权限</p>
          <span className="admin-account-role">{admin.role}</span>
          <p className="admin-account-meta">可访问全部后台模块</p>
        </div>
      </section>

      <section className="admin-account-section">
        <div className="admin-account-section-head">
          <h3>修改密码</h3>
          <p>更新后其他已登录会话会失效。</p>
        </div>
        <form action={updatePassword} className="admin-record-editor admin-account-form">
          <label className="admin-edit-grid block space-y-2">
            <span className="text-sm font-medium">当前密码</span>
            <input className="input" name="currentPassword" type="password" required />
          </label>
          <label className="admin-edit-grid block space-y-2">
            <span className="text-sm font-medium">新密码</span>
            <input className="input" name="nextPassword" type="password" minLength={8} required />
          </label>
          <label className="admin-edit-grid block space-y-2">
            <span className="text-sm font-medium">确认新密码</span>
            <input className="input" name="confirmPassword" type="password" minLength={8} required />
          </label>
          <div>
            <button className="button-primary" type="submit">
              更新密码
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
