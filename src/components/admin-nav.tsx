"use client";

import { ConsoleNav } from "@/components/console-nav";
import type { ConsoleNavItem } from "@/lib/console-nav";

export function AdminNav({ items }: { items: ConsoleNavItem[] }) {
  return <ConsoleNav items={items} />;
}
