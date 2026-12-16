import Link from "next/link";
import { ChevronUp, SquarePen } from "lucide-react";

import { resolveReportAction } from "@/app/admin/reports/actions";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { Pagination } from "@/components/pagination";
import { SubmitButton } from "@/components/submit-button";
import { prisma } from "@/lib/prisma";
import { dateTimeFormatter } from "@/lib/utils";

const PAGE_SIZE = 20;
const statusLabels = { OPEN: "待处理", RESOLVED: "已处理", DISMISSED: "已驳回" } as const;

function buildHref(page: number, status: string) {
  const searchParams = new URLSearchParams();

  if (page > 1) searchParams.set("page", String(page));
  if (status && status !== "OPEN") searchParams.set("status", status);

  const query = searchParams.toString();
  return query ? `/admin/reports?${query}` : "/admin/reports";
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string; success?: string; error?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page || "1") || 1);
  const statusParam = ["OPEN", "RESOLVED", "DISMISSED"].includes(params.status ?? "")
    ? (params.status as "OPEN" | "RESOLVED" | "DISMISSED")
    : "OPEN";
  const where = { status: statusParam };

  const [total, reports] = await Promise.all([
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      include: { reporter: { select: { username: true } } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <AdminPageHeader
        eyebrow="内容治理"
        title="举报处理"
        description="处理用户对站点或个人页的举报。处理结论会记入操作日志。"
      />

      <AdminFeedback success={params.success} error={params.error} />

      <section className="admin-record-shell">
        <div className="admin-data-table-toolbar">
          <h3>Report Queue</h3>
          <div className="flex flex-wrap gap-2">
            {(["OPEN", "RESOLVED", "DISMISSED"] as const).map((status) => (
              <Link
                key={status}
                className={status === statusParam ? "button-primary" : "button-secondary"}
                href={buildHref(1, status)}
              >
                {statusLabels[status]}
              </Link>
            ))}
          </div>
        </div>
        <div className="admin-record-list">
          {reports.length ? (
            reports.map((report) => (
              <details key={report.id} name="report-record" className="admin-record">
                <summary className="admin-record-summary is-cat-row">
                  <span className={`admin-status-pill ${report.status === "OPEN" ? "is-on" : ""}`}>
                    {statusLabels[report.status]}
                  </span>
                  <span className="admin-record-main">
                    <strong>
                      {report.targetType === "profile" ? "个人页" : "站点"}：{report.targetLabel}
                    </strong>
                    <span>{report.reason}</span>
                  </span>
                  <span className="admin-table-cell">
                    {report.reporter ? `@${report.reporter.username}` : "匿名"}
                  </span>
                  <span className="admin-table-cell" data-label="时间">
                    {dateTimeFormatter.format(report.createdAt)}
                  </span>
                  <span className="admin-record-toggle" aria-hidden="true">
                    <SquarePen className="admin-record-toggle-icon is-edit" />
                    <ChevronUp className="admin-record-toggle-icon is-collapse" />
                  </span>
                </summary>

                <div className="admin-record-editor is-cat-editor">
                  <p className="text-sm text-[var(--color-muted)]">
                    目标：{report.targetType} #{report.targetId}
                    {report.resolution ? ` · 结论：${report.resolution}` : ""}
                  </p>
                  {report.status === "OPEN" ? (
                    <>
                      <form action={resolveReportAction} className="admin-edit-grid is-cat-editor">
                        <input type="hidden" name="id" value={report.id} />
                        <input type="hidden" name="resolution" value="RESOLVED" />
                        <label className="admin-field">
                          <span>处理说明</span>
                          <input className="input" name="note" maxLength={500} placeholder="例如：已下架该站点" />
                        </label>
                        <div className="admin-record-actions">
                          <div className="list-actions">
                            <SubmitButton className="button-primary" loadingText="处理中...">
                              标记已处理
                            </SubmitButton>
                          </div>
                        </div>
                      </form>
                      <form action={resolveReportAction} className="admin-edit-grid is-cat-editor">
                        <input type="hidden" name="id" value={report.id} />
                        <input type="hidden" name="resolution" value="DISMISSED" />
                        <label className="admin-field">
                          <span>驳回说明</span>
                          <input className="input" name="note" maxLength={500} placeholder="例如：举报不成立" />
                        </label>
                        <div className="admin-record-actions">
                          <div className="list-actions">
                            <SubmitButton className="button-secondary" loadingText="处理中...">
                              驳回举报
                            </SubmitButton>
                          </div>
                        </div>
                      </form>
                    </>
                  ) : null}
                </div>
              </details>
            ))
          ) : (
            <div className="empty-state">没有举报。</div>
          )}
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          hrefFor={(target) => buildHref(target, statusParam)}
        />
      </section>
    </>
  );
}
