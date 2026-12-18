"use client";

import { Star } from "lucide-react";
import { useId, useRef, useState } from "react";

import { rateSiteAction } from "@/app/site/rating-actions";
import { SubmitButton } from "@/components/submit-button";

type RatingDialogProps = {
  siteId: number;
  slug: string;
  initialScore?: number;
  initialComment?: string;
  signedIn: boolean;
  loginHref: string;
};

export function RatingDialog({
  siteId,
  slug,
  initialScore,
  initialComment,
  signedIn,
  loginHref,
}: RatingDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputId = useId();
  const [score, setScore] = useState(initialScore ?? 60);

  function open() {
    dialogRef.current?.showModal();
  }

  if (!signedIn) {
    return (
      <a className="header-action-link header-action-icon" href={loginHref} aria-label="登录后评分" title="登录后评分">
        <Star size={15} aria-hidden="true" />
      </a>
    );
  }

  return (
    <>
      <button
        className="header-action-link header-action-icon"
        type="button"
        onClick={open}
        aria-label="评分"
        title="评分"
      >
        <Star size={15} aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        className="rating-dialog"
        aria-labelledby={`${inputId}-title`}
        onClick={(event) => {
          // Backdrop click: the dialog element itself is the target only there.
          if (event.target === dialogRef.current) {
            dialogRef.current?.close();
          }
        }}
      >
        <div className="rating-dialog-panel">
          <div className="rating-dialog-head">
            <h2 id={`${inputId}-title`}>评分</h2>
            <button
              className="header-action-link header-action-icon"
              type="button"
              aria-label="关闭"
              onClick={() => dialogRef.current?.close()}
            >
              ×
            </button>
          </div>
          <form action={rateSiteAction} className="rating-form">
            <input type="hidden" name="siteId" value={siteId} />
            <input type="hidden" name="slug" value={slug} />
            <div className="rating-score-row">
              <label className="rating-score-label" htmlFor={inputId}>
                分数
              </label>
              <input
                id={inputId}
                className="rating-range"
                name="score"
                type="range"
                min={0}
                max={100}
                step={1}
                value={score}
                onChange={(event) => setScore(Number(event.target.value))}
              />
              <output className="rating-score-value" htmlFor={inputId}>
                {score}
              </output>
            </div>
            <textarea
              className="input rating-comment"
              name="comment"
              maxLength={500}
              required
              placeholder="必填：说明你的评分理由"
              defaultValue={initialComment}
            />
            <div className="rating-dialog-actions">
              <button
                className="button-secondary"
                type="button"
                onClick={() => dialogRef.current?.close()}
              >
                取消
              </button>
              <SubmitButton className="button-primary" loadingText="提交中...">
                {initialScore === undefined ? "提交评分" : "更新评分"}
              </SubmitButton>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}
