import { redirect } from "next/navigation";

import { logoutAllSessions } from "@/lib/auth";

export async function POST() {
  await logoutAllSessions();
  redirect("/");
}
