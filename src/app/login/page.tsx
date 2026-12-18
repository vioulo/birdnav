import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { attemptUserLogin, ensureAdminSessionForUser, getCurrentUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { getThemeMode } from "@/lib/theme";
import { loginSchema } from "@/lib/validation";

function getClientIpAddress(headerStore: Headers) {
  const forwardedFor = headerStore.get("x-forwarded-for");
  const firstForwardedIp = forwardedFor?.split(",")[0]?.trim();

  return firstForwardedIp?.slice(0, 120) || headerStore.get("x-real-ip")?.trim() || null;
}

async function handleLogin(formData: FormData) {
  "use server";

  const next = String(formData.get("next") || "");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/me";
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect(`/login?error=validation&next=${encodeURIComponent(safeNext)}`);
  }

  const headerStore = await headers();
  const result = await attemptUserLogin({
    identifier: parsed.data.username,
    password: parsed.data.password,
    ipAddress: getClientIpAddress(headerStore),
  });

  if (!result.ok) {
    redirect(
      result.code === "rate_limited"
        ? `/login?error=rate_limited&retryAfter=${result.retryAfterSeconds ?? 900}&next=${encodeURIComponent(safeNext)}`
        : `/login?error=auth&next=${encodeURIComponent(safeNext)}`,
    );
  }

  const adminSessionReady = await ensureAdminSessionForUser(result.userId);
  redirect(next ? safeNext : adminSessionReady ? "/admin" : safeNext);
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; retryAfter?: string; next?: string }>;
}) {
  const params = await searchParams;
  const [siteTitle, footerText, footerLinksRaw, themeMode, navLinks, currentUser] =
    await Promise.all([
      getOptionValue("site.title"),
      getOptionValue("footer.copyright"),
      getOptionValue("footer.links"),
      getThemeMode(),
      getHeaderNavLinks(),
      getCurrentUser(),
    ]);
  const retryAfterSeconds = Math.max(1, Number(params.retryAfter || "0") || 0);
  const errorMessage =
    params.error === "auth"
      ? "用户名、邮箱或密码不正确。"
      : params.error === "rate_limited"
        ? `尝试过于频繁，请在 ${retryAfterSeconds || 900} 秒后重试。`
        : params.error === "validation"
          ? "请完整填写用户名/邮箱和密码。"
          : null;

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["account node", "login"]}
        initialTheme={themeMode}
        redirectTo="/login"
        navLinks={navLinks}
        currentUser={currentUser}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-md px-6 py-16">
          <div className="tech-panel-strong overflow-hidden">
            <div className="tech-grid border-b border-[var(--color-line)] px-8 py-8">
              <p className="eyebrow">BirdNav</p>
              <h1 className="mt-3 text-2xl font-semibold">登录个人空间</h1>
              <p className="mt-3 text-sm leading-6 text-[var(--color-muted)]">
                使用用户名或注册邮箱登录，管理你的私有书签与公开导航页。
              </p>
            </div>
            <form action={handleLogin} className="space-y-5 px-8 py-8">
              <input type="hidden" name="next" value={params.next ?? ""} />
              {errorMessage ? (
                <p className="admin-feedback is-error" role="alert">
                  {errorMessage}
                </p>
              ) : null}
              <label className="block space-y-2">
                <span className="text-sm font-medium">用户名或邮箱</span>
                <input
                  className="input"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-medium">密码</span>
                <input
                  className="input"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <button className="button-primary w-full" type="submit">
                登录
              </button>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <Link className="admin-text-link" href="/register">
                  注册新账号
                </Link>
                <Link className="admin-text-link" href="/forgot-password">
                  忘记密码？
                </Link>
              </div>
            </form>
          </div>
        </div>
      </main>

      <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
    </div>
  );
}
