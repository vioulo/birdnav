import { cache } from "react";

import { prisma } from "@/lib/prisma";

export const THEME_COOKIE = "birdnav_theme";

export const defaultOptions = {
  "site.title": "BIRDNAV",
  "site.subtitle": "Curated links for focused browsing.",
  "site.description": "A sharp-edged navigation site for curated links and focused browsing.",
  "site.keywords": "navigation, links, bookmarks, BirdNav",
  "site.url": "",
  "site.og_image": "",
  "ui.radius": "0",
  "nav.links": "",
  "site.click_behavior": "detail",
  "home.page_size": "100",
  "home.featured_limit": "12",
  "footer.copyright": "© 2026 BirdNav. All rights reserved.",
  "footer.links": "OpenAI|https://openai.com\nGitHub|https://github.com",
  "mail.enabled": "false",
  "mail.smtp_host": "",
  "mail.smtp_port": "465",
  "mail.smtp_secure": "true",
  "mail.smtp_user": "",
  "mail.smtp_password": "",
  "mail.from_name": "",
  "mail.from_address": "",
  "user.registration_open": "true",
  "user.require_email_verification": "false",
  "user.public_profiles": "true",
  "user.max_bookmarks": "500",
  "user.max_categories": "20",
  "user.max_public_items": "50",
} as const;

export type SiteClickBehavior = "detail" | "direct";
export type ThemeMode = "dark" | "light";

export function isThemeMode(value: string): value is ThemeMode {
  return value === "dark" || value === "light";
}

export function isSiteClickBehavior(value: string): value is SiteClickBehavior {
  return value === "detail" || value === "direct";
}

const loadOptionsMap = cache(async () => {
  try {
    const items = await prisma.option.findMany();

    return items.reduce<Record<string, string>>((acc, item) => {
      acc[item.optKey] = item.optValue;
      return acc;
    }, {});
  } catch {
    return {};
  }
});

export async function getOptionsMap() {
  return loadOptionsMap();
}

export async function getOptionValue(key: keyof typeof defaultOptions | string, fallback?: string) {
  const options = await loadOptionsMap();

  if (options[key]) {
    return options[key];
  }

  return fallback ?? defaultOptions[key as keyof typeof defaultOptions] ?? "";
}

export async function upsertOption(optKey: string, optValue: string) {
  return prisma.option.upsert({
    where: { optKey },
    update: { optValue },
    create: { optKey, optValue },
  });
}

export function parseFooterLinks(input: string) {
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, href] = line.split("|").map((part) => part.trim());

      return {
        label: label || href || "",
        href: href || "#",
      };
    })
    .filter((item) => item.label && item.href);
}

export type HeaderNavLink = {
  label: string;
  href: string;
  external: boolean;
};

export function parseNavLinks(input: string): HeaderNavLink[] {
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, href] = line.split("|").map((part) => part.trim());
      const target = href || "#";

      return {
        label: label || target,
        href: target,
        external: /^https?:\/\//i.test(target) || target.startsWith("//"),
      };
    })
    .filter((item) => item.label && item.href);
}
