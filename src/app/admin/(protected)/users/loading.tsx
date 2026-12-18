import { AdminPageHeaderSkeleton } from "@/components/admin-page-header-skeleton";
import { DataTableLoading } from "@/components/data-table-loading";

export default function UsersLoading() {
  return (
    <>
      <AdminPageHeaderSkeleton
        eyebrow="用户管理"
        title="账号列表"
        description="管理前台与后台账号的角色、状态和密码。所有写操作都会记入操作日志。"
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
