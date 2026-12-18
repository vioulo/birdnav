import type { MetadataRoute } from "next";

import { getOptionValue } from "@/lib/options";
import { prisma } from "@/lib/prisma";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (await getOptionValue("site.url")).trim().replace(/\/+$/, "");
  const entries: MetadataRoute.Sitemap = [];

  if (!baseUrl) {
    return entries;
  }

  const [sites, profilesEnabled] = await Promise.all([
    prisma.site.findMany({
      where: { isPublished: true },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    getOptionValue("user.public_profiles"),
  ]);

  entries.push({ url: baseUrl, changeFrequency: "daily", priority: 1 });

  for (const site of sites) {
    entries.push({
      url: `${baseUrl}/site/${site.slug}`,
      lastModified: site.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  if (profilesEnabled === "true") {
    const profiles = await prisma.user.findMany({
      where: { status: "ACTIVE", profileVisibility: "PUBLIC", slug: { not: null } },
      select: { slug: true, updatedAt: true },
    });

    for (const profile of profiles) {
      if (profile.slug) {
        entries.push({
          url: `${baseUrl}/u/${profile.slug}`,
          lastModified: profile.updatedAt,
          changeFrequency: "weekly",
          priority: 0.5,
        });
      }
    }
  }

  return entries;
}
