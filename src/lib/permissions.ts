import type { UserRole, UserStatus } from "@prisma/client";

export type Actor = {
  id: number;
  role: UserRole;
  status: UserStatus;
};

export type PermissionAction =
  | "admin:access"
  | "site:manage"
  | "submission:review"
  | "user:manage"
  | "bookmark:own";

export type Resource = {
  ownerId?: number;
};

const roleRank: Record<UserRole, number> = {
  USER: 0,
  EDITOR: 1,
  ADMIN: 2,
};

const actionMinimumRole: Record<PermissionAction, UserRole> = {
  "admin:access": "ADMIN",
  "site:manage": "ADMIN",
  "submission:review": "ADMIN",
  "user:manage": "ADMIN",
  "bookmark:own": "USER",
};

export function hasRole(
  actor: Pick<Actor, "role" | "status"> | null | undefined,
  minimumRole: UserRole,
): boolean {
  return (
    !!actor &&
    actor.status === "ACTIVE" &&
    roleRank[actor.role] >= roleRank[minimumRole]
  );
}

export function can(
  actor: Actor | null | undefined,
  action: PermissionAction,
  resource?: Resource,
): boolean {
  if (!actor || actor.status !== "ACTIVE") {
    return false;
  }

  if (!hasRole(actor, actionMinimumRole[action])) {
    return false;
  }

  if (action === "bookmark:own" && resource?.ownerId !== undefined) {
    return resource.ownerId === actor.id || actor.role === "ADMIN";
  }

  return true;
}
