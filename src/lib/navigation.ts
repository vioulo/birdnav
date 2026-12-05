import { getOptionValue, parseNavLinks, type HeaderNavLink } from "@/lib/options";

export function sanitizeRedirectPath(value: string, fallback = "/") {
  if (!value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }

  return value;
}

export async function getHeaderNavLinks(): Promise<HeaderNavLink[]> {
  return parseNavLinks(await getOptionValue("nav.links"));
}
