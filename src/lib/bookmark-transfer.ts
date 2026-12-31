import { stripUrlParams } from "@/lib/utils";

export type NetscapeBookmark = {
  title: string;
  url: string;
  note: string;
  folder: string;
};

function decodeEntities(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&amp;/g, "&");
}

/**
 * Plain text only: strip tags and decode entities, so imported titles/notes can
 * never carry markup into the app.
 */
function toPlainText(value: string) {
  // Decode first, then strip: entity-encoded markup (<b>) must not survive either.
  const decoded = decodeEntities(value);
  return decoded.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function readAttribute(tag: string, name: string) {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );

  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? "") : "";
}

/**
 * Canonical URL used for deduplication of personal bookmarks: lowercase host,
 * drop fragment and default ports. Query parameters are kept on purpose;
 * public site entries use normalizeSiteUrl to drop them.
 */
export function normalizeBookmarkUrl(input: string) {
  const trimmed = input.trim();

  if (!trimmed) {
    return "";
  }

  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    url.hostname = url.hostname.toLowerCase();
    url.hash = "";

    if (
      (url.protocol === "http:" && url.port === "80") ||
      (url.protocol === "https:" && url.port === "443")
    ) {
      url.port = "";
    }

    return url.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Canonical URL for public site entries: same host normalization as
 * normalizeBookmarkUrl, but query parameters and fragments are dropped.
 */
export function normalizeSiteUrl(input: string) {
  return stripUrlParams(normalizeBookmarkUrl(input));
}

export function parseNetscapeBookmarks(html: string): NetscapeBookmark[] {
  const items: NetscapeBookmark[] = [];
  const folderStack: string[] = [];
  const tokenPattern = /<H3\b[^>]*>([\s\S]*?)<\/H3>|<A\b([^>]*)>([\s\S]*?)<\/A>|<\/DL>/gi;

  for (const match of html.matchAll(tokenPattern)) {
    if (match[0].startsWith("</DL")) {
      folderStack.pop();
      continue;
    }

    if (match[1] !== undefined) {
      folderStack.push(toPlainText(match[1]));
      continue;
    }

    const attributes = match[2] ?? "";
    const href = readAttribute(`<A ${attributes}>`, "href");

    if (!href || /^(javascript|data|vbscript):/i.test(href)) {
      continue;
    }

    items.push({
      title: toPlainText(match[3] ?? "") || href,
      url: href.trim(),
      note: toPlainText(readAttribute(`<A ${attributes}>`, "tags")),
      folder: folderStack.filter(Boolean).join(" / "),
    });
  }

  return items;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildNetscapeBookmarks(
  groups: Array<{ folder: string; items: Array<{ title: string; url: string; note?: string | null }> }>,
) {
  const lines = [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    "<TITLE>Bookmarks</TITLE>",
    "<H1>Bookmarks</H1>",
    "<DL><p>",
  ];

  for (const group of groups) {
    lines.push(`    <DT><H3>${escapeHtml(group.folder || "未分类")}</H3>`);
    lines.push("    <DL><p>");

    for (const item of group.items) {
      const note = item.note ? ` TAGS="${escapeHtml(item.note)}"` : "";
      lines.push(
        `        <DT><A HREF="${escapeHtml(item.url)}"${note}>${escapeHtml(item.title)}</A>`,
      );
    }

    lines.push("    </DL><p>");
  }

  lines.push("</DL><p>");
  return `${lines.join("\n")}\n`;
}
