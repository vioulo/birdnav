import { DataTableLoading } from "@/components/data-table-loading";
import { AdminPageHeaderSkeleton } from "@/components/admin-page-header-skeleton";

export default function CatsLoading() {
  return (
    <>
      <AdminPageHeaderSkeleton
        eyebrow="分类管理"
        title="分类列表"
        description="维护前台筛选入口与链接色块，让分类结构保持清晰可控。"
        metaCount={3}
      />
      <div className="admin-loading-shell">
        <div className="admin-record-shell">
          <DataTableLoading rows={6} variant="cats" />
        </div>
      </div>
    </>
  );
}
