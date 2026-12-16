import type { UserRole, UserStatus } from "@prisma/client";

import { hashPassword } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { getActionErrorMessage } from "@/lib/db-errors";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

async function createUniqueUserSlug(base: string) {
  const root = (slugify(base) || "user").slice(0, 100);

  for (let suffix = 0; suffix < 50; suffix += 1) {
    const slug = suffix ? `${root}-${suffix}` : root;

    if (!(await prisma.user.findUnique({ where: { slug } }))) {
      return slug;
    }
  }

  return `${root}-${Date.now().toString(36)}`;
}

export async function createAdminUser(params: {
  adminId: number;
  username: string;
  email: string;
  password: string;
  role: UserRole;
}) {
  const username = params.username.trim();
  const email = params.email.trim().toLowerCase();
  const existing = await prisma.user.findFirst({
    where: { OR: [{ username }, { email }] },
    select: { username: true, email: true },
  });

  if (existing?.username === username) {
    throw new Error("用户名已被占用。");
  }

  if (existing?.email === email) {
    throw new Error("邮箱已被占用。");
  }

  const user = await prisma.user.create({
    data: {
      username,
      email,
      slug: await createUniqueUserSlug(username),
      displayName: username,
      passwordHash: hashPassword(params.password),
      role: params.role,
      emailVerifiedAt: new Date(),
    },
  });

  await recordAuditLog({
    userId: params.adminId,
    action: "user.create",
    targetType: "user",
    targetId: user.id,
    summary: `创建用户 ${user.username}（${user.role}）`,
    payload: { email: user.email, role: user.role },
  });

  return user;
}

export async function updateAdminUserRole(params: {
  adminId: number;
  userId: number;
  role: UserRole;
}) {
  if (params.adminId === params.userId) {
    throw new Error("不能修改自己的角色。");
  }

  const user = await prisma.user.update({
    where: { id: params.userId },
    data: { role: params.role },
  });

  await recordAuditLog({
    userId: params.adminId,
    action: "user.role.update",
    targetType: "user",
    targetId: user.id,
    summary: `修改用户 ${user.username} 的角色为 ${user.role}`,
    payload: { role: user.role },
  });

  return user;
}

export async function updateAdminUserStatus(params: {
  adminId: number;
  userId: number;
  status: UserStatus;
}) {
  if (params.adminId === params.userId) {
    throw new Error("不能修改自己的状态。");
  }

  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: params.userId },
      data: { status: params.status },
    });

    if (params.status !== "ACTIVE") {
      await tx.session.updateMany({
        where: { userId: params.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return updated;
  });

  await recordAuditLog({
    userId: params.adminId,
    action: "user.status.update",
    targetType: "user",
    targetId: user.id,
    summary: `修改用户 ${user.username} 的状态为 ${user.status}`,
    payload: { status: user.status },
  });

  return user;
}

export async function resetAdminUserPassword(params: {
  adminId: number;
  userId: number;
  nextPassword: string;
}) {
  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: params.userId },
      data: { passwordHash: hashPassword(params.nextPassword) },
    });

    await tx.session.updateMany({
      where: { userId: params.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return updated;
  });

  await recordAuditLog({
    userId: params.adminId,
    action: "user.password.reset",
    targetType: "user",
    targetId: user.id,
    summary: `重置用户 ${user.username} 的密码`,
  });

  return user;
}

export function getUserActionErrorMessage(error: unknown, fallback: string) {
  return getActionErrorMessage(error, fallback);
}
