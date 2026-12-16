import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { getThemeMode } from "@/lib/theme";
import { resetPasswordWithToken } from "@/services/users/user-account-service";

async function handleReset(formData: FormData) {
  "use server";

  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (password.length < 8) {
    redirect(`/reset-password?token=${encodeURIComponent(token)}&error=password`);
  }

  if (password !== confirmPassword) {
    redirect(`/reset-password?token=${encodeURIComponent(token)}&error=confirm`);
  }

  const result = await resetPasswordWithToken(token, password);

  if (!result.ok) {
    redirect(`/reset-password?token=${encodeURIComponent(token)}&error=token`);
  }

  redirect("/login?reset=1");
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const params = await searchParams;
  const token = params.token?.trim() || "";
  const [siteTitle, footerText, footerLinksRaw, themeMode, navLinks, currentUser] =
    await Promise.all([
      getOptionValue("site.title"),
      getOptionValue("footer.copyright"),
      getOptionValue("footer.links"),
      getThemeMode(),
      getHeaderNavLinks(),
      getCurrentUser(),
    ]);

  const errorMessage =
    params.error === "password"
      ? "密码至少 8 位。"
      : params.error === "confirm"
        ? "两次输入的密码不一致。"
        : params.error === "token"
          ? "链接无效或已过期，请重新申请重置邮件。"
          : null;

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["account node", "reset"]}
        initialTheme={themeMode}
        redirectTo="/reset-password"
        navLinks={navLinks}
        currentUser={currentUser}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-md px-6 py-16">
          <div className="tech-panel-strong overflow-hidden">
            <div className="tech-grid border-b border-[var(--color-line)] px-8 py-8">
              <p className="eyebrow">BirdNav</p>
              <h1 className="mt-3 text-2xl font-semibold">设置新密码</h1>
            </div>
            {token ? (
              <form action={handleReset} className="space-y-5 px-8 py-8">
                {errorMessage ? (
                  <p className="admin-feedback is-error" role="alert">
                    {errorMessage}
                  </p>
                ) : null}
                <input type="hidden" name="token" value={token} />
                <label className="block space-y-2">
                  <span className="text-sm font-medium">新密码</span>
                  <input
                    className="input"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm font-medium">确认新密码</span>
                  <input
                    className="input"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
                <button className="button-primary w-full" type="submit">
                  更新密码
                </button>
              </form>
            ) : (
              <div className="px-8 py-8">
                <p className="text-sm leading-6 text-[var(--color-muted)]">
                  缺少重置令牌，请从邮件中的链接进入。
                </p>
                <Link className="button-secondary mt-6 inline-flex" href="/forgot-password">
                  重新申请
                </Link>
              </div>
            )}
          </div>
        </div>
      </main>

      <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
    </div>
  );
}
