import { AdminPageHeaderSkeleton } from "@/components/admin-page-header-skeleton";

export default function OptionsLoading() {
  return (
    <>
      <AdminPageHeaderSkeleton
        eyebrow="Options"
        title="基础配置"
        description="控制前台展示、搜索分享、顶部导航与 footer 文案。"
        metaCount={7}
      />
      <div className="admin-loading-shell">
        <div className="admin-settings-shell" aria-busy="true" aria-label="加载中">
          <div className="admin-settings-board">
            <div className="admin-settings-board-head">
              <div className="admin-settings-tabs" aria-hidden="true">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="admin-settings-tab"
                    aria-selected={i === 0 ? "true" : "false"}
                  >
                    <span className="admin-skeleton" style={{ width: 16, height: 10 }} />
                    <span className="admin-skeleton" style={{ width: 64, height: 12 }} />
                  </div>
                ))}
              </div>
              <span className="admin-settings-hint admin-settings-board-hint">
                <span className="admin-skeleton" style={{ width: 96, height: 10 }} />
              </span>
            </div>
            <section className="admin-settings-panel">
              <div className="admin-settings-grid">
                {Array.from({ length: 5 }).map((_, j) => (
                  <label key={j} className="admin-field">
                    <span className="admin-skeleton admin-skeleton-field-label" />
                    <span className="admin-skeleton admin-skeleton-field-input" />
                  </label>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}