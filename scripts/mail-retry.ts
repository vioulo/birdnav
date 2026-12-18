import { getPrisma } from "@/lib/prisma";
import { getOptionsMap } from "@/lib/options";
import { inspectMailConfig, sendMail } from "@/lib/mail";

const MAX_ATTEMPTS = 5;
const RETRY_BASE_DELAY_MS = 5 * 60 * 1000;

async function main() {
  const prisma = getPrisma();
  const options = await getOptionsMap();
  const config = {
    enabled: options["mail.enabled"] === "true",
    host: options["mail.smtp_host"]?.trim() || "",
    port: Number(options["mail.smtp_port"] || "465"),
    secure: options["mail.smtp_secure"] === "true",
    user: options["mail.smtp_user"]?.trim() || "",
    password: options["mail.smtp_password"] || "",
    fromName: options["mail.from_name"]?.trim() || "",
    fromAddress: options["mail.from_address"]?.trim() || "",
  };
  const issues = inspectMailConfig(config);

  if (!config.enabled || issues.length) {
    console.info(`Mail retry skipped: ${config.enabled ? issues[0] : "邮件发送未启用。"}`);
    await prisma.$disconnect();
    return;
  }

  const now = new Date();
  const pending = await prisma.mailOutbox.findMany({
    where: {
      status: { in: ["PENDING", "FAILED"] },
      attempts: { lt: MAX_ATTEMPTS },
      OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
    },
    orderBy: { id: "asc" },
    take: 100,
  });
  let sent = 0;
  let failed = 0;

  for (const mail of pending) {
    try {
      await sendMail({ to: mail.toAddress, subject: mail.subject, text: mail.body }, config);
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

  console.info(`Mail retry: sent=${sent} failed=${failed} skipped=${pending.length - sent - failed}`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await getPrisma().$disconnect();
  process.exit(1);
});
