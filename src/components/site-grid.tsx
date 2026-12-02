import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { SiteIcon } from "@/components/site-icon";

type SiteGridProps = {
  items: Array<{
    id: number;
    name: string;
    detailHref: string;
    externalHref: string;
    iconUrl?: string | null;
    categoryName: string;
    description?: string | null;
  }>;
};

export function SiteGrid({ items }: SiteGridProps) {
  return (
    <section className="links-grid">
      {items.length ? (
        items.map((item) => (
          <div key={item.id} className="link-pill-shell">
            <Link
              href={item.detailHref}
              className="link-pill"
              title={`${item.categoryName}${item.description ? ` · ${item.description}` : ""}`}
            >
              <span className="link-pill-icon" aria-hidden="true">
                <SiteIcon
                  src={item.iconUrl}
                  label={item.name}
                  imgClassName="link-pill-icon-image"
                  fallbackClassName="link-pill-icon-fallback"
                />
              </span>
              <span className="link-pill-name">{item.name}</span>
            </Link>
            <a
              className="link-pill-direct"
              href={item.externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={`直达 ${item.name}`}
              title={`直达 ${item.name}`}
            >
              <ArrowUpRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>
        ))
      ) : (
        <div className="empty-state">
          没有匹配到可展示的站点。
        </div>
      )}
    </section>
  );
}
