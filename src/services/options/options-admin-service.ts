import { recordAuditLog } from "@/lib/audit";
import { defaultOptions, upsertOption } from "@/lib/options";
import type { MailConfig } from "@/lib/mail";
import { stripLinkConfigParams, stripUrlParams } from "@/lib/utils";

export function maskMailPassword(password: string) {
  return password ? "••••••••" : "";
}

export async function updateAdminOptions(params: {
  adminId: number;
  siteTitle: string;
  siteSubtitle: string;
  siteDescription: string;
  siteKeywords: string;
  siteUrl?: string;
  siteOgImage?: string;
  uiRadius: number;
  clickBehavior: string;
  homePageSize: number;
  homeFeaturedLimit: number;
  footerCopyright: string;
  footerLinks: string;
  navLinks: string;
  userRegistrationOpen: boolean;
  userRequireEmailVerification: boolean;
  userPublicProfiles: boolean;
  userMaxBookmarks: number;
  userMaxCategories: number;
  userMaxPublicItems: number;
}) {
  await Promise.all([
    upsertOption("site.title", params.siteTitle || defaultOptions["site.title"]),
    upsertOption("site.subtitle", params.siteSubtitle || defaultOptions["site.subtitle"]),
    upsertOption("site.description", params.siteDescription || defaultOptions["site.description"]),
    upsertOption("site.keywords", params.siteKeywords),
    upsertOption("site.url", params.siteUrl ? stripUrlParams(params.siteUrl) : ""),
    upsertOption("site.og_image", params.siteOgImage ? stripUrlParams(params.siteOgImage) : ""),
    upsertOption("ui.radius", String(params.uiRadius)),
    upsertOption("site.click_behavior", params.clickBehavior),
    upsertOption("home.page_size", String(params.homePageSize)),
    upsertOption("home.featured_limit", String(params.homeFeaturedLimit)),
    upsertOption(
      "footer.copyright",
      params.footerCopyright || defaultOptions["footer.copyright"],
    ),
    upsertOption(
      "footer.links",
      params.footerLinks
        ? stripLinkConfigParams(params.footerLinks)
        : defaultOptions["footer.links"],
    ),
    upsertOption("nav.links", stripLinkConfigParams(params.navLinks)),
    upsertOption("user.registration_open", params.userRegistrationOpen ? "true" : "false"),
    upsertOption(
      "user.require_email_verification",
      params.userRequireEmailVerification ? "true" : "false",
    ),
    upsertOption("user.public_profiles", params.userPublicProfiles ? "true" : "false"),
    upsertOption("user.max_bookmarks", String(params.userMaxBookmarks)),
    upsertOption("user.max_categories", String(params.userMaxCategories)),
    upsertOption("user.max_public_items", String(params.userMaxPublicItems)),
  ]);

  await recordAuditLog({
    userId: params.adminId,
    action: "options.update",
    targetType: "option",
    summary: "更新基础配置",
    payload: {
      siteTitle: params.siteTitle,
      siteSubtitle: params.siteSubtitle,
      siteDescription: params.siteDescription,
      siteKeywords: params.siteKeywords,
      siteUrl: params.siteUrl,
      hasOgImage: !!params.siteOgImage,
      uiRadius: params.uiRadius,
      clickBehavior: params.clickBehavior,
      homePageSize: params.homePageSize,
      homeFeaturedLimit: params.homeFeaturedLimit,
      footerCopyright: params.footerCopyright,
      footerLinksLineCount: params.footerLinks.split("\n").filter(Boolean).length,
      navLinksLineCount: params.navLinks.split("\n").filter(Boolean).length,
      userRegistrationOpen: params.userRegistrationOpen,
      userRequireEmailVerification: params.userRequireEmailVerification,
      userPublicProfiles: params.userPublicProfiles,
      userMaxBookmarks: params.userMaxBookmarks,
      userMaxCategories: params.userMaxCategories,
      userMaxPublicItems: params.userMaxPublicItems,
    },
  });
}

export async function updateMailOptions(params: {
  adminId: number;
  config: MailConfig;
}) {
  const { config } = params;

  await Promise.all([
    upsertOption("mail.enabled", config.enabled ? "true" : "false"),
    upsertOption("mail.smtp_host", config.host),
    upsertOption("mail.smtp_port", String(config.port)),
    upsertOption("mail.smtp_secure", config.secure ? "true" : "false"),
    upsertOption("mail.smtp_user", config.user),
    upsertOption("mail.smtp_password", config.password),
    upsertOption("mail.from_name", config.fromName),
    upsertOption("mail.from_address", config.fromAddress),
  ]);

  await recordAuditLog({
    userId: params.adminId,
    action: "options.mail.update",
    targetType: "option",
    summary: "更新邮件发送配置",
    payload: {
      enabled: config.enabled,
      host: config.host,
      port: config.port,
      secure: config.secure,
      hasUser: !!config.user,
      hasPassword: !!config.password,
      fromAddress: config.fromAddress,
    },
  });
}
