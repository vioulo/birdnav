import { redirect } from "next/navigation";

import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { AdminSettingsTabs, type SettingsTab } from "@/components/admin-settings-tabs";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { ConsoleNav } from "@/components/console-nav";
import { ConsoleShell } from "@/components/console-shell";
import { SubmitButton } from "@/components/submit-button";
import { changeUserPassword, logoutSession, requireUser, verifyPassword } from "@/lib/auth";
import { buildUserConsoleNav } from "@/lib/console-nav";
import { getOptionValue } from "@/lib/options";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { stripUrlParams } from "@/lib/utils";
import { emailBindingSchema } from "@/lib/validation";
import { bindUserEmail, deleteOwnAccount } from "@/services/users/user-account-service";

async function bindEmailAction(formData: FormData) {
  "use server";

  const user = await requireUser();
  const parsed = emailBindingSchema.safeParse({
    email: formData.get("email"),
    currentPassword: formData.get("currentPassword"),
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "邮箱信息无效。";
    redirect(`/account?error=${encodeURIComponent(message)}&tab=security`);
  }

  const result = await bindUserEmail({
    userId: user.id,
    email: parsed.data.email,
    currentPassword: parsed.data.currentPassword,
  });

  if (!result.ok) {
    redirect(`/account?error=${encodeURIComponent(result.message)}&tab=security`);
  }

  const message = result.verificationRequired
    ? result.verificationSent
      ? "邮箱已更新，验证邮件已发送。"
      : "邮箱已更新，但验证邮件发送失败，请检查邮件配置。"
    : "邮箱已更新。";

  redirect(`/account?success=${encodeURIComponent(message)}&tab=security`);
}

async function changePasswordAction(formData: FormData) {
  "use server";

  const user = await requireUser();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const nextPassword = String(formData.get("nextPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (nextPassword.length < 8) {
    redirect("/account?error=password&tab=security");
  }

  if (nextPassword !== confirmPassword) {
    redirect("/account?error=confirm&tab=security");
  }

  const result = await changeUserPassword({
    userId: user.id,
    currentPassword,
    nextPassword,
  });

  if (!result.ok) {
    redirect(`/account?error=${encodeURIComponent(result.message)}&tab=security`);
  }

  redirect("/login?passwordChanged=1");
}

async function updateProfileAction(formData: FormData) {
  "use server";

  const user = await requireUser();
  const displayName = String(formData.get("displayName") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const avatarUrl = stripUrlParams(String(formData.get("avatarUrl") ?? "").trim());
  const profileVisibility =
    formData.get("profileVisibility") === "PUBLIC" ? "PUBLIC" : "PRIVATE";

  if (displayName.length > 120 || bio.length > 500 || avatarUrl.length > 500) {
    redirect("/account?error=profile&tab=profile");
  }

  const publicProfiles = (await getOptionValue("user.public_profiles")) === "true";

  if (profileVisibility === "PUBLIC" && !publicProfiles) {
    redirect("/account?error=disabled&tab=profile");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      displayName: displayName || null,
      bio: bio || null,
      avatarUrl: avatarUrl || null,
      profileVisibility,
    },
  });

  redirect("/account?success=profile&tab=profile");
}

async function deleteAccountAction(formData: FormData) {
  "use server";

  const user = await requireUser();
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (user.role === "ADMIN") {
    redirect("/account?error=admin&tab=danger");
  }

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });

  if (!record || !verifyPassword(confirmPassword, record.passwordHash)) {
    redirect("/account?error=current&tab=danger");
  }

  await deleteOwnAccount(user.id);
  await logoutSession();
  redirect("/?deleted=1");
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string; tab?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [profile, publicProfiles] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        username: true,
        email: true,
        emailVerifiedAt: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        slug: true,
        profileVisibility: true,
        createdAt: true,
      },
    }),
    getOptionValue("user.public_profiles"),
  ]);

  if (!profile) {
    redirect("/login");
  }

  const errorMessage =
    params.error === "password"
      ? "新密码至少 8 位。"
      : params.error === "confirm"
        ? "两次输入的新密码不一致。"
        : params.error === "profile"
          ? "资料内容过长。"
          : params.error === "disabled"
            ? "管理员已关闭公开个人页。"
            : params.error === "admin"
              ? "管理员账号不能在这里注销，请到后台处理。"
              : params.error === "current"
                ? "当前密码不正确。"
                : params.error
                  ? decodeURIComponent(params.error)
                  : null;

  const consoleNav = buildUserConsoleNav({
    slug: profile.slug,
    canEnterAdmin: can(user, "admin:access"),
  });

  const tabs: SettingsTab[] = [
    {
      id: "profile",
      label: "个人资料",
      hint: "公开展示与个人简介",
      content: (
        <form action={updateProfileAction} className="admin-settings-grid">
          <label className="admin-field">
            <span>显示名称</span>
            <input className="input" name="displayName" defaultValue={profile.displayName ?? ""} maxLength={120} />
          </label>
          <label className="admin-field">
            <span>头像地址</span>
            <input className="input" name="avatarUrl" defaultValue={profile.avatarUrl ?? ""} maxLength={500} />
          </label>
          <label className="admin-field lg:col-span-2">
            <span>个人简介</span>
            <textarea className="input min-h-24 resize-y" name="bio" defaultValue={profile.bio ?? ""} maxLength={500} />
          </label>
          <label className="admin-field">
            <span>个人页可见性</span>
            <select className="input" name="profileVisibility" defaultValue={profile.profileVisibility}>
              <option value="PRIVATE">私有（仅本人）</option>
              <option value="PUBLIC">公开</option>
            </select>
            {publicProfiles !== "true" ? (
              <small className="admin-settings-note">管理员已关闭公开个人页。</small>
            ) : null}
          </label>
          <div className="admin-settings-submit-actions lg:col-span-2">
            <SubmitButton className="button-primary" loadingText="保存中...">
              保存资料
            </SubmitButton>
          </div>
        </form>
      ),
    },
    {
      id: "security",
      label: "账户安全",
      hint: "邮箱绑定与登录密码",
      content: (
        <div className="space-y-3">
          <form action={bindEmailAction} className="admin-settings-grid">
            <div className="admin-field lg:col-span-2">
              <span>当前邮箱</span>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm">{profile.email ?? "未绑定邮箱"}</strong>
                <span
                  className={`admin-status-pill ${
                    profile.email && profile.emailVerifiedAt ? "is-on" : ""
                  }`}
                >
                  {profile.email
                    ? profile.emailVerifiedAt
                      ? "已验证"
                      : "未验证"
                    : "未绑定"}
                </span>
              </div>
            </div>
            <label className="admin-field lg:col-span-2">
              <span>{profile.email ? "更换邮箱" : "绑定邮箱"}</span>
              <input
                className="input"
                name="email"
                type="email"
                defaultValue={profile.email ?? ""}
                maxLength={191}
                required
              />
            </label>
            <label className="admin-field lg:col-span-2">
              <span>当前密码</span>
              <input
                className="input"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
              />
              <small className="admin-settings-note">修改邮箱前需要验证当前密码。</small>
            </label>
            <div className="admin-settings-submit-actions lg:col-span-2">
              <SubmitButton className="button-primary" loadingText="保存中...">
                {profile.email ? "更新邮箱" : "绑定邮箱"}
              </SubmitButton>
            </div>
          </form>

          <form
            action={changePasswordAction}
            className="admin-settings-grid border-t border-[var(--color-line)] pt-3"
          >
            <label className="admin-field lg:col-span-2">
              <span>当前密码</span>
              <input className="input" name="currentPassword" type="password" autoComplete="current-password" required />
            </label>
            <label className="admin-field">
              <span>新密码</span>
              <input className="input" name="nextPassword" type="password" autoComplete="new-password" minLength={8} required />
            </label>
            <label className="admin-field">
              <span>确认新密码</span>
              <input className="input" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required />
            </label>
            <div className="admin-settings-submit-actions lg:col-span-2">
              <SubmitButton className="button-primary" loadingText="更新中...">
                更新密码
              </SubmitButton>
            </div>
          </form>
        </div>
      ),
    },
  ];

  if (user.role !== "ADMIN") {
    tabs.push({
      id: "danger",
      label: "注销账号",
      hint: "不可恢复的操作",
      content: (
        <form action={deleteAccountAction} className="admin-settings-grid">
          <p className="admin-settings-note lg:col-span-2">
            注销后邮箱会被释放，个人页与书签不再可见，且不可恢复。请输入当前密码确认。
          </p>
          <label className="admin-field">
            <span>当前密码</span>
            <input className="input" name="confirmPassword" type="password" autoComplete="current-password" required />
          </label>
          <div className="admin-settings-submit-actions lg:col-span-2">
            <ConfirmSubmitButton
              className="button-danger"
              confirmMessage="确认注销账号？此操作不可恢复，个人页与书签将不再可见。"
            >
              注销账号
            </ConfirmSubmitButton>
          </div>
        </form>
      ),
    });
  }

  return (
    <ConsoleShell
      username={user.username}
      role={user.role}
      nav={<ConsoleNav items={consoleNav} />}
      logoutHref="/logout"
    >
      <div className="w-full space-y-3">
        <AdminPageHeader
          eyebrow="Account"
          title="账户设置"
          description={`@${profile.username} · ${profile.email ?? "未绑定邮箱"} · ${profile.emailVerifiedAt ? "邮箱已验证" : "邮箱未验证"}`}
          meta={
            <>
              <span>{profile.slug ? `/u/${profile.slug}` : `ID ${user.id}`}</span>
              <span>{profile.profileVisibility === "PUBLIC" ? "public profile" : "private profile"}</span>
            </>
          }
        />

        <AdminFeedback
          success={
            params.success === "profile"
              ? "个人资料已保存。"
              : params.success
                ? decodeURIComponent(params.success)
                : undefined
          }
          error={errorMessage ?? undefined}
        />

        <div className="admin-settings-shell">
          <AdminSettingsTabs tabs={tabs} initialTab={params.tab} />
        </div>
      </div>
    </ConsoleShell>
  );
}
