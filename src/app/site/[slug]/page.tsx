import type { CSSProperties } from "react";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SiteIcon } from "@/components/site-icon";
import { SiteDetailActions } from "@/components/site-detail-actions";
import { RatingDialog } from "@/components/rating-dialog";
import { getCurrentUser } from "@/lib/auth";
import { getHeaderNavLinks } from "@/lib/navigation";
import { getOptionValue, parseFooterLinks } from "@/lib/options";
import { prisma } from "@/lib/prisma";
import { getThemeMode } from "@/lib/theme";
import { appendUtmSource, extractUtmSource } from "@/lib/utils";
import { getSiteRatingSummary, listSiteRatings } from "@/services/users/rating-service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const site = /^\d+$/.test(slug)
    ? await prisma.site.findUnique({ where: { id: Number(slug) } })
    : await prisma.site.findUnique({ where: { slug } });

  if (!site || !site.isPublished) {
    return { title: "站点不存在", robots: { index: false, follow: false } };
  }

  return {
    title: site.name,
    description: site.description || undefined,
    alternates: { canonical: `/site/${site.slug}` },
  };
}

export default async function SiteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ratingSuccess?: string; ratingError?: string }>;
}) {
  const feedback = await searchParams;
  const { slug } = await params;
  const headersList = await headers();
  const utmSource = extractUtmSource(headersList.get("host") || "");
  const legacySiteId = /^\d+$/.test(slug) ? Number(slug) : null;
  const siteWhere: Prisma.SiteWhereUniqueInput = legacySiteId
    ? { id: legacySiteId }
    : { slug };

  const [site, siteTitle, footerText, footerLinksRaw, themeMode, navLinks] =
    await Promise.all([
      prisma.site.findUnique({
        where: siteWhere,
        include: {
          category: true,
        },
      }),
      getOptionValue("site.title"),
      getOptionValue("footer.copyright"),
      getOptionValue("footer.links"),
      getThemeMode(),
      getHeaderNavLinks(),
    ]);

  if (!site || !site.isPublished) {
    notFound();
  }

  if (legacySiteId) {
    redirect(`/site/${site.slug}`);
  }

  const viewer = await getCurrentUser();
  const [ratingSummary, recentRatings] = await Promise.all([
    getSiteRatingSummary(site.id, viewer?.id ?? null),
    listSiteRatings(site.id),
  ]);

  const footerLinks = parseFooterLinks(footerLinksRaw);
  const detailStyle = {
    "--detail-color": site.category.color,
  } as CSSProperties;

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader
        title={siteTitle}
        meta={["detail node", site.category.name]}
        initialTheme={themeMode}
        redirectTo={`/site/${site.slug}`}
        navLinks={navLinks}
        currentUser={viewer}
        actions={[
          { label: "登录", href: `/login?next=${encodeURIComponent(`/site/${site.slug}`)}` },
          { label: "注册", href: "/register", strong: true },
        ]}
      />

      <main className="site-main detail-main" style={detailStyle}>
        <div className="detail-shell">
          <section className="detail-card">
            <div className="detail-summary-row">
              <span className="detail-icon" aria-hidden="true">
                <SiteIcon
                  src={site.iconUrl}
                  label={site.name}
                  alt={site.name}
                  imgClassName=""
                  fallbackClassName=""
                />
              </span>
              <div className="detail-title-block">
                <div className="detail-title-copy">
                  <h1>
                    <span className="detail-title-name">{site.name}</span>
                    <span
                      className="detail-rating-badge"
                      title={
                        ratingSummary.count
                          ? `平均 ${ratingSummary.average.toFixed(1)} 分，共 ${ratingSummary.count} 人评分`
                          : "暂无评分"
                      }
                    >
                      <strong>{ratingSummary.count ? ratingSummary.average.toFixed(1) : "—"}</strong>
                      <small>{ratingSummary.count ? `${ratingSummary.count} 人` : "评分不足"}</small>
                    </span>
                  </h1>
                  <Link className="detail-category" href={`/?category=${site.category.slug}`}>
                    <span className="detail-color-chip" aria-hidden="true" />
                    {site.category.name}
                  </Link>
                </div>
                <SiteDetailActions href={appendUtmSource(site.url, utmSource)}>
                  <RatingDialog
                    siteId={site.id}
                    slug={site.slug}
                    initialScore={ratingSummary.mine?.score}
                    initialComment={ratingSummary.mine?.comment}
                    signedIn={Boolean(viewer)}
                    loginHref={`/login?next=${encodeURIComponent(`/site/${site.slug}`)}`}
                  />
                </SiteDetailActions>
              </div>
            </div>

            <div className="detail-description">
              <p className="detail-label">Description</p>
              <p>{site.description || "这个链接还没有填写简介，但入口已经可以使用。"}</p>
            </div>

            <div className="detail-rating-section" id="ratings">
              <div className="detail-rating-head">
                <p className="detail-label">评分 · Rating</p>
                <p className="detail-rating-summary">
                  {ratingSummary.count
                    ? `平均 ${ratingSummary.average.toFixed(1)} / 100 · ${ratingSummary.count} 人评分`
                    : "暂无评分，评分不足。"}
                </p>
              </div>
              {feedback.ratingSuccess ? (
                <p className="admin-feedback is-success">{feedback.ratingSuccess}</p>
              ) : null}
              {feedback.ratingError ? (
                <p className="admin-feedback is-error">{feedback.ratingError}</p>
              ) : null}
              {recentRatings.length ? (
                <ul className="detail-rating-list">
                  {recentRatings.map((item) => (
                    <li key={item.id}>
                      <span className="detail-rating-list-score">{item.score}</span>
                      <span className="detail-rating-list-user">@{item.user.username}</span>
                      <span className="detail-rating-list-comment">{item.comment}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>

        </div>
      </main>

      <SiteFooter copyright={footerText} links={footerLinks} />
    </div>
  );
}
