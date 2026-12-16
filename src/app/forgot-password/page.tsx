import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { getThemeMode } from "@/lib/theme";
import { requestPasswordReset } from "@/services/users/user-account-service";

async function handleRequest(formData: FormData) {
  "use server";

  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    redirect("/forgot-password?error=email");
  }

  await requestPasswordReset(email);
  redirect("/forgot-password?sent=1");
}

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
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

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["account node", "recover"]}
        initialTheme={themeMode}
        redirectTo="/forgot-password"
        navLinks={navLinks}
        currentUser={currentUser}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-md px-6 py-16">
          <div className="tech-panel-strong overflow-hidden">
            <div className="tech-grid border-b border-[var(--color-line)] px-8 py-8">
              <p className="eyebrow">BirdNav</p>
              <h1 className="mt-3 text-2xl font-semibold">找回密码</h1>
              <p className="mt-3 text-sm leading-6 text-[var(--color-muted)]">
                输入注册邮箱，我们会发送一封重置密码的邮件。
              </p>
            </div>
            <form action={handleRequest} className="space-y-5 px-8 py-8">
              {params.sent ? (
                <p className="admin-feedback is-success" role="status">
                  如果该邮箱已注册，重置邮件已发送，请查收。
                </p>
              ) : null}
              {params.error === "email" ? (
                <p className="admin-feedback is-error" role="alert">
                  请输入邮箱地址。
                </p>
              ) : null}
              <label className="block space-y-2">
                <span className="text-sm font-medium">邮箱</span>
                <input className="input" name="email" type="email" autoComplete="email" required />
              </label>
              <button className="button-primary w-full" type="submit">
                发送重置邮件
              </button>
              <p className="text-sm">
                想起密码了？{" "}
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
