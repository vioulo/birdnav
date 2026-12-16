import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ReportDialog } from "@/components/report-dialog";
import { getCurrentUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { prisma } from "@/lib/prisma";
import { getThemeMode } from "@/lib/theme";

async function loadProfile(slug: string) {
  return prisma.user.findFirst({
    where: { slug, status: "ACTIVE" },
    select: {
      id: true,
      username: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
      slug: true,
      profileVisibility: true,
      createdAt: true,
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await loadProfile(slug);

  if (!profile || profile.profileVisibility !== "PUBLIC") {
    return { title: "个人页不存在", robots: { index: false, follow: false } };
  }

  return {
    title: `${profile.displayName || profile.username} 的导航页`,
    description: profile.bio || `${profile.username} 的公开书签导航。`,
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const viewer = await getCurrentUser();
  const profile = await loadProfile(slug);

  if (!profile) {
    notFound();
  }

  const isOwner = viewer?.id === profile.id;

  if (profile.profileVisibility !== "PUBLIC" && !isOwner) {
    notFound();
  }

  const [siteTitle, footerText, footerLinksRaw, themeMode, navLinks, publicProfiles] =
    await Promise.all([
      getOptionValue("site.title"),
      getOptionValue("footer.copyright"),
      getOptionValue("footer.links"),
      getThemeMode(),
      getHeaderNavLinks(),
      getOptionValue("user.public_profiles"),
    ]);

  if (publicProfiles !== "true" && !isOwner) {
    notFound();
  }

  const isVisible = profile.profileVisibility === "PUBLIC";
  const categories = await prisma.userCategory.findMany({
    where: { ownerId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: {
      bookmarks: {
        where: {
          status: "ACTIVE",
          ...(isVisible && !isOwner ? { visibility: "PUBLIC" } : {}),
        },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
  });
  const uncategorized = await prisma.bookmark.findMany({
    where: {
      ownerId: profile.id,
      catId: null,
      status: "ACTIVE",
      ...(isVisible && !isOwner ? { visibility: "PUBLIC" } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });

  const groups = [
    ...categories.filter((category) => category.bookmarks.length),
    ...(uncategorized.length
      ? [{ id: 0, name: "未分类", bookmarks: uncategorized }]
      : []),
  ];

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["profile node", profile.username]}
        initialTheme={themeMode}
        redirectTo={`/u/${slug}`}
        navLinks={navLinks}
      />

      <main className="site-main">
        <div className="mx-auto w-full max-w-4xl px-6 py-12">
          <section className="tech-panel-strong overflow-hidden">
            <div className="tech-grid border-b border-[var(--color-line)] px-8 py-8">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-[var(--color-line)] bg-[var(--color-surface)] text-xl font-semibold">
                  {profile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.avatarUrl} alt={profile.username} className="h-full w-full object-cover" />
                  ) : (
                    profile.username.slice(0, 1).toUpperCase()
                  )}
                </span>
                <div>
                  <p className="eyebrow">Public navigation</p>
                  <h1 className="mt-1 text-2xl font-semibold">
                    {profile.displayName || profile.username}
                  </h1>
                  <p className="mt-1 text-sm text-[var(--color-muted)]">
                    @{profile.username}
                    {!isVisible ? " · 私有页（仅本人可见）" : ""}
                  </p>
                </div>
              </div>
              {profile.bio ? <p className="mt-4 text-sm leading-6">{profile.bio}</p> : null}
            </div>
            {!isOwner ? (
              <div className="flex justify-end px-8 pb-4">
                <ReportDialog targetType="profile" targetId={profile.id} targetLabel={profile.username} />
              </div>
            ) : null}
          </section>

          <div className="mt-8 space-y-8">
            {groups.length ? (
              groups.map((group) => (
                <section key={group.id}>
                  <h2 className="mb-3 text-lg font-semibold">{group.name}</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {group.bookmarks.map((bookmark) => (
                      <Link
                        key={bookmark.id}
                        className="tech-panel-strong block px-5 py-4 transition hover:border-[var(--color-accent)]"
                        href={bookmark.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <strong className="block truncate">{bookmark.title}</strong>
                        {bookmark.note ? (
                          <span className="mt-1 block truncate text-sm text-[var(--color-muted)]">
                            {bookmark.note}
                          </span>
                        ) : null}
                        <span className="mt-1 block truncate text-xs text-[var(--color-muted)]">
                          {bookmark.url}
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              ))
            ) : (
              <div className="tech-panel-strong px-6 py-10 text-center text-sm text-[var(--color-muted)]">
                还没有公开的书签。
              </div>
            )}
          </div>
        </div>
      </main>

      <SiteFooter copyright={footerText} links={parseFooterLinks(footerLinksRaw)} />
    </div>
  );
}
