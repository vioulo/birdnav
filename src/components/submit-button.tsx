"use client";

import { useFormStatus } from "react-dom";

type SubmitButtonProps = {
  className?: string;
  children: React.ReactNode;
  loadingText?: string;
  name?: string;
  value?: string;
  form?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
};

export function SubmitButton({
  className,
  children,
  loadingText = "保存中...",
  name,
  value,
  form,
  formAction,
}: SubmitButtonProps) {
  const { pending, data } = useFormStatus();
  // useFormStatus is form-wide: only the button that submitted shows the spinner.
  const isSubmitting = pending && (!name || data?.get(name) === value);

  return (
    <button
      className={className}
      type="submit"
      name={name}
      value={value}
      form={form}
      formAction={formAction}
      disabled={pending}
      aria-busy={isSubmitting}
    >
      {isSubmitting ? (
        <span className="inline-flex items-center gap-2">
          <svg
            className="animate-spin h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          {loadingText}
        </span>
      ) : (
        children
      )}
    </button>
  );
}
