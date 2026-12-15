import { prisma } from "@/lib/prisma";

const REVOKED_SESSION_RETENTION_DAYS = 7;

async function main() {
  const now = new Date();
  const revokedCutoff = new Date(
    now.getTime() - REVOKED_SESSION_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );

  const [sessions, throttles] = await prisma.$transaction([
    prisma.adminSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { lt: revokedCutoff } },
        ],
      },
    }),
    prisma.authThrottle.deleteMany({
      where: {
        updatedAt: { lt: revokedCutoff },
        OR: [{ blockedUntil: null }, { blockedUntil: { lt: now } }],
      },
    }),
  ]);

  console.info(
    `Done. sessions=${sessions.count} throttles=${throttles.count} (kept sessions revoked within ${REVOKED_SESSION_RETENTION_DAYS}d)`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
