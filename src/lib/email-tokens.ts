import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { EmailTokenPurpose } from "@prisma/client";

import { getMailConfig, sendMail } from "@/lib/mail";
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

type MailDelivery = { sent: true } | { sent: false; link: string; reason: string };

async function deliverMail(params: {
  to: string;
  subject: string;
  text: string;
  link: string;
}): Promise<MailDelivery> {
  const config = await getMailConfig();

  if (!config.ready) {
    return { sent: false, link: params.link, reason: config.reason };
  }

  await sendMail({ to: params.to, subject: params.subject, text: params.text }, config.config);

  return { sent: true };
}

export async function sendEmailVerification(user: { id: number; email: string }) {
  const token = await issueEmailToken(user.id, "VERIFY_EMAIL");
  const link = `${await getSiteBaseUrl()}/verify-email?token=${encodeURIComponent(token)}`;

  return deliverMail({
    to: user.email,
    subject: "验证你的 BirdNav 邮箱",
    text: `你好，\n\n请打开下面的链接验证邮箱（24 小时内有效）：\n${link}\n\n如果不是你本人操作，请忽略这封邮件。`,
    link,
  });
}

export async function sendPasswordReset(user: { id: number; email: string }) {
  const token = await issueEmailToken(user.id, "RESET_PASSWORD");
  const link = `${await getSiteBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;

  return deliverMail({
    to: user.email,
    subject: "重置你的 BirdNav 密码",
    text: `你好，\n\n请打开下面的链接重置密码（1 小时内有效）：\n${link}\n\n如果不是你本人操作，请忽略这封邮件。`,
    link,
  });
}
