import type { ReactNode } from "react";

import { AdminNav } from "@/components/admin-nav";
import { ConsoleShell } from "@/components/console-shell";
import { adminConsoleNav, filterConsoleNavItems } from "@/lib/console-nav";
import type { Actor } from "@/lib/permissions";

type AdminShellProps = {
  admin: Actor & { username: string };
  children: ReactNode;
};

export async function AdminShell({ admin, children }: AdminShellProps) {
  const navItems = filterConsoleNavItems(adminConsoleNav, admin);

  return (
    <ConsoleShell
      username={admin.username}
      role={admin.role}
      nav={<AdminNav items={navItems} />}
      logoutHref="/admin/logout"
    >
      {children}
    </ConsoleShell>
  );
}
