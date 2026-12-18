import Link from "next/link";
import { redirect } from "next/navigation";

import { markNotificationsReadAction } from "@/app/me/actions";
import { AdminPageHeader } from "@/components/admin-page-header";
import { ConsoleNav } from "@/components/console-nav";
import { ConsoleShell } from "@/components/console-shell";
import { requireUser } from "@/lib/auth";
import { buildUserConsoleNav } from "@/lib/console-nav";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { dateTimeFormatter } from "@/lib/utils";

export default async function NotificationsPage() {
  const user = await requireUser();
  const [profile, notifications] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { slug: true } }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  if (!profile) {
    redirect("/login");
  }

  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const consoleNav = buildUserConsoleNav({
    slug: profile.slug,
    canEnterAdmin: can(user, "admin:access"),
  });

  return (
    <ConsoleShell
      username={user.username}
      role={user.role}
      nav={<ConsoleNav items={consoleNav} />}
      logoutHref="/logout"
    >
      <div className="w-full space-y-3">
        <AdminPageHeader
          eyebrow="Inbox"
          title="通知"
          description="站内通知、审核结果和账户消息。"
          meta={<><span>{notifications.length} recent</span><span>{unreadCount} unread</span></>}
          actions={
            unreadCount ? (
              <form action={markNotificationsReadAction}>
                <button className="button-secondary" type="submit">
                  全部标为已读
                </button>
              </form>
            ) : null
          }
        />

        <section className="admin-board overflow-hidden">
          {notifications.length ? (
            <ul className="divide-y divide-[var(--color-line)]">
              {notifications.map((item) => (
                <li key={item.id} className={`notice-item${item.readAt ? "" : " is-unread"}`}>
                  <span className="notice-marker" aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={item.readAt ? "font-medium text-[var(--color-muted)]" : "font-semibold text-[var(--color-ink)]"}>
                        {item.link ? (
                          <Link className="admin-text-link" href={item.link}>
                            {item.title}
                          </Link>
                        ) : (
                          item.title
                        )}
                      </p>
                      {item.readAt ? null : (
                        <span className="notice-badge">未读</span>
                      )}
                    </div>
                    <p className="text-sm text-[var(--color-muted)]">{item.body}</p>
                  </div>
                  <span className="text-xs text-[var(--color-muted)]">
                    {dateTimeFormatter.format(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-6 py-10 text-center text-sm text-[var(--color-muted)]">
              暂无通知。
            </div>
          )}
        </section>
      </div>
    </ConsoleShell>
  );
}
