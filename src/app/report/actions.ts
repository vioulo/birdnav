"use server";

import { headers } from "next/headers";

import { getCurrentUser } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/public-rate-limit";
import { reportTarget } from "@/services/users/submission-service";

export async function reportTargetAction(input: {
  targetType: "site" | "profile";
  targetId: number;
  targetLabel: string;
  reason: string;
}) {
  const reason = input.reason.trim().slice(0, 500);

  if (!reason) {
    return { ok: false as const, message: "请填写举报原因。" };
  }

  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip")?.trim() ||
    "unknown";
  const [viewer, limit] = await Promise.all([getCurrentUser(), consumeRateLimit(`report:${ip}`, [
    { name: "report", limit: 10, windowMs: 60 * 60 * 1000 },
  ])]);

  if (!limit.allowed) {
    return { ok: false as const, message: "举报过于频繁，请稍后再试。" };
  }

  await reportTarget({
    reporterId: viewer?.id ?? null,
    targetType: input.targetType,
    targetId: input.targetId,
    targetLabel: input.targetLabel,
    reason,
  });

  return { ok: true as const };
}
