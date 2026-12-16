import Link from "next/link";
import { ChevronUp, SquarePen } from "lucide-react";

import {
  resetUserPasswordAction,
  updateUserRoleAction,
  updateUserStatusAction,
} from "@/app/admin/users/actions";
import {
  PAGE_SIZE,
  USER_ROLES,
  USER_STATUSES,
  buildUserWhere,
  buildUsersHref,
  type UserRow,
} from "@/app/admin/users/schema";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { Pagination } from "@/components/pagination";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateTimeFormatter } from "@/lib/utils";

const roleLabels = {
  USER: "普通用户",
  EDITOR: "编辑",
  ADMIN: "管理员",
} as const;

const statusLabels = {
  ACTIVE: "正常",
  SUSPENDED: "封禁",
  DELETED: "已注销",
} as const;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    success?: string;
    error?: string;
    q?: string;
  }>;
}) {
  const currentAdmin = await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page || "1") || 1);
  const successMessage = params.success?.trim();
  const errorMessage = params.error?.trim();
  const keyword = params.q?.trim() || "";
  const skip = (page - 1) * PAGE_SIZE;
  const userWhere = buildUserWhere(keyword);

  const [total, users]: [number, UserRow[]] = await Promise.all([
    prisma.user.count({ where: userWhere }),
    prisma.user.findMany({
      where: userWhere,
      orderBy: [{ id: "asc" }],
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            sessions: true,
          },
        },
      },
      skip,
      take: PAGE_SIZE,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <AdminPageHeader
        eyebrow="用户管理"
        title="账号列表"
        description="管理前台与后台账号的角色、状态和密码。所有写操作都会记入操作日志。"
      />

      <AdminFeedback success={successMessage} error={errorMessage} />

      <section className="admin-record-shell">
        <div className="admin-data-table-toolbar">
          <h3>User Index</h3>
          <form action="/admin/users" className="admin-data-table-search">
            <input
              className="input admin-data-table-search-input"
              type="search"
              name="q"
              defaultValue={keyword}
              placeholder="关键词筛选用户名、邮箱..."
            />
            <button className="button-primary" type="submit">
              筛选
            </button>
            {keyword ? (
              <Link className="button-secondary" href="/admin/users">
                清除
              </Link>
            ) : null}
          </form>
        </div>
        <div className="admin-data-table-columns is-cat-table">
          <span>角色</span>
          <span>用户名 / 邮箱</span>
          <span>状态</span>
          <span>会话</span>
          <span>创建时间</span>
          <span>更新时间</span>
          <span>操作</span>
        </div>
        <div className="admin-record-list">
          {users.length ? (
            users.map((user) => {
              const isSelf = user.id === currentAdmin.id;

              return (
                <details key={user.id} name="user-record" className="admin-record">
                  <summary className="admin-record-summary is-cat-row">
                    <span className="admin-status-pill is-on">{roleLabels[user.role]}</span>
                    <span className="admin-record-main">
                      <strong>{user.username}</strong>
                      <span>{user.email ?? "未绑定邮箱"}</span>
                    </span>
                    <span
                      className={`admin-status-pill ${user.status === "ACTIVE" ? "is-on" : ""}`}
                    >
                      {statusLabels[user.status]}
                    </span>
                    <span className="admin-table-cell">会话 {user._count.sessions}</span>
                    <span className="admin-table-cell" data-label="创建">
                      {dateTimeFormatter.format(user.createdAt)}
                    </span>
                    <span className="admin-table-cell" data-label="更新">
                      {dateTimeFormatter.format(user.updatedAt)}
                    </span>
                    <span className="admin-record-toggle" aria-hidden="true">
                      <SquarePen className="admin-record-toggle-icon is-edit" />
                      <ChevronUp className="admin-record-toggle-icon is-collapse" />
                    </span>
                  </summary>

                  <div className="admin-record-editor is-cat-editor">
                    {isSelf ? (
                      <p className="text-sm">这是当前登录账号：不能在后台修改自己的角色或状态。</p>
                    ) : (
                      <>
                        <form action={updateUserRoleAction} className="admin-edit-grid is-cat-editor">
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="page" value={page} />
                          <input type="hidden" name="q" value={keyword} />
                          <label className="admin-field">
                            <span>角色</span>
                            <select className="input" name="role" defaultValue={user.role}>
                              {USER_ROLES.map((role) => (
                                <option key={role} value={role}>
                                  {roleLabels[role]}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="admin-record-actions">
                            <div className="list-actions">
                              <SubmitButton className="button-secondary" loadingText="保存中...">
                                保存角色
                              </SubmitButton>
                            </div>
                          </div>
                        </form>

                        <form action={updateUserStatusAction} className="admin-edit-grid is-cat-editor">
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="page" value={page} />
                          <input type="hidden" name="q" value={keyword} />
                          <label className="admin-field">
                            <span>状态</span>
                            <select className="input" name="status" defaultValue={user.status}>
                              {USER_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {statusLabels[status]}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="admin-record-actions">
                            <div className="list-actions">
                              <SubmitButton className="button-secondary" loadingText="保存中...">
                                保存状态
                              </SubmitButton>
                            </div>
                          </div>
                        </form>
                      </>
                    )}

                    <form action={resetUserPasswordAction} className="admin-edit-grid is-cat-editor">
                      <input type="hidden" name="userId" value={user.id} />
                      <input type="hidden" name="page" value={page} />
                      <input type="hidden" name="q" value={keyword} />
                      <label className="admin-field">
                        <span>重置密码</span>
                        <input
                          className="input"
                          name="nextPassword"
                          type="password"
                          autoComplete="new-password"
                          minLength={8}
                          placeholder="至少 8 位，保存后该用户所有会话失效"
                        />
                      </label>
                      <div className="admin-record-actions">
                        <div className="list-actions">
                          <ConfirmSubmitButton
                            className="button-danger"
                            confirmMessage={`确认重置用户“${user.username}”的密码？该用户所有会话将立即失效。`}
                          >
                            重置密码
                          </ConfirmSubmitButton>
                        </div>
                      </div>
                    </form>
                  </div>
                </details>
              );
            })
          ) : (
            <div className="empty-state">没有匹配的用户。</div>
          )}
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          hrefFor={(target) => buildUsersHref(target, keyword)}
        />
      </section>
    </>
  );
}
