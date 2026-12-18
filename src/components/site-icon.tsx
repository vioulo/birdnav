"use client";

import { useState } from "react";

type SiteIconProps = {
  src?: string | null;
  label: string;
  imgClassName?: string;
  fallbackClassName?: string;
  alt?: string;
};

export function SiteIcon({
  src,
  label,
  imgClassName,
  fallbackClassName,
  alt,
}: SiteIconProps) {
  const [hasError, setHasError] = useState(false);
  const [initial] = Array.from(label.trim());
  const fallbackText = initial ? initial.toUpperCase() : "?";

  if (!src || hasError) {
    return <span className={fallbackClassName}>{fallbackText}</span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={imgClassName}
      src={src}
      alt={alt ?? label}
      loading="lazy"
      decoding="async"
      draggable="false"
      onError={() => setHasError(true)}
    />
  );
}
