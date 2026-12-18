"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Bookmark,
  ExternalLink,
  FileText,
  FolderTree,
  Globe,
  Inbox,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { ConsoleIconName, ConsoleNavItem } from "@/lib/console-nav";

const iconMap: Record<ConsoleIconName, LucideIcon> = {
  dashboard: LayoutDashboard,
  categories: FolderTree,
  sites: Globe,
  submissions: Inbox,
  users: Users,
  settings: Settings,
  logs: FileText,
  front: ExternalLink,
  profile: UserRound,
  admin: ShieldCheck,
  bookmarks: Bookmark,
  notifications: Bell,
};

export function ConsoleNav({ items }: { items: ConsoleNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="admin-nav" aria-label="控制台导航">
      {items.map((item) => {
        const active = !item.external && pathname === item.href;
        const Icon = iconMap[item.icon];
        const className = [
          "admin-nav-link",
          active ? "active" : "",
          item.frontStage ? "is-front-stage" : "",
          item.crossStage ? `is-cross-stage is-${item.crossStage}-entry` : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <Link
            key={`${item.label}-${item.href}`}
            href={item.href}
            className={className}
            aria-current={active ? "page" : undefined}
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noreferrer" : undefined}
          >
            <Icon size={16} strokeWidth={1.75} className="admin-nav-icon" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
