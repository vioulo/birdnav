import type { Actor, PermissionAction } from "@/lib/permissions";
import { can } from "@/lib/permissions";

export type ConsoleIconName =
  | "dashboard"
  | "categories"
  | "sites"
  | "submissions"
  | "users"
  | "settings"
  | "logs"
  | "front"
  | "profile"
  | "admin"
  | "bookmarks"
  | "notifications";

export type ConsoleNavItem = {
  href: string;
  label: string;
  icon: ConsoleIconName;
  external?: boolean;
  frontStage?: boolean;
  crossStage?: "personal" | "admin";
  permission?: PermissionAction;
};

export const adminConsoleNav: ConsoleNavItem[] = [
  { href: "/admin", label: "概览", icon: "dashboard", permission: "admin:access" },
  { href: "/admin/cats", label: "分类管理", icon: "categories", permission: "site:manage" },
  { href: "/admin/sites", label: "站点管理", icon: "sites", permission: "site:manage" },
  { href: "/admin/submissions", label: "提交审核", icon: "submissions", permission: "submission:review" },
  { href: "/admin/users", label: "用户管理", icon: "users", permission: "user:manage" },
  { href: "/admin/options", label: "基础配置", icon: "settings", permission: "admin:access" },
  { href: "/admin/logs", label: "操作日志", icon: "logs", permission: "admin:access" },
  { href: "/me", label: "个人中心", icon: "profile", crossStage: "personal", permission: "admin:access" },
  { href: "/", label: "查看前台", icon: "front", external: true, frontStage: true },
];

export function filterConsoleNavItems(items: ConsoleNavItem[], actor: Actor | null | undefined) {
  return items.filter((item) => !item.permission || can(actor, item.permission));
}

export function buildUserConsoleNav(options: {
  slug?: string | null;
  canEnterAdmin?: boolean;
}): ConsoleNavItem[] {
  const items: ConsoleNavItem[] = [
    { href: "/me", label: "概览", icon: "dashboard" },
    { href: "/me/categories", label: "分类", icon: "categories" },
    { href: "/me/bookmarks", label: "书签", icon: "bookmarks" },
    { href: "/account", label: "账户设置", icon: "settings" },
    { href: "/me/notifications", label: "通知", icon: "notifications" },
  ];

  if (options.slug) {
    items.push({ href: `/u/${options.slug}`, label: "公开个人页", icon: "profile" });
  }

  if (options.canEnterAdmin) {
    items.push({ href: "/admin", label: "管理后台", icon: "admin", crossStage: "admin" });
  }

  items.push({ href: "/", label: "返回前台", icon: "front", external: true, frontStage: true });

  return items;
}
