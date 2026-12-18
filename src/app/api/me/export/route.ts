import { NextResponse, type NextRequest } from "next/server";

import {
  normalizeBookmarkUrl,
  buildNetscapeBookmarks,
} from "@/lib/bookmark-transfer";
import { getCurrentUserContext } from "@/lib/auth";
import {
  exportBookmarks,
  exportUncategorizedBookmarks,
} from "@/services/users/user-transfer-service";

export async function GET(request: NextRequest) {
  const context = await getCurrentUserContext();

  if (!context) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const format = request.nextUrl.searchParams.get("format") === "json" ? "json" : "html";
  const [categories, uncategorized] = await Promise.all([
    exportBookmarks(context.user.id),
    exportUncategorizedBookmarks(context.user.id),
  ]);

  if (format === "json") {
    const payload = {
      exportedAt: new Date().toISOString(),
      categories: categories.map((category) => ({
        name: category.name,
        bookmarks: category.bookmarks.map((bookmark) => ({
          title: bookmark.title,
          url: bookmark.url,
          note: bookmark.note,
          visibility: bookmark.visibility,
          status: bookmark.status,
        })),
      })),
      uncategorized: uncategorized.map((bookmark) => ({
        title: bookmark.title,
        url: bookmark.url,
        note: bookmark.note,
        visibility: bookmark.visibility,
        status: bookmark.status,
      })),
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="birdnav-bookmarks-${Date.now()}.json"`,
      },
    });
  }

  const groups = categories.map((category) => ({
    folder: category.name,
    items: category.bookmarks.map((bookmark) => ({
      title: bookmark.title,
      url: normalizeBookmarkUrl(bookmark.url),
      note: bookmark.note,
    })),
  }));

  if (uncategorized.length) {
    groups.push({
      folder: "未分类",
      items: uncategorized.map((bookmark) => ({
        title: bookmark.title,
        url: normalizeBookmarkUrl(bookmark.url),
        note: bookmark.note,
      })),
    });
  }

  return new NextResponse(buildNetscapeBookmarks(groups), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-disposition": `attachment; filename="birdnav-bookmarks-${Date.now()}.html"`,
    },
  });
}
