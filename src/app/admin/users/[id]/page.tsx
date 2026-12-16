import Link from "next/link";
import { notFound } from "next/navigation";

import {
  hideAllUserContentAction,
  hideUserBookmarkAction,
} from "@/app/admin/users/[id]/actions";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { SubmitButton } from "@/components/submit-button";
import { prisma } from "@/lib/prisma";
import { dateTimeFormatter } from "@/lib/utils";

const roleLabels = { USER: "普通用户", EDITOR: "编辑", ADMIN: "管理员" } as const;
const statusLabels = { ACTIVE: "正常", SUSPENDED: "封禁", DELETED: "已注销" } as const;
const contentLabels = {
  ACTIVE: "正常",
  PENDING: "待审",
  REJECTED: "已驳回",
  HIDDEN: "已隐藏",
} as const;

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const { id } = await params;
  const userId = Number(id);
  const feedback = await searchParams;

  if (!userId) {
    notFound();
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      status: true,
      slug: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { bookmarks: true, submissions: true, sessions: true } },
    },
  });

  if (!user) {
    notFound();
  }

  const [bookmarks, submissions, auditLogs] = await Promise.all([
    prisma.bookmark.findMany({
      where: { ownerId: userId },
      orderBy: [{ createdAt: "desc" }],
      take: 20,
      include: { category: { select: { name: true } } },
    }),
    prisma.submission.findMany({
      where: { ownerId: userId },
      orderBy: [{ createdAt: "desc" }],
      take: 20,
    }),
    prisma.auditLog.findMany({
      where: { OR: [{ userId }, { targetType: "user", targetId: String(userId) }] },
      orderBy: [{ createdAt: "desc" }],
      take: 20,
    }),
  ]);

  return (
    <>
      <AdminPageHeader
        eyebrow="用户详情"
        title={user.username}
        description={`@${user.username} · ${user.email ?? "未绑定邮箱"} · 注册于 ${dateTimeFormatter.format(user.createdAt)}`}
        actions={
          <Link className="button-secondary" href="/admin/users">
            返回列表
          </Link>
        }
        meta={
          <>
            <span>{roleLabels[user.role]}</span>
            <span>{statusLabels[user.status]}</span>
            <span>{user._count.bookmarks} 书签</span>
            <span>{user._count.submissions} 提交</span>
            <span>{user._count.sessions} 会话</span>
          </>
        }
      />

      <AdminFeedback success={feedback.success} error={feedback.error} />

      <section className="admin-record-shell mb-6">
        <div className="admin-data-table-toolbar">
          <h3>Content Governance</h3>
          <form action={hideAllUserContentAction}>
            <input type="hidden" name="userId" value={user.id} />
            <SubmitButton className="button-danger" loadingText="处理中...">
              隐藏全部内容
            </SubmitButton>
          </form>
        </div>
        {user.slug ? (
          <p className="px-4 pb-4 text-sm">
            个人页：
            <Link className="admin-text-link" href={`/u/${user.slug}`} target="_blank">
              /u/{user.slug}
            </Link>
          </p>
        ) : null}
      </section>

      <section className="admin-record-shell mb-6">
        <div className="admin-data-table-toolbar">
          <h3>Bookmarks</h3>
        </div>
        <div className="admin-record-list">
          {bookmarks.length ? (
            bookmarks.map((bookmark) => (
              <div key={bookmark.id} className="admin-record-summary is-cat-row">
                <span className={`admin-status-pill ${bookmark.status === "ACTIVE" ? "is-on" : ""}`}>
                  {contentLabels[bookmark.status]}
                </span>
                <span className="admin-record-main">
                  <strong>{bookmark.title}</strong>
                  <span>{bookmark.url}</span>
                </span>
                <span className="admin-table-cell">{bookmark.category?.name ?? "未分类"}</span>
                <span className="admin-table-cell">{bookmark.visibility}</span>
                <form action={hideUserBookmarkAction}>
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="id" value={bookmark.id} />
                  <input type="hidden" name="hide" value={bookmark.status === "HIDDEN" ? "0" : "1"} />
                  <SubmitButton className={bookmark.status === "HIDDEN" ? "button-secondary" : "button-danger"} loadingText="...">
                    {bookmark.status === "HIDDEN" ? "恢复" : "隐藏"}
                  </SubmitButton>
                </form>
              </div>
            ))
          ) : (
            <div className="empty-state">没有书签。</div>
          )}
        </div>
      </section>

      <section className="admin-record-shell mb-6">
        <div className="admin-data-table-toolbar">
          <h3>Submissions</h3>
        </div>
        <div className="admin-record-list">
          {submissions.length ? (
            submissions.map((submission) => (
              <div key={submission.id} className="admin-record-summary is-cat-row">
                <span className="admin-status-pill">{submission.status}</span>
                <span className="admin-record-main">
                  <strong>{submission.title}</strong>
                  <span>{submission.url}</span>
                </span>
                <span className="admin-table-cell" data-label="时间">
                  {dateTimeFormatter.format(submission.createdAt)}
                </span>
              </div>
            ))
          ) : (
            <div className="empty-state">没有提交记录。</div>
          )}
        </div>
      </section>

      <section className="admin-record-shell">
        <div className="admin-data-table-toolbar">
          <h3>Audit Trail</h3>
        </div>
        <div className="admin-record-list">
          {auditLogs.length ? (
            auditLogs.map((log) => (
              <div key={log.id} className="admin-record-summary is-cat-row">
                <span className="admin-table-cell">{log.action}</span>
                <span className="admin-record-main">
                  <strong>{log.summary}</strong>
                  <span>{log.targetType}{log.targetId ? ` #${log.targetId}` : ""}</span>
                </span>
                <span className="admin-table-cell" data-label="时间">
                  {dateTimeFormatter.format(log.createdAt)}
                </span>
              </div>
            ))
          ) : (
            <div className="empty-state">没有审计记录。</div>
          )}
        </div>
      </section>
    </>
  );
}
