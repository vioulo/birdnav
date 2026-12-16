// No "server-only" guard: scripts/mail-retry.ts imports this from the CLI too.

import { getMailConfig, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

const MAX_ATTEMPTS = 5;
const RETRY_BASE_DELAY_MS = 5 * 60 * 1000;

export type MailTemplateName = "verifyEmail" | "resetPassword" | "notification";

type MailTemplate = {
  subject: (params: Record<string, string>) => string;
  text: (params: Record<string, string>) => string;
};

export const mailTemplates: Record<MailTemplateName, MailTemplate> = {
  verifyEmail: {
    subject: () => "验证你的 BirdNav 邮箱",
    text: ({ username, link }) =>
      `你好 ${username}，\n\n请打开下面的链接验证邮箱（24 小时内有效）：\n${link}\n\n如果不是你本人操作，请忽略这封邮件。`,
  },
  resetPassword: {
    subject: () => "重置你的 BirdNav 密码",
    text: ({ username, link }) =>
      `你好 ${username}，\n\n请打开下面的链接重置密码（1 小时内有效）：\n${link}\n\n如果不是你本人操作，请忽略这封邮件。`,
  },
  notification: {
    subject: ({ title }) => title,
    text: ({ body, link }) => `${body}${link ? `\n\n${link}` : ""}`,
  },
};

export function renderTemplate(name: MailTemplateName, params: Record<string, string>) {
  const template = mailTemplates[name];

  return { subject: template.subject(params), text: template.text(params) };
}

/**
 * Queues a mail and tries to send it right away. Failures stay in the outbox
 * for the retry worker (scripts/mail-retry.ts).
 */
export async function queueMail(params: {
  to: string;
  template: MailTemplateName;
  templateParams: Record<string, string>;
}) {
  const { subject, text } = renderTemplate(params.template, params.templateParams);
  const record = await prisma.mailOutbox.create({
    data: { toAddress: params.to, subject: subject.slice(0, 200), body: text },
  });

  const config = await getMailConfig();

  if (!config.ready) {
    await prisma.mailOutbox.update({
      where: { id: record.id },
      data: {
        status: "FAILED",
        lastError: config.reason.slice(0, 500),
        nextRetryAt: new Date(Date.now() + RETRY_BASE_DELAY_MS),
      },
    });

    return { sent: false as const, reason: config.reason, outboxId: record.id };
  }

  try {
    await sendMail({ to: params.to, subject, text }, config.config);
    await prisma.mailOutbox.update({
      where: { id: record.id },
      data: { status: "SENT", attempts: 1, sentAt: new Date() },
    });

    return { sent: true as const, outboxId: record.id };
  } catch (error) {
    await prisma.mailOutbox.update({
      where: { id: record.id },
      data: {
        status: "PENDING",
        attempts: 1,
        lastError: (error instanceof Error ? error.message : "发送失败").slice(0, 500),
        nextRetryAt: new Date(Date.now() + RETRY_BASE_DELAY_MS),
      },
    });

    return { sent: false as const, reason: "发送失败，已排队重试。", outboxId: record.id };
  }
}

export async function retryPendingMail(limit = 50) {
  const now = new Date();
  const pending = await prisma.mailOutbox.findMany({
    where: {
      status: { in: ["PENDING", "FAILED"] },
      attempts: { lt: MAX_ATTEMPTS },
      OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
    },
    orderBy: { id: "asc" },
    take: limit,
  });

  if (!pending.length) {
    return { sent: 0, failed: 0, skipped: 0 };
  }

  const config = await getMailConfig();

  if (!config.ready) {
    return { sent: 0, failed: 0, skipped: pending.length, reason: config.reason };
  }

  let sent = 0;
  let failed = 0;

  for (const mail of pending) {
    try {
      await sendMail({ to: mail.toAddress, subject: mail.subject, text: mail.body }, config.config);
      await prisma.mailOutbox.update({
        where: { id: mail.id },
        data: { status: "SENT", sentAt: new Date(), attempts: { increment: 1 }, lastError: null },
      });
      sent += 1;
    } catch (error) {
      const attempts = mail.attempts + 1;
      await prisma.mailOutbox.update({
        where: { id: mail.id },
        data: {
          status: attempts >= MAX_ATTEMPTS ? "FAILED" : "PENDING",
          attempts,
          lastError: (error instanceof Error ? error.message : "发送失败").slice(0, 500),
          nextRetryAt: new Date(Date.now() + RETRY_BASE_DELAY_MS * 2 ** attempts),
        },
      });
      failed += 1;
    }
  }

  return { sent, failed, skipped: 0 };
}
