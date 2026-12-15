import { AdminNav } from "@/components/admin-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { getThemeMode } from "@/lib/theme";

type AdminShellProps = {
  username: string;
  role: string;
  children: React.ReactNode;
};

export async function AdminShell({
  username,
  role,
  children,
}: AdminShellProps) {
  const initialTheme = await getThemeMode();

  return (
    <div className="admin-shell">
      <div className="admin-shell-grid">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-head tech-grid">
            <div className="admin-sidebar-top">
              <h1 className="admin-sidebar-title">
                Bird<span>Nav</span>
              </h1>
              <ThemeToggle initialTheme={initialTheme} />
            </div>
            <div className="admin-sidebar-identity">
              <span className="admin-sidebar-user">{username}</span>
              <span className="admin-sidebar-role">{role}</span>
            </div>
          </div>
          <AdminNav />
          <form action="/admin/logout" method="post" className="admin-logout">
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
