import "server-only";

import { Prisma } from "@prisma/client";

import { hashPassword, verifyPassword } from "@/lib/auth";
import { consumeEmailToken, sendEmailVerification, sendPasswordReset } from "@/lib/email-tokens";
import { getOptionValue } from "@/lib/options";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

const RESERVED_SLUGS: Record<string, true> = {
  admin: true,
  me: true,
  u: true,
  site: true,
  api: true,
  login: true,
  register: true,
};

async function createUniqueUserSlug(base: string) {
  const root = (slugify(base) || "user").slice(0, 100);
  const candidate = RESERVED_SLUGS[root] ? `${root}-user` : root;

  for (let suffix = 0; suffix < 50; suffix += 1) {
    const slug = suffix ? `${candidate}-${suffix}` : candidate;

    if (!(await prisma.user.findUnique({ where: { slug } }))) {
      return slug;
    }
  }

  return `${candidate}-${Date.now().toString(36)}`;
}

export type RegisterInput = {
  username: string;
  email: string;
  password: string;
};

export type RegisterResult =
  | { ok: true; userId: number; verificationSent: boolean; verificationLink?: string }
  | { ok: false; message: string };

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const registrationOpen = (await getOptionValue("user.registration_open")) === "true";

  if (!registrationOpen) {
    return { ok: false, message: "当前未开放注册。" };
  }

  const email = input.email.trim().toLowerCase();
  const username = input.username.trim();

  // Username and email are both unique credentials. Check them independently so
  // one match never hides a conflict on the other field.
  const [existingEmail, existingUsername] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.user.findFirst({ where: { username }, select: { id: true } }),
  ]);

  if (existingEmail) {
    return { ok: false, message: "该邮箱已注册。" };
  }

  if (existingUsername) {
    return { ok: false, message: "该用户名已被占用。" };
  }

  const slug = await createUniqueUserSlug(username);
  let user;

  try {
    user = await prisma.user.create({
      data: {
        username,
        email,
        slug,
        displayName: username,
        passwordHash: hashPassword(input.password),
      },
    });
  } catch (error) {
    // The database keeps the final say on uniqueness under concurrent signups.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.map(String)
        : [String(error.meta?.target ?? "")];

      return {
        ok: false,
        message: target.some((field) => field.includes("username"))
          ? "该用户名已被占用。"
          : "该邮箱已注册。",
      };
    }

    throw error;
  }

  const requireVerification =
    (await getOptionValue("user.require_email_verification")) === "true";

  if (!requireVerification) {
    return { ok: true, userId: user.id, verificationSent: false };
  }

  const delivery = await sendEmailVerification({ id: user.id, email, username });

  return {
    ok: true,
    userId: user.id,
    verificationSent: delivery.sent,
    verificationLink: delivery.sent ? undefined : delivery.link,
  };
}

export async function verifyEmailToken(token: string) {
  const userId = await consumeEmailToken(token, "VERIFY_EMAIL");

  if (!userId) {
    return false;
  }

  await prisma.user.update({
    where: { id: userId },
    data: { emailVerifiedAt: new Date() },
  });

  return true;
}

export type PasswordResetResult =
  | { ok: true }
  | { ok: false; message: string };

export type BindEmailResult =
  | { ok: true; email: string; verificationRequired: boolean; verificationSent: boolean }
  | { ok: false; message: string };

export async function bindUserEmail(params: {
  userId: number;
  email: string;
  currentPassword: string;
}): Promise<BindEmailResult> {
  const email = params.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      id: true,
      username: true,
      email: true,
      status: true,
      passwordHash: true,
    },
  });

  if (!user || user.status !== "ACTIVE") {
    return { ok: false, message: "账户状态异常，请重新登录。" };
  }

  if (!verifyPassword(params.currentPassword, user.passwordHash)) {
    return { ok: false, message: "当前密码不正确。" };
  }

  if (user.email === email) {
    return { ok: false, message: "该邮箱已绑定到当前账户。" };
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing && existing.id !== user.id) {
    return { ok: false, message: "该邮箱已被其他账户使用。" };
  }

  const requireVerification =
    (await getOptionValue("user.require_email_verification")) === "true";

  try {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          email,
          emailVerifiedAt: requireVerification ? null : new Date(),
        },
      }),
      prisma.emailToken.deleteMany({
        where: {
          userId: user.id,
          purpose: { in: ["VERIFY_EMAIL", "RESET_PASSWORD"] },
          usedAt: null,
        },
      }),
    ]);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, message: "该邮箱已被其他账户使用。" };
    }

    throw error;
  }

  if (!requireVerification) {
    return { ok: true, email, verificationRequired: false, verificationSent: false };
  }

  const delivery = await sendEmailVerification({
    id: user.id,
    email,
    username: user.username,
  });

  return {
    ok: true,
    email,
    verificationRequired: true,
    verificationSent: delivery.sent,
  };
}

export async function requestPasswordReset(email: string): Promise<PasswordResetResult> {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, status: true, username: true },
  });

  // Do not reveal whether the account exists.
  if (!user || user.status !== "ACTIVE" || !user.email) {
    return { ok: true };
  }

  await sendPasswordReset({ id: user.id, email: user.email, username: user.username });

  return { ok: true };
}

export async function resetPasswordWithToken(token: string, nextPassword: string) {
  const userId = await consumeEmailToken(token, "RESET_PASSWORD");

  if (!userId) {
    return { ok: false as const, message: "链接无效或已过期。" };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: hashPassword(nextPassword) },
    }),
    prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return { ok: true as const };
}

export async function deleteOwnAccount(userId: number) {
  await prisma.$transaction([
    prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.emailToken.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        status: "DELETED",
        email: null,
        slug: null,
        avatarUrl: null,
        bio: null,
        emailVerifiedAt: null,
      },
    }),
  ]);
}
