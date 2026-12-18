"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";
import type { HeaderNavLink, ThemeMode } from "@/lib/options";

type HeaderAction = {
  label: string;
  href: string;
  external?: boolean;
  strong?: boolean;
};

export type HeaderUser = {
  username: string;
  displayName?: string | null;
};

type SiteHeaderProps = {
  title?: string;
  meta: string[];
  children?: ReactNode;
  actions?: HeaderAction[];
  navLinks?: HeaderNavLink[];
  initialTheme?: ThemeMode;
  redirectTo?: string;
  currentUser?: HeaderUser | null;
};

function NavLink({ link }: { link: HeaderNavLink }) {
  if (link.external) {
    return (
      <a
        className="header-nav-link"
        href={link.href}
        target="_blank"
        rel="noreferrer"
      >
        {link.label}
      </a>
    );
  }

  return (
    <Link className="header-nav-link" href={link.href}>
      {link.label}
    </Link>
  );
}

function AccountBadge({ user }: { user: HeaderUser }) {
  const displayName = user.displayName?.trim();
  const accountName = displayName || `@${user.username}`;
  const initial = (displayName || user.username).slice(0, 1).toUpperCase() || "U";

  return (
    <Link
      className="header-account"
      href="/me"
      title={`${user.username} 的个人空间`}
    >
      <span className="header-account-avatar" aria-hidden="true">
        {initial}
      </span>
      <span className="header-account-copy">
        <span className="header-account-label">signed in</span>
        <span className="header-account-name">{accountName}</span>
      </span>
    </Link>
  );
}

export function SiteHeader({
  title = "BIRDNAV",
  meta,
  children,
  actions,
  navLinks = [],
  initialTheme,
  redirectTo = "/",
  currentUser = null,
}: SiteHeaderProps) {
  const themeToggle = <ThemeToggle initialTheme={initialTheme} redirectTo={redirectTo} />;
  const navMenu = navLinks.length ? (
    <nav className="header-nav" aria-label="主导航">
      {navLinks.map((link) => (
        <NavLink key={`${link.label}-${link.href}`} link={link} />
      ))}
    </nav>
  ) : null;
  const visibleActions = currentUser
    ? actions?.filter(
        (action) => !action.href.startsWith("/login") && !action.href.startsWith("/register"),
      )
    : actions;

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="site-header-top">
          <Link className="header-brand" href="/">
            <img
              className="logo-img"
              src="/logo.png"
              alt="BirdNav logo"
              width={52}
              height={52}
            />
            <div className="header-brand-text">
              <div className="header-brand-title">{title}</div>
              <div className="header-brand-meta">
                {meta.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </div>
          </Link>
          {navMenu}
          <div className="site-header-right">
            {children}
            <div className="site-header-actions">
              {visibleActions?.map((action) =>
                action.external ? (
                  <a
                    key={`${action.label}-${action.href}`}
                    className={`header-action-link ${action.strong ? "is-strong" : ""}`}
                    href={action.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {action.label}
                  </a>
                ) : (
                  <Link
                    key={`${action.label}-${action.href}`}
                    className={`header-action-link ${action.strong ? "is-strong" : ""}`}
                    href={action.href}
                  >
                    {action.label}
                  </Link>
                ),
              )}
              {currentUser ? <AccountBadge user={currentUser} /> : null}
              {themeToggle}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
