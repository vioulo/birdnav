import { redirect } from "next/navigation";

import { AdminPageHeader } from "@/components/admin-page-header";
import { ConsoleNav } from "@/components/console-nav";
import { ConsoleShell } from "@/components/console-shell";
import { requireUser } from "@/lib/auth";
import { buildUserConsoleNav } from "@/lib/console-nav";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getUserQuota } from "@/lib/user-quota";

export default async function MePage() {
  const user = await requireUser();

  const [profile, bookmarkCount, categoryCount, publicCount, unreadCount, quota] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: {
          email: true,
          emailVerifiedAt: true,
          slug: true,
          profileVisibility: true,
        },
      }),
      prisma.bookmark.count({ where: { ownerId: user.id } }),
      prisma.userCategory.count({ where: { ownerId: user.id } }),
      prisma.bookmark.count({
        where: { ownerId: user.id, visibility: "PUBLIC", status: "ACTIVE" },
      }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
      getUserQuota(),
    ]);

  if (!profile) {
    redirect("/login");
  }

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
          eyebrow="Workspace"
          title="个人空间"
          description={`${user.username} · ${profile.email ?? "未绑定邮箱"} · ${profile.emailVerifiedAt ? "邮箱已验证" : "邮箱未验证"} · ${profile.profileVisibility === "PUBLIC" ? "个人页公开" : "个人页私有"}`}
          meta={
            <>
              <span>{profile.slug ? `/u/${profile.slug}` : `ID ${user.id}`}</span>
              <span>{user.role.toLowerCase()}</span>
            </>
          }
        />

        <section className="admin-overview-stats">
          <div className="admin-overview-stat">
            <span>书签</span>
            <strong>{bookmarkCount} / {quota.maxBookmarks}</strong>
            <small>个人收藏</small>
          </div>
          <div className="admin-overview-stat">
            <span>分类</span>
            <strong>{categoryCount} / {quota.maxCategories}</strong>
            <small>个人分类</small>
          </div>
          <div className="admin-overview-stat">
            <span>公开条目</span>
            <strong>{publicCount} / {quota.maxPublicItems}</strong>
            <small>公开书签</small>
          </div>
          <div className="admin-overview-stat">
            <span>未读通知</span>
            <strong>{unreadCount}</strong>
            <small>站内消息</small>
          </div>
        </section>
      </div>
    </ConsoleShell>
  );
}
