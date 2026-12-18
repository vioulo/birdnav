"use client";

import { useEffect } from "react";

type AdminFeedbackProps = {
  success?: string;
  error?: string;
};

export function AdminFeedback({ success, error }: AdminFeedbackProps) {
  const message = success || error;

  useEffect(() => {
    if (!message) {
      return;
    }

    const url = new URL(window.location.href);

    for (const key of ["success", "error"]) {
      url.searchParams.delete(key);
    }

    const remaining = url.searchParams.size ? `?${url.searchParams.toString()}` : "";
    window.history.replaceState(null, "", `${url.pathname}${remaining}${url.hash}`);
  }, [message]);

  if (!success && !error) {
    return null;
  }

  return (
    <div className="admin-feedback-stack">
      {success ? (
        <p className="admin-feedback is-success">{success}</p>
      ) : null}
      {error ? (
        <p className="admin-feedback is-error">{error}</p>
      ) : null}
    </div>
  );
}
