import Link from "next/link";
import { ChevronUp, SquarePen } from "lucide-react";

import {
  approveSubmissionAction,
  rejectSubmissionAction,
} from "@/app/admin/submissions/actions";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { Pagination } from "@/components/pagination";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateTimeFormatter } from "@/lib/utils";

const PAGE_SIZE = 20;
const statusLabels = { PENDING: "待审", APPROVED: "已通过", REJECTED: "已驳回" } as const;
type ReviewStatus = keyof typeof statusLabels;

function buildHref(page: number, status: string, keyword = "") {
  const searchParams = new URLSearchParams();

  if (page > 1) {
    searchParams.set("page", String(page));
  }

  if (status && status !== "PENDING") {
    searchParams.set("status", status);
  }

  if (keyword) {
    searchParams.set("q", keyword);
  }

  const query = searchParams.toString();
  return query ? `/admin/submissions?${query}` : "/admin/submissions";
}

export default async function AdminSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string; q?: string; success?: string; error?: string }>;
}) {
  await requireAdmin();

  const params = await searchParams;
  const page = Math.max(1, Number(params.page || "1") || 1);
  const statusParam: ReviewStatus = ["PENDING", "APPROVED", "REJECTED"].includes(params.status ?? "")
    ? (params.status as ReviewStatus)
    : "PENDING";
  const keyword = params.q?.trim() || "";
  const where = {
    submissionStatus: statusParam,
    ...(keyword
      ? { OR: [{ title: { contains: keyword } }, { url: { contains: keyword } }] }
      : {}),
  };

  const [total, submissions, categories] = await Promise.all([
    prisma.bookmark.count({ where }),
    prisma.bookmark.findMany({
      where,
      orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
      include: {
        owner: { select: { username: true, email: true } },
        site: { select: { slug: true } },
        category: { select: { name: true } },
      },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <AdminPageHeader
        eyebrow="内容审核"
        title="提交队列"
        description="审核用户提交到全站展示的个人书签。通过后自动创建或关联公开站点，驳回必须填写原因。"
        actions={
          <div className="list-actions">
            {(["PENDING", "APPROVED", "REJECTED"] as const).map((status) => (
              <Link
                key={status}
                className={status === statusParam ? "button-primary" : "button-secondary"}
                href={buildHref(1, status, keyword)}
              >
                {statusLabels[status]}
              </Link>
            ))}
          </div>
        }
      />

      <AdminFeedback success={params.success} error={params.error} />

      <section className="admin-record-shell">
        <div className="admin-data-table-toolbar">
          <h3>Submission Queue</h3>
          <form action="/admin/submissions" className="admin-data-table-search">
            <input type="hidden" name="status" value={statusParam} />
            <input
              className="input admin-data-table-search-input"
              type="search"
              name="q"
              defaultValue={keyword}
              placeholder="筛选标题或链接..."
            />
            <button className="button-primary" type="submit">
              筛选
            </button>
            {keyword ? (
              <Link className="button-secondary" href={buildHref(1, statusParam)}>
                清除
              </Link>
            ) : null}
          </form>
        </div>

        <div className="admin-data-table-columns is-bookmark-table">
          <span>审核</span>
          <span>提交内容</span>
          <span>提交用户</span>
          <span>分类</span>
          <span>提交时间</span>
          <span>操作</span>
        </div>

        <div className="admin-record-list">
          {submissions.length ? (
            submissions.map((submission) => (
              <details key={submission.id} name="submission-record" className="admin-record">
                <summary className="admin-record-summary is-bookmark-row">
                  <span
                    className={`admin-status-pill ${
                      submission.submissionStatus === "APPROVED"
                        ? "is-on"
                        : submission.submissionStatus === "REJECTED"
                          ? "is-off"
                          : ""
                    }`}
                  >
                    {statusLabels[submission.submissionStatus as ReviewStatus]}
                  </span>
                  <span className="admin-record-main">
                    <strong>{submission.title}</strong>
                    <span>{submission.url}</span>
                  </span>
                  <span className="admin-table-cell" data-label="用户">
                    @{submission.owner.username}
                  </span>
                  <span className="admin-table-cell" data-label="分类">
                    {submission.category?.name ?? "未分类"}
                  </span>
                  <span className="admin-table-cell" data-label="提交">
                    {dateTimeFormatter.format(submission.submittedAt ?? submission.createdAt)}
                  </span>
                  <span className="admin-record-toggle" aria-hidden="true">
                    <SquarePen className="admin-record-toggle-icon is-edit" />
                    <ChevronUp className="admin-record-toggle-icon is-collapse" />
                  </span>
                </summary>

                <div className="admin-record-editor">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--color-muted)]">
                    <span>提交用户：@{submission.owner.username}</span>
                    <span>个人分类：{submission.category?.name ?? "未分类"}</span>
                  </div>
                  {submission.note ? <p className="mt-2 text-sm">提交备注：{submission.note}</p> : null}
                  {submission.site ? (
                    <p className="mt-2 text-sm text-[var(--color-muted)]">
                      已存在站点：/site/{submission.site.slug}
                    </p>
                  ) : null}
                  {submission.reviewNote ? (
                    <p className="mt-2 text-sm text-[var(--color-muted)]">
                      审核备注：{submission.reviewNote}
                    </p>
                  ) : null}

                  {submission.submissionStatus === "PENDING" ? (
                    <div className="mt-3 grid gap-3 lg:grid-cols-2">
                      <form action={approveSubmissionAction} className="admin-edit-grid">
                        <input type="hidden" name="id" value={submission.id} />
                        <input type="hidden" name="page" value={page} />
                        <input type="hidden" name="status" value={statusParam} />
                        <input type="hidden" name="q" value={keyword} />
                        <label className="admin-field">
                          <span>收录分类</span>
                          <select className="input" name="catId" defaultValue={categories[0]?.id ?? ""} required>
                            {categories.map((category) => (
                              <option key={category.id} value={category.id}>
                                {category.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="admin-record-actions">
                          <div className="list-actions">
                            <SubmitButton className="button-primary" loadingText="处理中...">
                              通过
                            </SubmitButton>
                          </div>
                        </div>
                      </form>

                      <form action={rejectSubmissionAction} className="admin-edit-grid">
                        <input type="hidden" name="id" value={submission.id} />
                        <input type="hidden" name="page" value={page} />
                        <input type="hidden" name="status" value={statusParam} />
                        <input type="hidden" name="q" value={keyword} />
                        <label className="admin-field">
                          <span>驳回原因（必填）</span>
                          <input className="input" name="reason" required maxLength={500} />
                        </label>
                        <div className="admin-record-actions">
                          <div className="list-actions">
                            <SubmitButton className="button-danger" loadingText="处理中...">
                              驳回
                            </SubmitButton>
                          </div>
                        </div>
                      </form>
                    </div>
                  ) : null}
                </div>
              </details>
            ))
          ) : (
            <div className="empty-state">当前筛选下没有提交。</div>
          )}
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          hrefFor={(target) => buildHref(target, statusParam, keyword)}
        />
      </section>
    </>
  );
}
