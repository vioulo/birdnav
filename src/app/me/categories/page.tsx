import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronUp, SquarePen, X } from "lucide-react";

import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
} from "@/app/me/actions";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { ConsoleNav } from "@/components/console-nav";
import { ConsoleShell } from "@/components/console-shell";
import { ModalEscClose } from "@/components/modal-esc-close";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/lib/auth";
import { buildUserConsoleNav } from "@/lib/console-nav";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { dateTimeFormatter } from "@/lib/utils";

function buildCategoriesHref(params: { modal?: string; success?: string; error?: string }) {
  const searchParams = new URLSearchParams();

  if (params.modal) searchParams.set("modal", params.modal);
  if (params.success) searchParams.set("success", params.success);
  if (params.error) searchParams.set("error", params.error);

  const query = searchParams.toString();
  return query ? `/me/categories?${query}` : "/me/categories";
}

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ modal?: string; success?: string; error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const isCreateModalOpen = params.modal === "new";

  const [profile, categories] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { slug: true } }),
    prisma.userCategory.findMany({
      where: { ownerId: user.id },
      include: { _count: { select: { bookmarks: true } } },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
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
          eyebrow="Categories"
          title="分类"
          description="维护个人书签分类，点击条目展开编辑。"
          meta={<span>{categories.length} categories</span>}
          actions={
            <Link className="button-primary" href={buildCategoriesHref({ modal: "new" })}>
              新建分类
            </Link>
          }
        />

        <AdminFeedback success={params.success} error={params.error} />

        <section className="admin-record-shell">
          <div className="admin-data-table-toolbar">
            <h3>Category Index</h3>
          </div>
          <div className="admin-data-table-columns is-category-edit-table">
            <span>色块</span>
            <span>分类名称</span>
            <span>书签数</span>
            <span>排序权重</span>
            <span>创建时间</span>
            <span>更新时间</span>
            <span>操作</span>
          </div>
          <div className="admin-record-list">
            {categories.length ? (
              categories.map((category) => (
                <details key={category.id} name="category-record" className="admin-record">
                  <summary className="admin-record-summary is-category-edit-row">
                    <span className="admin-category-swatch" aria-hidden="true" />
                    <span className="admin-record-main">
                      <strong>{category.name}</strong>
                    </span>
                    <span className="admin-status-pill is-on">
                      {category._count.bookmarks} 个书签
                    </span>
                    <span className="admin-table-cell">权重 {category.sortOrder}</span>
                    <span className="admin-table-cell" data-label="创建">
                      {dateTimeFormatter.format(category.createdAt)}
                    </span>
                    <span className="admin-table-cell" data-label="更新">
                      {dateTimeFormatter.format(category.updatedAt)}
                    </span>
                    <span className="admin-record-toggle" aria-hidden="true">
                      <SquarePen className="admin-record-toggle-icon is-edit" />
                      <ChevronUp className="admin-record-toggle-icon is-collapse" />
                    </span>
                  </summary>

                  <form action={updateCategoryAction} className="admin-record-editor">
                    <input type="hidden" name="id" value={category.id} />
                    <div className="admin-edit-grid">
                      <label className="admin-field" style={{ gridColumn: "1 / -1" }}>
                        <span>分类名称</span>
                        <input
                          className="input"
                          name="name"
                          defaultValue={category.name}
                          required
                          maxLength={120}
                        />
                      </label>
                    </div>
                    <div className="admin-record-actions">
                      <div className="admin-record-meta">
                        <span>{category._count.bookmarks} 个书签 · 权重 {category.sortOrder}</span>
                      </div>
                      <div className="list-actions">
                        <SubmitButton className="button-secondary" loadingText="保存中...">
                          保存
                        </SubmitButton>
                        <ConfirmSubmitButton
                          className="button-danger"
                          formAction={deleteCategoryAction}
                          confirmMessage={`确认删除分类“${category.name}”？其中书签会保留为未分类。`}
                        >
                          删除
                        </ConfirmSubmitButton>
                      </div>
                    </div>
                  </form>
                </details>
              ))
            ) : (
              <div className="empty-state is-centered">
                <p>还没有分类，先新建一个。</p>
                <Link className="button-primary" href={buildCategoriesHref({ modal: "new" })}>
                  新建分类
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>

      {isCreateModalOpen ? (
        <div className="modal-overlay">
          <ModalEscClose href="/me/categories" />
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Create</p>
                <h3 className="mt-1 text-xl font-semibold">新建分类</h3>
              </div>
              <Link className="button-secondary" href="/me/categories" aria-label="关闭">
                <X aria-hidden="true" />
              </Link>
            </div>
            <form action={createCategoryAction} className="modal-body admin-form-grid">
              <label className="admin-field">
                <span>分类名称</span>
                <input className="input" name="name" required maxLength={120} />
              </label>
              <div className="flex justify-end gap-2">
                <Link className="button-secondary" href="/me/categories">
                  取消
                </Link>
                <SubmitButton className="button-primary" loadingText="保存中...">
                  保存分类
                </SubmitButton>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </ConsoleShell>
  );
}