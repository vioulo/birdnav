import type { Prisma, UserRole, UserStatus } from "@prisma/client";

export const PAGE_SIZE = 20;

export const USER_ROLES: UserRole[] = ["USER", "EDITOR", "ADMIN"];
export const USER_STATUSES: UserStatus[] = ["ACTIVE", "SUSPENDED", "DELETED"];

export type UserRow = {
  id: number;
  username: string;
  email: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
  _count: {
    sessions: number;
  };
};

export function buildUsersHref(page: number, keyword = "") {
  const searchParams = new URLSearchParams();

  if (page > 1) {
    searchParams.set("page", String(page));
  }

  if (keyword) {
    searchParams.set("q", keyword);
  }

  const query = searchParams.toString();
  return query ? `/admin/users?${query}` : "/admin/users";
}

export function buildUsersModalHref(page: number, keyword = "") {
  const searchParams = new URLSearchParams();

  if (page > 1) {
    searchParams.set("page", String(page));
  }

  if (keyword) {
    searchParams.set("q", keyword);
  }

  searchParams.set("modal", "new");
  return `/admin/users?${searchParams.toString()}`;
}

export function buildUsersFeedbackHref(
  page: number,
  type: "success" | "error",
  message: string,
  keyword = "",
) {
  const searchParams = new URLSearchParams();

  if (page > 1) {
    searchParams.set("page", String(page));
  }

  if (keyword) {
    searchParams.set("q", keyword);
  }

  searchParams.set(type, message);
  return `/admin/users?${searchParams.toString()}`;
}

export function buildUserWhere(keyword: string): Prisma.UserWhereInput {
  return keyword
    ? {
        OR: [
          { username: { contains: keyword } },
          { email: { contains: keyword } },
        ],
      }
    : {};
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as string[]).includes(value);
}

export function isUserStatus(value: unknown): value is UserStatus {
  return typeof value === "string" && (USER_STATUSES as string[]).includes(value);
}
