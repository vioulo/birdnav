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

type SiteHeaderProps = {
  title?: string;
  meta: string[];
  children?: ReactNode;
  actions?: HeaderAction[];
  navLinks?: HeaderNavLink[];
  initialTheme?: ThemeMode;
  redirectTo?: string;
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

export function SiteHeader({
  title = "BIRDNAV",
  meta,
  children,
  actions,
  navLinks = [],
  initialTheme,
  redirectTo = "/",
}: SiteHeaderProps) {
  const themeToggle = <ThemeToggle initialTheme={initialTheme} redirectTo={redirectTo} />;
  const navMenu = navLinks.length ? (
    <nav className="header-nav" aria-label="主导航">
      {navLinks.map((link) => (
        <NavLink key={`${link.label}-${link.href}`} link={link} />
      ))}
    </nav>
  ) : null;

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
              {actions?.map((action) =>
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
              <Link className="header-action-link" href="/v1">
                V1
              </Link>
              {themeToggle}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
