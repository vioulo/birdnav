import { defaultOptions } from "@/lib/options";

export function buildOptionsFeedbackHref(
  type: "success" | "error",
  message: string,
  tab?: string,
) {
  const searchParams = new URLSearchParams();
  searchParams.set(type, message);

  if (tab && /^[a-z]{1,20}$/.test(tab)) {
    searchParams.set("tab", tab);
  }

  return `/admin/options?${searchParams.toString()}`;
}

export function buildCurrentOptions(storedOptions: Record<string, string>) {
  return {
    "site.title":
      storedOptions["site.title"] || defaultOptions["site.title"],
    "site.subtitle":
      storedOptions["site.subtitle"] || defaultOptions["site.subtitle"],
    "site.description":
      storedOptions["site.description"] || defaultOptions["site.description"],
    "site.keywords":
      storedOptions["site.keywords"] || defaultOptions["site.keywords"],
    "site.url":
      storedOptions["site.url"] || defaultOptions["site.url"],
    "site.og_image":
      storedOptions["site.og_image"] || defaultOptions["site.og_image"],
    "ui.radius":
      storedOptions["ui.radius"] || defaultOptions["ui.radius"],
    "site.click_behavior":
      storedOptions["site.click_behavior"] || defaultOptions["site.click_behavior"],
    "home.page_size":
      storedOptions["home.page_size"] || defaultOptions["home.page_size"],
    "home.featured_limit":
      storedOptions["home.featured_limit"] || defaultOptions["home.featured_limit"],
    "footer.copyright":
      storedOptions["footer.copyright"] || defaultOptions["footer.copyright"],
    "footer.links":
      storedOptions["footer.links"] || defaultOptions["footer.links"],
    "nav.links":
      storedOptions["nav.links"] || defaultOptions["nav.links"],
    "mail.enabled":
      storedOptions["mail.enabled"] || defaultOptions["mail.enabled"],
    "mail.smtp_host":
      storedOptions["mail.smtp_host"] || defaultOptions["mail.smtp_host"],
    "mail.smtp_port":
      storedOptions["mail.smtp_port"] || defaultOptions["mail.smtp_port"],
    "mail.smtp_secure":
      storedOptions["mail.smtp_secure"] || defaultOptions["mail.smtp_secure"],
    "mail.smtp_user":
      storedOptions["mail.smtp_user"] || defaultOptions["mail.smtp_user"],
    "mail.smtp_password":
      storedOptions["mail.smtp_password"] || defaultOptions["mail.smtp_password"],
    "mail.from_name":
      storedOptions["mail.from_name"] || defaultOptions["mail.from_name"],
    "mail.from_address":
      storedOptions["mail.from_address"] || defaultOptions["mail.from_address"],
    "user.registration_open":
      storedOptions["user.registration_open"] || defaultOptions["user.registration_open"],
    "user.require_email_verification":
      storedOptions["user.require_email_verification"] ||
      defaultOptions["user.require_email_verification"],
    "user.public_profiles":
      storedOptions["user.public_profiles"] || defaultOptions["user.public_profiles"],
    "user.max_bookmarks":
      storedOptions["user.max_bookmarks"] || defaultOptions["user.max_bookmarks"],
    "user.max_categories":
      storedOptions["user.max_categories"] || defaultOptions["user.max_categories"],
    "user.max_public_items":
      storedOptions["user.max_public_items"] || defaultOptions["user.max_public_items"],
  };
}
