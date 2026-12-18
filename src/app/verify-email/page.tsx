import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { getThemeMode } from "@/lib/theme";
import { verifyEmailToken } from "@/services/users/user-account-service";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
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
  const token = params.token?.trim() || "";
  const verified = token ? await verifyEmailToken(token) : false;

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["account node", "verify email"]}
        initialTheme={themeMode}
        redirectTo="/verify-email"
        navLinks={navLinks}
        currentUser={currentUser}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-md px-6 py-16">
          <div className="tech-panel-strong px-8 py-8">
            <h1 className="text-2xl font-semibold">
              {verified ? "邮箱验证成功" : "验证链接无效"}
            </h1>
            <p className="mt-3 text-sm leading-6 text-[var(--color-muted)]">
              {verified
                ? "你的邮箱已验证，现在可以登录个人空间。"
                : "链接可能已过期或已被使用，请重新登录后从个人页重新发送验证邮件。"}
            </p>
            <div className="mt-6 flex gap-2">
              <Link className="button-primary" href="/login">
                去登录
              </Link>
              <Link className="button-secondary" href="/">
                返回首页
              </Link>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
    </div>
  );
}
