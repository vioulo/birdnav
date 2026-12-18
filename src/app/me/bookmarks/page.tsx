import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronUp, SquarePen, X } from "lucide-react";

import {
  createBookmarkAction,
  deleteBookmarkAction,
  importBookmarksAction,
  moveBookmarkAction,
  submitBookmarkAction,
  updateBookmarkAction,
} from "@/app/me/actions";
import { buildMeHref, PAGE_SIZE } from "@/app/me/schema";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { ConsoleNav } from "@/components/console-nav";
import { ConsoleShell } from "@/components/console-shell";
import { ModalEscClose } from "@/components/modal-esc-close";
import { Pagination } from "@/components/pagination";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/lib/auth";
import { buildUserConsoleNav } from "@/lib/console-nav";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { dateTimeFormatter } from "@/lib/utils";

function readQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

const submissionStatusLabels = {
  NONE: "未提交",
  PENDING: "审核中",
  APPROVED: "已收录",
  REJECTED: "已驳回",
} as const;

export default async function BookmarksPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    cat?: string;
    q?: string;
    success?: string;
    error?: string;
    modal?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const page = Math.max(1, Number(readQueryValue(params.page) || "1") || 1);
  const catParam = readQueryValue(params.cat).trim();
  const keyword = readQueryValue(params.q).trim();
  const catId = catParam && catParam !== "all" ? Number(catParam) || null : null;
  const skip = (page - 1) * PAGE_SIZE;
  const isCreateModalOpen = params.modal === "new";
  const isImportModalOpen = params.modal === "import";

  const bookmarkWhere = {
    ownerId: user.id,
    ...(catId ? { catId } : {}),
    ...(keyword
      ? { OR: [{ title: { contains: keyword } }, { url: { contains: keyword } }] }
      : {}),
  };

  const [profile, categories, total, bookmarks] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { slug: true },
    }),
    prisma.userCategory.findMany({
      where: { ownerId: user.id },
      include: { _count: { select: { bookmarks: true } } },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
    prisma.bookmark.count({ where: bookmarkWhere }),
    prisma.bookmark.findMany({
      where: bookmarkWhere,
      include: { category: true, site: { select: { slug: true } } },
      orderBy: [{ catId: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
      skip,
      take: PAGE_SIZE,
    }),
  ]);

  if (!profile) {
    redirect("/login");
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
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
          eyebrow="Bookmarks"
          title="书签"
          description="管理个人书签、分类与公开提交状态。"
          meta={<><span>{total} items</span><span>{categories.length} categories</span></>}
          actions={
            <div className="list-actions">
              <Link
                className="button-secondary"
                href={buildMeHref({ page, cat: catId ?? "", q: keyword, modal: "import" })}
              >
                导入
              </Link>
              <a className="button-secondary" href="/api/me/export?format=html">
                导出 HTML
              </a>
              <a className="button-secondary" href="/api/me/export?format=json">
                导出 JSON
              </a>
              <Link
                className="button-primary"
                href={buildMeHref({ page, cat: catId ?? "", q: keyword, modal: "new" })}
              >
                新建书签
              </Link>
            </div>
          }
        />

        <AdminFeedback success={params.success} error={params.error} />

        <section className="min-w-0">
          <div className="admin-record-shell">
            <div className="admin-data-table-toolbar">
              <h3>Bookmark Index</h3>
              <form action="/me/bookmarks" className="admin-data-table-search">
                <input
                  className="input admin-data-table-search-input"
                  type="search"
                  name="q"
                  defaultValue={keyword}
                  placeholder="筛选标题或链接..."
                />
                <select
                  className="input admin-data-table-filter-select is-category"
                  name="cat"
                  defaultValue={catId ?? "all"}
                >
                  <option value="all">全部分类</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <button className="button-primary" type="submit">
                  筛选
                </button>
                {keyword || catId ? (
                  <Link className="button-secondary" href="/me/bookmarks">
                    清除
                  </Link>
                ) : null}
              </form>
            </div>

            <div className="admin-data-table-columns is-bookmark-table">
              <span>审核</span>
              <span>书签 / 链接</span>
              <span>分类</span>
              <span>可见性</span>
              <span>更新时间</span>
              <span>操作</span>
            </div>

            <div className="admin-record-list">
              {bookmarks.length ? (
                bookmarks.map((bookmark) => {
                  const canSubmit =
                    bookmark.submissionStatus === "NONE" ||
                    bookmark.submissionStatus === "REJECTED";

                  return (
                    <details key={bookmark.id} name="bookmark-record" className="admin-record">
                      <summary className="admin-record-summary is-bookmark-row">
                        <span
                          className={`admin-status-pill ${
                            bookmark.submissionStatus === "APPROVED"
                              ? "is-on"
                              : bookmark.submissionStatus === "REJECTED"
                                ? "is-off"
                                : ""
                          }`}
                        >
                          {submissionStatusLabels[bookmark.submissionStatus]}
                        </span>
                        <span className="admin-record-main">
                          <strong>{bookmark.title}</strong>
                          <span>{bookmark.url}</span>
                        </span>
                        <span className="admin-table-cell">
                          {bookmark.category?.name ?? "未分类"}
                        </span>
                        <span
                          className={`admin-status-pill ${bookmark.visibility === "PUBLIC" ? "is-on" : ""}`}
                        >
                          {bookmark.visibility === "PUBLIC" ? "公开" : "私有"}
                        </span>
                        <span className="admin-table-cell" data-label="更新">
                          {dateTimeFormatter.format(bookmark.updatedAt)}
                        </span>
                        <span className="admin-record-toggle" aria-hidden="true">
                          <SquarePen className="admin-record-toggle-icon is-edit" />
                          <ChevronUp className="admin-record-toggle-icon is-collapse" />
                        </span>
                      </summary>

                      <div className="admin-record-editor">
                        <form action={updateBookmarkAction}>
                          <input type="hidden" name="id" value={bookmark.id} />
                          <input type="hidden" name="page" value={page} />
                          <input type="hidden" name="cat" value={catId ?? ""} />
                          <input type="hidden" name="q" value={keyword} />
                          <div className="admin-edit-grid">
                            <label className="admin-field">
                              <span>标题</span>
                              <input
                                className="input"
                                name="title"
                                defaultValue={bookmark.title}
                                required
                                maxLength={160}
                              />
                            </label>
                            <label className="admin-field">
                              <span>链接</span>
                              <input className="input" name="url" defaultValue={bookmark.url} required />
                            </label>
                            <label className="admin-field">
                              <span>分类</span>
                              <select className="input" name="catId" defaultValue={bookmark.catId ?? ""}>
                                <option value="">未分类</option>
                                {categories.map((category) => (
                                  <option key={category.id} value={category.id}>
                                    {category.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="admin-field">
                              <span>可见性</span>
                              <select className="input" name="visibility" defaultValue={bookmark.visibility}>
                                <option value="PRIVATE">私有</option>
                                <option value="PUBLIC">公开</option>
                              </select>
                            </label>
                            <label className="admin-field">
                              <span>备注</span>
                              <input className="input" name="note" defaultValue={bookmark.note ?? ""} maxLength={500} />
                            </label>
                            <label className="admin-field">
                              <span>图标地址</span>
                              <input className="input" name="iconUrl" defaultValue={bookmark.iconUrl ?? ""} />
                            </label>
                          </div>

                          {bookmark.submissionStatus === "REJECTED" && bookmark.reviewNote ? (
                            <p className="mt-3 text-sm text-[var(--color-danger)]">
                              驳回原因：{bookmark.reviewNote}
                            </p>
                          ) : null}

                          <div className="admin-record-actions">
                            <div className="admin-record-meta">
                              {bookmark.site ? (
                                <Link className="admin-text-link" href={`/site/${bookmark.site.slug}`}>
                                  公开站点 /site/{bookmark.site.slug}
                                </Link>
                              ) : (
                                <span>未关联公开站点</span>
                              )}
                              {bookmark.status !== "ACTIVE" ? <span>{bookmark.status}</span> : null}
                            </div>
                            <div className="list-actions">
                              <SubmitButton className="button-secondary" loadingText="保存中...">
                                保存
                              </SubmitButton>
                            </div>
                          </div>
                        </form>

                        <div className="admin-record-actions">
                          <div className="admin-record-meta">
                            <span>{submissionStatusLabels[bookmark.submissionStatus]}</span>
                          </div>
                          <div className="list-actions">
                            {canSubmit ? (
                              <form action={submitBookmarkAction}>
                                <input type="hidden" name="id" value={bookmark.id} />
                                <input type="hidden" name="page" value={page} />
                                <input type="hidden" name="cat" value={catId ?? ""} />
                                <input type="hidden" name="q" value={keyword} />
                                <SubmitButton className="button-secondary" loadingText="提交中...">
                                  {bookmark.submissionStatus === "REJECTED" ? "重新提交" : "提交审核"}
                                </SubmitButton>
                              </form>
                            ) : null}
                            <form action={moveBookmarkAction}>
                              <input type="hidden" name="id" value={bookmark.id} />
                              <input type="hidden" name="delta" value="-1" />
                              <input type="hidden" name="page" value={page} />
                              <input type="hidden" name="cat" value={catId ?? ""} />
                              <input type="hidden" name="q" value={keyword} />
                              <SubmitButton className="button-secondary" loadingText="移动中...">
                                ↑
                              </SubmitButton>
                            </form>
                            <form action={moveBookmarkAction}>
                              <input type="hidden" name="id" value={bookmark.id} />
                              <input type="hidden" name="delta" value="1" />
                              <input type="hidden" name="page" value={page} />
                              <input type="hidden" name="cat" value={catId ?? ""} />
                              <input type="hidden" name="q" value={keyword} />
                              <SubmitButton className="button-secondary" loadingText="移动中...">
                                ↓
                              </SubmitButton>
                            </form>
                            <form action={deleteBookmarkAction}>
                              <input type="hidden" name="id" value={bookmark.id} />
                              <input type="hidden" name="page" value={page} />
                              <input type="hidden" name="cat" value={catId ?? ""} />
                              <input type="hidden" name="q" value={keyword} />
                              <ConfirmSubmitButton
                                className="button-danger"
                                confirmMessage={`确认删除书签“${bookmark.title}”？此操作不可撤销。`}
                              >
                                删除
                              </ConfirmSubmitButton>
                            </form>
                          </div>
                        </div>
                      </div>
                    </details>
                  );
                })
              ) : (
                <div className="empty-state is-centered">
                  <p>还没有书签，先添加第一条。</p>
                  <Link
                    className="button-primary"
                    href={buildMeHref({ page, cat: catId ?? "", q: keyword, modal: "new" })}
                  >
                    新建书签
                  </Link>
                </div>
              )}
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              hrefFor={(target) =>
                buildMeHref({ page: target, cat: catId ?? "", q: keyword })
              }
            />
          </div>
        </section>
      </div>

      {isCreateModalOpen ? (
        <div className="modal-overlay">
          <ModalEscClose href={buildMeHref({ page, cat: catId ?? "", q: keyword })} />
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Create</p>
                <h3 className="mt-1 text-xl font-semibold">新建书签</h3>
              </div>
              <Link
                className="button-secondary"
                href={buildMeHref({ page, cat: catId ?? "", q: keyword })}
                aria-label="关闭"
              >
                <X aria-hidden="true" />
              </Link>
            </div>
            <form action={createBookmarkAction} className="modal-body admin-form-grid">
              <input type="hidden" name="page" value={page} />
              <input type="hidden" name="cat" value={catId ?? ""} />
              <input type="hidden" name="q" value={keyword} />
              <label className="admin-field">
                <span>标题</span>
                <input className="input" name="title" required maxLength={160} />
              </label>
              <label className="admin-field">
                <span>链接</span>
                <input className="input" name="url" placeholder="https://example.com" required />
              </label>
              <label className="admin-field">
                <span>分类</span>
                <select className="input" name="catId" defaultValue={catId ?? ""}>
                  <option value="">未分类</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-field">
                <span>可见性</span>
                <select className="input" name="visibility" defaultValue="PRIVATE">
                  <option value="PRIVATE">私有</option>
                  <option value="PUBLIC">公开</option>
                </select>
              </label>
              <label className="admin-field">
                <span>备注</span>
                <input className="input" name="note" maxLength={500} />
              </label>
              <label className="admin-field">
                <span>图标地址</span>
                <input className="input" name="iconUrl" />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="fetchIcon" defaultChecked />
                自动抓取图标
              </label>
              <div className="flex justify-end gap-2">
                <Link
                  className="button-secondary"
                  href={buildMeHref({ page, cat: catId ?? "", q: keyword })}
                >
                  取消
                </Link>
                <SubmitButton className="button-primary" loadingText="保存中...">
                  保存书签
                </SubmitButton>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {isImportModalOpen ? (
        <div className="modal-overlay">
          <ModalEscClose href={buildMeHref({ page, cat: catId ?? "", q: keyword })} />
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Import</p>
                <h3 className="mt-1 text-xl font-semibold">导入书签</h3>
              </div>
              <Link
                className="button-secondary"
                href={buildMeHref({ page, cat: catId ?? "", q: keyword })}
                aria-label="关闭"
              >
                <X aria-hidden="true" />
              </Link>
            </div>
            <form action={importBookmarksAction} className="modal-body admin-form-grid">
              <label className="admin-field">
                <span>书签 HTML 文件</span>
                <input className="input" name="file" type="file" accept=".html,.htm,text/html" required />
              </label>
              <small className="admin-settings-note">
                支持浏览器导出的 Netscape 书签 HTML，最大 2 MB、5000 条，按链接去重。
              </small>
              <div className="flex justify-end gap-2">
                <Link
                  className="button-secondary"
                  href={buildMeHref({ page, cat: catId ?? "", q: keyword })}
                >
                  取消
                </Link>
                <SubmitButton className="button-primary" loadingText="导入中...">
                  开始导入
                </SubmitButton>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </ConsoleShell>
  );
}
