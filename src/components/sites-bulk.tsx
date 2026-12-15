"use client";

import { createContext, useContext, useMemo, useState } from "react";

import { bulkUpdateSitesAction } from "@/app/admin/sites/actions";
import type { SiteFilters } from "@/app/admin/sites/schema";
import { Checkbox } from "@/components/checkbox";
import { SubmitButton } from "@/components/submit-button";

type SiteSelection = {
  selected: Set<number>;
  toggle: (id: number) => void;
  setMany: (ids: number[], checked: boolean) => void;
  clear: () => void;
};

const SiteSelectionContext = createContext<SiteSelection | null>(null);

function useSiteSelection() {
  const context = useContext(SiteSelectionContext);

  if (!context) {
    throw new Error("SiteSelectionProvider is missing.");
  }

  return context;
}

export function SiteSelectionProvider({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set());

  const value = useMemo<SiteSelection>(
    () => ({
      selected,
      toggle: (id) =>
        setSelected((previous) => {
          const next = new Set(previous);

          if (next.has(id)) {
            next.delete(id);
          } else {
            next.add(id);
          }

          return next;
        }),
      setMany: (ids, checked) =>
        setSelected((previous) => {
          const next = new Set(previous);

          for (const id of ids) {
            if (checked) {
              next.add(id);
            } else {
              next.delete(id);
            }
          }

          return next;
        }),
      clear: () => setSelected(new Set()),
    }),
    [selected],
  );

  return <SiteSelectionContext.Provider value={value}>{children}</SiteSelectionContext.Provider>;
}

export function SiteSelectAll({ ids }: { ids: number[] }) {
  const { selected, setMany } = useSiteSelection();
  const allChecked = ids.length > 0 && ids.every((id) => selected.has(id));

  return (
    <Checkbox
      ariaLabel="全选当前页"
      checked={allChecked}
      onChange={() => setMany(ids, !allChecked)}
    />
  );
}

export function SiteSelectCheckbox({ siteId, label }: { siteId: number; label: string }) {
  const { selected, toggle } = useSiteSelection();

  return (
    <span
      className="admin-select-cell"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <Checkbox
        ariaLabel={`选择 ${label}`}
        checked={selected.has(siteId)}
        onChange={() => toggle(siteId)}
      />
    </span>
  );
}

export function SitesBulkBar({ page, filters }: { page: number; filters: SiteFilters }) {
  const { selected, clear } = useSiteSelection();

  if (!selected.size) {
    return null;
  }

  const submitBulkAction = async (formData: FormData) => {
    try {
      await bulkUpdateSitesAction(formData);
    } finally {
      clear();
    }
  };

  return (
    <form action={submitBulkAction} className="admin-bulk-bar">
      <input type="hidden" name="siteIds" value={Array.from(selected).join(",")} />
      <input type="hidden" name="page" value={page} />
      <input type="hidden" name="q" value={filters.keyword} />
      <input type="hidden" name="filterCatId" value={filters.categoryId} />
      <input type="hidden" name="featured" value={filters.featured} />
      <input type="hidden" name="published" value={filters.published} />
      <span className="admin-bulk-count">已选 {selected.size} 个</span>
      <div className="admin-bulk-actions">
        <SubmitButton className="button-secondary" name="action" value="feature-on" loadingText="处理中...">
          推广
        </SubmitButton>
        <SubmitButton className="button-secondary" name="action" value="feature-off" loadingText="处理中...">
          取消推广
        </SubmitButton>
        <SubmitButton className="button-primary" name="action" value="publish-on" loadingText="处理中...">
          发布
        </SubmitButton>
        <SubmitButton className="button-secondary" name="action" value="publish-off" loadingText="处理中...">
          隐藏
        </SubmitButton>
      </div>
      <button className="button-secondary admin-bulk-clear" type="button" onClick={clear}>
        清除选择
      </button>
    </form>
  );
}
