import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/submit-button";

type PaginationProps = {
  page: number;
  totalPages: number;
  total: number;
  hrefFor: (page: number) => string;
};

const MAX_PAGE_BUTTONS = 7;

function getPageItems(page: number, totalPages: number): (number | "gap")[] {
  if (totalPages <= MAX_PAGE_BUTTONS) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items: (number | "gap")[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);

  if (start > 2) {
    items.push("gap");
  }

  for (let value = start; value <= end; value += 1) {
    items.push(value);
  }

  if (end < totalPages - 1) {
    items.push("gap");
  }

  items.push(totalPages);
  return items;
}

export function Pagination({ page, totalPages, total, hrefFor }: PaginationProps) {
  const current = Math.min(Math.max(1, page), totalPages);
  const items = getPageItems(current, totalPages);
  const [basePath, currentQuery = ""] = hrefFor(current).split("?");
  const jumpFields = [...new URLSearchParams(currentQuery)].filter(([key]) => key !== "page");

  return (
    <div className="pager">
      <p className="pager-meta">
        共 <strong>{total}</strong> 条<span className="pager-sep">·</span>
        <strong>{totalPages}</strong> 页
      </p>
      <nav className="pager-links" aria-label="分页">
        <Link
          className={`pager-arrow ${current <= 1 ? "is-disabled" : ""}`}
          href={hrefFor(Math.max(1, current - 1))}
          aria-label="上一页"
          aria-disabled={current <= 1}
          tabIndex={current <= 1 ? -1 : undefined}
        >
          <ChevronLeft aria-hidden="true" />
        </Link>
        {items.map((item, index) =>
          item === "gap" ? (
            <span key={`gap-${index}`} className="pager-ellipsis" aria-hidden="true">
              …
            </span>
          ) : (
            <Link
              key={item}
              className={`pager-page ${item === current ? "is-current" : ""}`}
              href={hrefFor(item)}
              aria-current={item === current ? "page" : undefined}
            >
              {item}
            </Link>
          ),
        )}
        <Link
          className={`pager-arrow ${current >= totalPages ? "is-disabled" : ""}`}
          href={hrefFor(Math.min(totalPages, current + 1))}
          aria-label="下一页"
          aria-disabled={current >= totalPages}
          tabIndex={current >= totalPages ? -1 : undefined}
        >
          <ChevronRight aria-hidden="true" />
        </Link>
      </nav>
      {totalPages > 1 ? (
        <form className="pager-jump" action={basePath} method="get">
          {jumpFields.map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
          <span>跳至</span>
          <input
            className="input pager-jump-input"
            name="page"
            type="number"
            min={1}
            max={totalPages}
            defaultValue={current}
            aria-label="跳转页码"
            required
          />
          <span>页</span>
          <SubmitButton className="button-secondary" loadingText="跳转中...">
            跳转
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
