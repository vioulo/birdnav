"use client";

import { Check } from "lucide-react";

type CheckboxProps = {
  name?: string;
  value?: string;
  defaultChecked?: boolean;
  checked?: boolean;
  disabled?: boolean;
  label?: React.ReactNode;
  className?: string;
  ariaLabel?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
};

export function Checkbox({
  name,
  value,
  defaultChecked,
  checked,
  disabled,
  label,
  className,
  ariaLabel,
  onChange,
}: CheckboxProps) {
  return (
    <label className={`ui-check ${className ?? ""}`.trim()}>
      <input
        className="ui-check-input"
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={onChange}
      />
      <span className="ui-check-box" aria-hidden="true">
        <Check className="ui-check-icon" />
      </span>
      {label ? <span className="ui-check-label">{label}</span> : null}
    </label>
  );
}
