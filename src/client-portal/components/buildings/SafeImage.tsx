"use client";

import React, { useState } from "react";
import { FiImage } from "react-icons/fi";

export interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
}

/** Image with a blue placeholder if it is missing or fails to load */
export default function SafeImage({ src, alt, className = "" }: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#d6eefa] to-[#b3ddf5] ${className}`}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          // Catches images that failed before React was ready
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0) setFailedSrc(src);
          }}
          src={src}
          alt={alt}
          onError={() => setFailedSrc(src)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={`${alt} (not available)`}
          className="absolute inset-0 grid place-items-center text-[#017dbb]"
        >
          <FiImage className="size-6" aria-hidden />
        </div>
      )}
    </div>
  );
}
