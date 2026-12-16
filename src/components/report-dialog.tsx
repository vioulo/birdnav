"use client";

import { useState, useTransition } from "react";

import { reportTargetAction } from "@/app/report/actions";

type ReportDialogProps = {
  targetType: "site" | "profile";
  targetId: number;
  targetLabel: string;
};

export function ReportDialog({ targetType, targetId, targetLabel }: ReportDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    startTransition(async () => {
      const result = await reportTargetAction({ targetType, targetId, targetLabel, reason });

      if (!result.ok) {
        setMessage(result.message);
        return;
      }

      setMessage("举报已提交，感谢反馈。");
      setReason("");
    });
  }

  return (
    <div className="report-dialog">
      <button className="button-secondary" type="button" onClick={() => setOpen((value) => !value)}>
        举报
      </button>
      {open ? (
        <div className="mt-2 space-y-2">
          <textarea
            className="input min-h-20 resize-y"
            maxLength={500}
            placeholder="请说明举报原因"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="flex items-center gap-2">
            <button className="button-primary" type="button" disabled={pending} onClick={submit}>
              {pending ? "提交中..." : "提交举报"}
            </button>
            <button className="button-secondary" type="button" onClick={() => setOpen(false)}>
              取消
            </button>
            {message ? <span className="text-sm text-[var(--color-muted)]">{message}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
