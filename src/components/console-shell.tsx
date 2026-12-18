import type { ReactNode } from "react";
import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";
import { getThemeMode } from "@/lib/theme";

type ConsoleShellProps = {
  username: string;
  role: string;
  nav: ReactNode;
  logoutHref: string;
  children: ReactNode;
  brandHref?: string;
};

export async function ConsoleShell({
  username,
  role,
  nav,
  logoutHref,
  children,
  brandHref = "/",
}: ConsoleShellProps) {
  const initialTheme = await getThemeMode();

  return (
    <div className="admin-shell">
      <div className="admin-shell-grid">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-head tech-grid">
            <div className="admin-sidebar-top">
              <Link className="admin-sidebar-title" href={brandHref}>
                Bird<span>Nav</span>
              </Link>
              <ThemeToggle initialTheme={initialTheme} />
            </div>
            <div className="admin-sidebar-identity">
              <span className="admin-sidebar-user">{username}</span>
              <span className="admin-sidebar-role">{role}</span>
            </div>
          </div>
          {nav}
          <form action={logoutHref} method="post" className="admin-logout">
            <button className="button-secondary w-full" type="submit">
              退出登录
            </button>
          </form>
        </aside>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
