import { prisma } from "@/lib/prisma";
import { inferSiteSlugFromUrl, slugifySite } from "@/lib/utils";

export class SiteSlugConflictError extends Error {
  constructor(public readonly slug: string) {
    super(`站点 Slug「${slug}」已存在，请换一个。`);
    this.name = "SiteSlugConflictError";
  }
}

export function buildDefaultSiteSlug(url: string) {
  return inferSiteSlugFromUrl(url) || "site";
}

export async function isSiteSlugAvailable(slug: string, ignoredSiteId?: number) {
  const normalizedSlug = slugifySite(slug) || "site";
  const existingSite = await prisma.site.findUnique({
    where: { slug: normalizedSlug },
    select: { id: true },
  });

  return !existingSite || existingSite.id === ignoredSiteId;
}

/**
 * Resolve the public slug for a site. Slugs are unique; a collision is an error
 * instead of being auto-suffixed with a numeric sequence.
 */
export async function resolveSiteSlug(params: {
  slug?: string | null;
  url: string;
  ignoredSiteId?: number;
  reservedSlugs?: Set<string>;
}) {
  const slug = slugifySite(params.slug || "") || buildDefaultSiteSlug(params.url);

  if (params.reservedSlugs?.has(slug) || !(await isSiteSlugAvailable(slug, params.ignoredSiteId))) {
    throw new SiteSlugConflictError(slug);
  }

  return slug;
}
