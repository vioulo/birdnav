"use client";

import { ArrowLeft, Check, Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type SiteDetailActionsProps = {
  href: string;
  children?: React.ReactNode;
};

export function SiteDetailActions({ href, children }: SiteDetailActionsProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="detail-title-actions">
      <Link
        className="header-action-link header-action-icon"
        href="/"
        aria-label="返回首页"
        title="返回首页"
      >
        <ArrowLeft size={15} aria-hidden="true" />
      </Link>
      <button
        className="header-action-link header-action-icon"
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "已复制链接" : "复制链接"}
        title={copied ? "已复制链接" : "复制链接"}
      >
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      </button>
      {children}
      <a
        className="header-action-link header-action-icon"
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label="访问站点"
        title="访问站点"
      >
        <ExternalLink size={15} aria-hidden="true" />
      </a>
    </div>
  );
}
