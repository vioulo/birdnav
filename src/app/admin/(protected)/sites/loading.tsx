import { DataTableLoading } from "@/components/data-table-loading";
import { AdminPageHeaderSkeleton } from "@/components/admin-page-header-skeleton";

export default function SitesLoading() {
  return (
    <>
      <AdminPageHeaderSkeleton
        eyebrow="站点管理"
        title="站点列表"
        description="维护导航站点、分类与展示状态，展开行即可就地编辑。"
        metaCount={3}
      />
      <div className="admin-loading-shell">
        <div className="admin-record-shell">
          <DataTableLoading rows={6} variant="sites" />
        </div>
      </div>
    </>
  );
}
