import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AdminFeedback } from "@/components/admin-feedback";
import { changeUserPassword, logoutSession, requireUser, verifyPassword } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { prisma } from "@/lib/prisma";
import { getThemeMode } from "@/lib/theme";
import { deleteOwnAccount } from "@/services/users/user-account-service";

async function changePasswordAction(formData: FormData) {
  "use server";

  const user = await requireUser();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const nextPassword = String(formData.get("nextPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (nextPassword.length < 8) {
    redirect("/account?error=password");
  }

  if (nextPassword !== confirmPassword) {
    redirect("/account?error=confirm");
  }

  const result = await changeUserPassword({
    userId: user.id,
    currentPassword,
    nextPassword,
  });

  if (!result.ok) {
    redirect(`/account?error=${encodeURIComponent(result.message)}`);
  }

  redirect("/login?passwordChanged=1");
}

async function updateProfileAction(formData: FormData) {
  "use server";

  const user = await requireUser();
  const displayName = String(formData.get("displayName") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const avatarUrl = String(formData.get("avatarUrl") ?? "").trim();
  const profileVisibility =
    formData.get("profileVisibility") === "PUBLIC" ? "PUBLIC" : "PRIVATE";

  if (displayName.length > 120 || bio.length > 500 || avatarUrl.length > 500) {
    redirect("/account?error=profile");
  }

  const publicProfiles = (await getOptionValue("user.public_profiles")) === "true";

  if (profileVisibility === "PUBLIC" && !publicProfiles) {
    redirect("/account?error=disabled");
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

  redirect("/account?success=profile");
}

async function deleteAccountAction(formData: FormData) {
  "use server";

  const user = await requireUser();
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (user.role === "ADMIN") {
    redirect("/account?error=admin");
  }

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });

  if (!record || !verifyPassword(confirmPassword, record.passwordHash)) {
    redirect("/account?error=current");
  }

  await deleteOwnAccount(user.id);
  await logoutSession();
  redirect("/?deleted=1");
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [profile, siteTitle, footerText, footerLinksRaw, themeMode, navLinks, publicProfiles] =
    await Promise.all([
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
      getOptionValue("site.title"),
      getOptionValue("footer.copyright"),
      getOptionValue("footer.links"),
      getThemeMode(),
      getHeaderNavLinks(),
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

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["account node", "settings"]}
        initialTheme={themeMode}
        redirectTo="/account"
        navLinks={navLinks}
        currentUser={user}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-3xl space-y-8 px-6 py-12">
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

          <section className="tech-panel-strong overflow-hidden">
            <div className="tech-grid border-b border-[var(--color-line)] px-8 py-6">
              <p className="eyebrow">Profile</p>
              <h1 className="mt-2 text-2xl font-semibold">账户设置</h1>
              <p className="mt-2 text-sm text-[var(--color-muted)]">
                @{profile.username} · {profile.email ?? "未绑定邮箱"} ·{" "}
                {profile.emailVerifiedAt ? "邮箱已验证" : "邮箱未验证"}
              </p>
            </div>
            <form action={updateProfileAction} className="grid gap-4 px-8 py-6 sm:grid-cols-2">
              <label className="admin-field">
                <span>显示名称</span>
                <input className="input" name="displayName" defaultValue={profile.displayName ?? ""} maxLength={120} />
              </label>
              <label className="admin-field">
                <span>头像地址</span>
                <input className="input" name="avatarUrl" defaultValue={profile.avatarUrl ?? ""} maxLength={500} />
              </label>
              <label className="admin-field sm:col-span-2">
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
              <div className="flex items-end">
                <button className="button-primary" type="submit">
                  保存资料
                </button>
              </div>
            </form>
          </section>

          <section className="tech-panel-strong overflow-hidden">
            <div className="border-b border-[var(--color-line)] px-8 py-5">
              <h2 className="text-lg font-semibold">修改密码</h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                修改后需要重新登录。
              </p>
            </div>
            <form action={changePasswordAction} className="grid gap-4 px-8 py-6 sm:grid-cols-3">
              <label className="admin-field">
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
              <div className="sm:col-span-3">
                <button className="button-primary" type="submit">
                  更新密码
                </button>
              </div>
            </form>
          </section>

          {user.role !== "ADMIN" ? (
            <section className="tech-panel-strong overflow-hidden">
              <div className="border-b border-[var(--color-line)] px-8 py-5">
                <h2 className="text-lg font-semibold text-[var(--color-error)]">注销账号</h2>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  注销后邮箱会被释放，个人页与书签不再可见，且不可恢复。
                </p>
              </div>
              <form action={deleteAccountAction} className="flex flex-wrap items-end gap-4 px-8 py-6">
                <label className="admin-field">
                  <span>输入当前密码确认</span>
                  <input className="input" name="confirmPassword" type="password" autoComplete="current-password" required />
                </label>
                <button className="button-danger" type="submit">
                  注销账号
                </button>
              </form>
            </section>
          ) : null}

          <p className="text-sm">
            <Link className="admin-text-link" href="/me">
              返回个人空间
            </Link>
          </p>
        </div>
      </main>

      <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
    </div>
  );
}
