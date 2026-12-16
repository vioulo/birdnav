import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { getThemeMode } from "@/lib/theme";
import { registerUser } from "@/services/users/user-account-service";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function handleRegister(formData: FormData) {
  "use server";

  const username = String(formData.get("username") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (username.length < 2 || username.length > 64) {
    redirect("/register?error=username");
  }

  if (!emailPattern.test(email) || email.length > 191) {
    redirect("/register?error=email");
  }

  if (password.length < 8 || password.length > 255) {
    redirect("/register?error=password");
  }

  if (password !== confirmPassword) {
    redirect("/register?error=confirm");
  }

  const result = await registerUser({ username, email, password });

  if (!result.ok) {
    redirect(`/register?error=${encodeURIComponent(result.message)}`);
  }

  const verificationSent = result.verificationSent ? "1" : "0";
  redirect(`/login?registered=1&verificationSent=${verificationSent}`);
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const [siteTitle, footerText, footerLinksRaw, themeMode, navLinks, registrationOpen, currentUser] =
    await Promise.all([
      getOptionValue("site.title"),
      getOptionValue("footer.copyright"),
      getOptionValue("footer.links"),
      getThemeMode(),
      getHeaderNavLinks(),
      getOptionValue("user.registration_open"),
      getCurrentUser(),
    ]);

  if (registrationOpen !== "true") {
    return (
      <div className="flex min-h-screen flex-col text-foreground">
        <SiteHeader title={siteTitle} meta={["account node", "register"]} initialTheme={themeMode} redirectTo="/register" navLinks={navLinks} currentUser={currentUser} />
        <main className="site-main">
          <div className="mx-auto w-full max-w-md px-6 py-16">
            <div className="tech-panel-strong px-8 py-8">
              <h1 className="text-2xl font-semibold">暂未开放注册</h1>
              <p className="mt-3 text-sm leading-6 text-[var(--color-muted)]">
                管理员尚未开放新用户注册，请稍后再试。
              </p>
              <Link className="button-secondary mt-6 inline-flex" href="/">
                返回首页
              </Link>
            </div>
          </div>
        </main>
        <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
      </div>
    );
  }

  const errorMessage =
    params.error === "username"
      ? "用户名需要 2 到 64 个字符。"
      : params.error === "email"
        ? "请输入合法的邮箱地址。"
        : params.error === "password"
          ? "密码至少 8 位。"
          : params.error === "confirm"
            ? "两次输入的密码不一致。"
            : params.error
              ? decodeURIComponent(params.error)
              : null;

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["account node", "register"]}
        initialTheme={themeMode}
        redirectTo="/register"
        navLinks={navLinks}
        currentUser={currentUser}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-md px-6 py-16">
          <div className="tech-panel-strong overflow-hidden">
            <div className="tech-grid border-b border-[var(--color-line)] px-8 py-8">
              <p className="eyebrow">BirdNav</p>
              <h1 className="mt-3 text-2xl font-semibold">创建账号</h1>
              <p className="mt-3 text-sm leading-6 text-[var(--color-muted)]">
                注册后即可拥有私有书签空间，并可选择公开个人导航页。
              </p>
            </div>
            <form action={handleRegister} className="space-y-5 px-8 py-8">
              {errorMessage ? (
                <p className="admin-feedback is-error" role="alert">
                  {errorMessage}
                </p>
              ) : null}
              <label className="block space-y-2">
                <span className="text-sm font-medium">用户名</span>
                <input className="input" name="username" minLength={2} maxLength={64} required />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-medium">邮箱</span>
                <input className="input" name="email" type="email" autoComplete="email" required />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-medium">密码</span>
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
                <span className="text-sm font-medium">确认密码</span>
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
                注册
              </button>
              <p className="text-sm">
                已有账号？{" "}
                <Link className="admin-text-link" href="/login">
                  去登录
                </Link>
              </p>
            </form>
          </div>
        </div>
      </main>

      <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
    </div>
  );
}
