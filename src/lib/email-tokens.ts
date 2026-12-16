import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { EmailTokenPurpose } from "@prisma/client";

import { queueMail } from "@/lib/mail-queue";
import { getOptionValue } from "@/lib/options";
import { prisma } from "@/lib/prisma";

const VERIFY_EMAIL_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_PASSWORD_TTL_MS = 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function getSiteBaseUrl() {
  const configured = (await getOptionValue("site.url")).trim().replace(/\/+$/, "");

  return configured || "http://localhost:3000";
}

async function issueEmailToken(userId: number, purpose: EmailTokenPurpose) {
  const token = randomBytes(32).toString("base64url");
  const ttlMs = purpose === "VERIFY_EMAIL" ? VERIFY_EMAIL_TTL_MS : RESET_PASSWORD_TTL_MS;

  await prisma.$transaction([
    prisma.emailToken.deleteMany({
      where: { userId, purpose, usedAt: null },
    }),
    prisma.emailToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + ttlMs),
      },
    }),
  ]);

  return token;
}

export async function consumeEmailToken(token: string, purpose: EmailTokenPurpose) {
  const record = await prisma.emailToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (
    !record ||
    record.purpose !== purpose ||
    record.usedAt ||
    record.expiresAt <= new Date()
  ) {
    return null;
  }

  await prisma.emailToken.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });

  return record.userId;
}

export async function sendEmailVerification(user: { id: number; email: string; username: string }) {
  const token = await issueEmailToken(user.id, "VERIFY_EMAIL");
  const link = `${await getSiteBaseUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const result = await queueMail({
    to: user.email,
    template: "verifyEmail",
    templateParams: { username: user.username, link },
  });

  return result.sent ? { sent: true as const } : { sent: false as const, link, reason: result.reason };
}

export async function sendPasswordReset(user: { id: number; email: string; username: string }) {
  const token = await issueEmailToken(user.id, "RESET_PASSWORD");
  const link = `${await getSiteBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const result = await queueMail({
    to: user.email,
    template: "resetPassword",
    templateParams: { username: user.username, link },
  });

  return result.sent ? { sent: true as const } : { sent: false as const, link, reason: result.reason };
}
