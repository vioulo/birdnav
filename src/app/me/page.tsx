import Link from "next/link";
import { redirect } from "next/navigation";

import {
  createBookmarkAction,
  createCategoryAction,
  deleteBookmarkAction,
  deleteCategoryAction,
  importBookmarksAction,
  logoutUserAction,
  markNotificationsReadAction,
  submitBookmarkAction,
  moveBookmarkAction,
  moveCategoryAction,
  toggleBookmarkVisibilityAction,
  updateBookmarkAction,
  updateCategoryAction,
} from "@/app/me/actions";
import { buildMeHref, PAGE_SIZE } from "@/app/me/schema";
import { AdminFeedback } from "@/components/admin-feedback";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { prisma } from "@/lib/prisma";
import { getThemeMode } from "@/lib/theme";
import { dateTimeFormatter } from "@/lib/utils";
import { getUserQuota } from "@/lib/user-quota";

function readQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

export default async function MePage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    cat?: string;
    q?: string;
    success?: string;
    error?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const page = Math.max(1, Number(readQueryValue(params.page) || "1") || 1);
  const catParam = readQueryValue(params.cat).trim();
  const keyword = readQueryValue(params.q).trim();
  const catId = catParam && catParam !== "all" ? Number(catParam) || null : null;
  const skip = (page - 1) * PAGE_SIZE;

  const bookmarkWhere = {
    ownerId: user.id,
    ...(catId ? { catId } : {}),
    ...(keyword
      ? { OR: [{ title: { contains: keyword } }, { url: { contains: keyword } }] }
      : {}),
  };

  const [
    profile,
    categories,
    total,
    bookmarks,
    quota,
    siteTitle,
    footerText,
    footerLinksRaw,
    themeMode,
    navLinks,
    mailEnabled,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        username: true,
        email: true,
        emailVerifiedAt: true,
        slug: true,
        profileVisibility: true,
      },
    }),
    prisma.userCategory.findMany({
      where: { ownerId: user.id },
      include: { _count: { select: { bookmarks: true } } },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
    prisma.bookmark.count({ where: bookmarkWhere }),
    prisma.bookmark.findMany({
      where: bookmarkWhere,
      include: { category: true },
      orderBy: [{ catId: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
      skip,
      take: PAGE_SIZE,
    }),
    getUserQuota(),
    getOptionValue("site.title"),
    getOptionValue("footer.copyright"),
    getOptionValue("footer.links"),
    getThemeMode(),
    getHeaderNavLinks(),
    getOptionValue("mail.enabled"),
  ]);

  if (!profile) {
    redirect("/login");
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const back = { page, cat: catId ? String(catId) : "", q: keyword };
  const [publicCount, notifications] = await Promise.all([
    prisma.bookmark.count({
      where: { ownerId: user.id, visibility: "PUBLIC", status: "ACTIVE" },
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);
  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["account node", "personal space"]}
        initialTheme={themeMode}
        redirectTo="/me"
        navLinks={navLinks}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-6xl px-6 py-12">
          <AdminFeedback success={params.success} error={params.error} />

          <section className="tech-panel-strong mb-8 overflow-hidden">
            <div className="tech-grid flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] px-8 py-6">
              <div>
                <p className="eyebrow">Workspace</p>
                <h1 className="mt-2 text-2xl font-semibold">
                  {profile.username}
                  {profile.slug ? <span className="ml-2 text-base text-[var(--color-muted)]">/u/{profile.slug}</span> : null}
                </h1>
                <p className="mt-2 text-sm text-[var(--color-muted)]">
                  {profile.email ?? "未绑定邮箱"} ·{" "}
                  {profile.emailVerifiedAt ? "邮箱已验证" : "邮箱未验证"} ·{" "}
                  {profile.profileVisibility === "PUBLIC" ? "个人页公开" : "个人页私有"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {profile.slug && profile.profileVisibility === "PUBLIC" ? (
                  <Link className="button-secondary" href={`/u/${profile.slug}`}>
                    查看公开页
                  </Link>
                ) : null}
                <Link className="button-secondary" href="/account">
                  账户设置
                </Link>
                <form action={logoutUserAction}>
                  <button className="button-secondary" type="submit">
                    退出登录
                  </button>
                </form>
              </div>
            </div>
            <div className="grid gap-4 px-8 py-6 sm:grid-cols-2 lg:grid-cols-5">
              <div className="admin-overview-stat">
                <span>书签</span>
                <strong>{total} / {quota.maxBookmarks}</strong>
              </div>
              <div className="admin-overview-stat">
                <span>分类</span>
                <strong>{categories.length} / {quota.maxCategories}</strong>
              </div>
              <div className="admin-overview-stat">
                <span>公开条目</span>
                <strong>{publicCount} / {quota.maxPublicItems}</strong>
              </div>
              <div className="admin-overview-stat">
                <span>邮件发送</span>
                <strong>{mailEnabled === "true" ? "已启用" : "未配置"}</strong>
              </div>
              <div className="admin-overview-stat">
                <span>未读通知</span>
                <strong>{unreadCount}</strong>
              </div>
            </div>
            {notifications.length ? (
              <div className="border-t border-[var(--color-line)] px-8 py-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                    通知
                  </h2>
                  {unreadCount ? (
                    <form action={markNotificationsReadAction}>
                      <input type="hidden" name="page" value={page} />
                      <input type="hidden" name="cat" value={catId ?? ""} />
                      <input type="hidden" name="q" value={keyword} />
                      <button className="admin-text-link text-sm" type="submit">
                        全部标为已读
                      </button>
                    </form>
                  ) : null}
                </div>
                <ul className="space-y-2 text-sm">
                  {notifications.map((item) => (
                    <li key={item.id} className={item.readAt ? "text-[var(--color-muted)]" : ""}>
                      {item.link ? (
                        <Link className="admin-text-link" href={item.link}>
                          <strong>{item.title}</strong>
                        </Link>
                      ) : (
                        <strong>{item.title}</strong>
                      )}
                      <span> · {item.body}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
            <aside className="space-y-6">
              <section className="tech-panel-strong p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  分类
                </h2>
                <div className="mt-3 space-y-1">
                  <Link
                    className={`flex items-center justify-between rounded px-3 py-2 text-sm ${catId ? "" : "bg-[var(--color-surface)] font-medium"}`}
                    href={buildMeHref({ q: keyword })}
                  >
                    <span>全部书签</span>
                    <span>{total}</span>
                  </Link>
                  {categories.map((category) => (
                    <div key={category.id} className="space-y-1">
                      <Link
                        className={`flex items-center justify-between rounded px-3 py-2 text-sm ${catId === category.id ? "bg-[var(--color-surface)] font-medium" : ""}`}
                        href={buildMeHref({ cat: category.id, q: keyword })}
                      >
                        <span>{category.name}</span>
                        <span>{category._count.bookmarks}</span>
                      </Link>
                      <details className="px-3">
                        <summary className="cursor-pointer text-xs text-[var(--color-muted)]">管理</summary>
                        <div className="mt-2 space-y-2">
                          <form action={updateCategoryAction} className="flex gap-1">
                            <input type="hidden" name="id" value={category.id} />
                            <input type="hidden" name="page" value={page} />
                            <input type="hidden" name="cat" value={catId ?? ""} />
                            <input type="hidden" name="q" value={keyword} />
                            <input className="input flex-1" name="name" defaultValue={category.name} />
                            <button className="button-secondary" type="submit">
                              保存
                            </button>
                          </form>
                          <div className="flex gap-1">
                            <form action={moveCategoryAction}>
                              <input type="hidden" name="id" value={category.id} />
                              <input type="hidden" name="delta" value="-1" />
                              <input type="hidden" name="page" value={page} />
                              <input type="hidden" name="cat" value={catId ?? ""} />
                              <input type="hidden" name="q" value={keyword} />
                              <button className="button-secondary" type="submit">
                                ↑
                              </button>
                            </form>
                            <form action={moveCategoryAction}>
                              <input type="hidden" name="id" value={category.id} />
                              <input type="hidden" name="delta" value="1" />
                              <input type="hidden" name="page" value={page} />
                              <input type="hidden" name="cat" value={catId ?? ""} />
                              <input type="hidden" name="q" value={keyword} />
                              <button className="button-secondary" type="submit">
                                ↓
                              </button>
                            </form>
                            <form action={deleteCategoryAction}>
                              <input type="hidden" name="id" value={category.id} />
                              <input type="hidden" name="page" value={page} />
                              <input type="hidden" name="cat" value={catId ?? ""} />
                              <input type="hidden" name="q" value={keyword} />
                              <button className="button-danger" type="submit">
                                删除
                              </button>
                            </form>
                          </div>
                        </div>
                      </details>
                    </div>
                  ))}
                </div>
                <form action={createCategoryAction} className="mt-4 space-y-2">
                  <input type="hidden" name="page" value={page} />
                  <input type="hidden" name="cat" value={catId ?? ""} />
                  <input type="hidden" name="q" value={keyword} />
                  <input className="input" name="name" placeholder="新分类名称" required />
                  <button className="button-primary w-full" type="submit">
                    新建分类
                  </button>
                </form>
              </section>

              <section className="tech-panel-strong p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  添加书签
                </h2>
                <form action={createBookmarkAction} className="mt-3 space-y-2">
                  <input type="hidden" name="page" value={page} />
                  <input type="hidden" name="cat" value={catId ?? ""} />
                  <input type="hidden" name="q" value={keyword} />
                  <input className="input" name="title" placeholder="标题" required maxLength={160} />
                  <input className="input" name="url" placeholder="https://example.com" required />
                  <select className="input" name="catId" defaultValue={catId ?? ""}>
                    <option value="">未分类</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <select className="input" name="visibility" defaultValue="PRIVATE">
                    <option value="PRIVATE">私有</option>
                    <option value="PUBLIC">公开</option>
                  </select>
                  <input className="input" name="note" placeholder="备注（可选）" maxLength={500} />
                  <input className="input" name="iconUrl" placeholder="图标地址（可选）" />
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="fetchIcon" defaultChecked />
                    自动抓取图标
                  </label>
                  <button className="button-primary w-full" type="submit">
                    添加
                  </button>
                </form>
              </section>

              <section className="tech-panel-strong p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  导入 / 导出
                </h2>
                <form action={importBookmarksAction} className="mt-3 space-y-2" encType="multipart/form-data">
                  <input type="hidden" name="page" value={page} />
                  <input type="hidden" name="cat" value={catId ?? ""} />
                  <input type="hidden" name="q" value={keyword} />
                  <input
                    className="input"
                    name="file"
                    type="file"
                    accept=".html,.htm,text/html"
                    required
                  />
                  <button className="button-primary w-full" type="submit">
                    导入书签 HTML
                  </button>
                  <small className="admin-settings-note block">
                    支持浏览器导出的书签文件，最大 2 MB、5000 条；按链接去重。
                  </small>
                </form>
                <div className="mt-3 flex gap-2">
                  <a className="button-secondary flex-1" href="/api/me/export?format=html">
                    导出 HTML
                  </a>
                  <a className="button-secondary flex-1" href="/api/me/export?format=json">
                    备份 JSON
                  </a>
                </div>
              </section>
            </aside>

            <section className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <form action="/me" className="flex flex-1 gap-2">
                  {catId ? <input type="hidden" name="cat" value={catId} /> : null}
                  <input
                    className="input"
                    type="search"
                    name="q"
                    defaultValue={keyword}
                    placeholder="搜索标题或链接..."
                  />
                  <button className="button-secondary" type="submit">
                    搜索
                  </button>
                </form>
                <span className="text-sm text-[var(--color-muted)]">
                  共 {total} 条 · 第 {page}/{totalPages} 页
                </span>
              </div>

              <div className="space-y-3">
                {bookmarks.length ? (
                  bookmarks.map((bookmark) => (
                    <details key={bookmark.id} className="tech-panel-strong px-5 py-4">
                      <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                        <span className="flex-1 truncate font-medium">{bookmark.title}</span>
                        {bookmark.category ? (
                          <span className="admin-status-pill">{bookmark.category.name}</span>
                        ) : (
                          <span className="admin-status-pill">未分类</span>
                        )}
                        <span className={`admin-status-pill ${bookmark.visibility === "PUBLIC" ? "is-on" : ""}`}>
                          {bookmark.visibility === "PUBLIC" ? "公开" : "私有"}
                        </span>
                        {bookmark.status !== "ACTIVE" ? (
                          <span className="admin-status-pill">{bookmark.status}</span>
                        ) : null}
                        <span className="text-xs text-[var(--color-muted)]">
                          {dateTimeFormatter.format(bookmark.updatedAt)}
                        </span>
                      </summary>
                      <div className="mt-4 space-y-3">
                        <p className="break-all text-sm text-[var(--color-muted)]">
                          <Link className="admin-text-link" href={bookmark.url} target="_blank" rel="noreferrer">
                            {bookmark.url}
                          </Link>
                        </p>
                        {bookmark.note ? <p className="text-sm">{bookmark.note}</p> : null}
                        <form action={updateBookmarkAction} className="grid gap-2 sm:grid-cols-2">
                          <input type="hidden" name="id" value={bookmark.id} />
                          <input type="hidden" name="page" value={page} />
                          <input type="hidden" name="cat" value={catId ?? ""} />
                          <input type="hidden" name="q" value={keyword} />
                          <input className="input" name="title" defaultValue={bookmark.title} required />
                          <input className="input" name="url" defaultValue={bookmark.url} required />
                          <select className="input" name="catId" defaultValue={bookmark.catId ?? ""}>
                            <option value="">未分类</option>
                            {categories.map((category) => (
                              <option key={category.id} value={category.id}>
                                {category.name}
                              </option>
                            ))}
                          </select>
                          <select className="input" name="visibility" defaultValue={bookmark.visibility}>
                            <option value="PRIVATE">私有</option>
                            <option value="PUBLIC">公开</option>
                          </select>
                          <input className="input" name="note" defaultValue={bookmark.note ?? ""} placeholder="备注" />
                          <input className="input" name="iconUrl" defaultValue={bookmark.iconUrl ?? ""} placeholder="图标地址" />
                          <div className="flex gap-2 sm:col-span-2">
                            <button className="button-primary" type="submit">
                              保存
                            </button>
                          </div>
                        </form>
                        <div className="flex flex-wrap gap-2">
                          <form action={submitBookmarkAction}>
                            <input type="hidden" name="id" value={bookmark.id} />
                            <input type="hidden" name="page" value={page} />
                            <input type="hidden" name="cat" value={catId ?? ""} />
                            <input type="hidden" name="q" value={keyword} />
                            <button className="button-secondary" type="submit">
                              提交到首页展示
                            </button>
                          </form>
                          <form action={toggleBookmarkVisibilityAction}>
                            <input type="hidden" name="id" value={bookmark.id} />
                            <input type="hidden" name="page" value={page} />
                            <input type="hidden" name="cat" value={catId ?? ""} />
                            <input type="hidden" name="q" value={keyword} />
                            <input
                              type="hidden"
                              name="visibility"
                              value={bookmark.visibility === "PUBLIC" ? "PRIVATE" : "PUBLIC"}
                            />
                            <button className="button-secondary" type="submit">
                              {bookmark.visibility === "PUBLIC" ? "设为私有" : "设为公开"}
                            </button>
                          </form>
                          <form action={moveBookmarkAction}>
                            <input type="hidden" name="id" value={bookmark.id} />
                            <input type="hidden" name="delta" value="-1" />
                            <input type="hidden" name="page" value={page} />
                            <input type="hidden" name="cat" value={catId ?? ""} />
                            <input type="hidden" name="q" value={keyword} />
                            <button className="button-secondary" type="submit">
                              ↑
                            </button>
                          </form>
                          <form action={moveBookmarkAction}>
                            <input type="hidden" name="id" value={bookmark.id} />
                            <input type="hidden" name="delta" value="1" />
                            <input type="hidden" name="page" value={page} />
                            <input type="hidden" name="cat" value={catId ?? ""} />
                            <input type="hidden" name="q" value={keyword} />
                            <button className="button-secondary" type="submit">
                              ↓
                            </button>
                          </form>
                          <form action={deleteBookmarkAction}>
                            <input type="hidden" name="id" value={bookmark.id} />
                            <input type="hidden" name="page" value={page} />
                            <input type="hidden" name="cat" value={catId ?? ""} />
                            <input type="hidden" name="q" value={keyword} />
                            <button className="button-danger" type="submit">
                              删除
                            </button>
                          </form>
                        </div>
                      </div>
                    </details>
                  ))
                ) : (
                  <div className="tech-panel-strong px-6 py-10 text-center text-sm text-[var(--color-muted)]">
                    还没有书签，从左侧添加第一条。
                  </div>
                )}
              </div>

              {totalPages > 1 ? (
                <nav className="mt-6 flex items-center justify-center gap-2" aria-label="分页">
                  {page > 1 ? (
                    <Link className="button-secondary" href={buildMeHref({ ...back, page: page - 1 })}>
                      上一页
                    </Link>
                  ) : null}
                  <span className="text-sm text-[var(--color-muted)]">
                    {page} / {totalPages}
                  </span>
                  {page < totalPages ? (
                    <Link className="button-secondary" href={buildMeHref({ ...back, page: page + 1 })}>
                      下一页
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </section>
          </div>
        </div>
      </main>

      <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
    </div>
  );
}
