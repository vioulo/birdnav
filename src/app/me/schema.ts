import type { Prisma } from "@prisma/client";

export const PAGE_SIZE = 24;

export type BookmarkRow = Prisma.BookmarkGetPayload<{
  include: { category: true };
}>;

export type UserCategoryRow = Prisma.UserCategoryGetPayload<{
  include: { _count: { select: { bookmarks: true } } };
}>;

export function buildMeHref(params: {
  page?: number;
  cat?: number | string;
  q?: string;
  success?: string;
  error?: string;
  modal?: string;
}) {
  const searchParams = new URLSearchParams();

  if (params.page && params.page > 1) {
    searchParams.set("page", String(params.page));
  }

  if (params.cat) {
    searchParams.set("cat", String(params.cat));
  }

  if (params.q) {
    searchParams.set("q", params.q);
  }

  if (params.success) {
    searchParams.set("success", params.success);
  }

  if (params.error) {
    searchParams.set("error", params.error);
  }

  if (params.modal) {
    searchParams.set("modal", params.modal);
  }

  const query = searchParams.toString();
  return query ? `/me/bookmarks?${query}` : "/me/bookmarks";
}
