"use client";

import Image from "next/image";

import { useState } from "react";

interface CharacterPortraitProps {
  src: string | null;

  name: string;

  className?: string;

  sizes?: string;

  priority?: boolean;

  /** Ajuste de la imagen dentro del contenedor. */
  fit?: "cover" | "contain";

  /**
   * Sirve la imagen original sin pasar por el optimizador
   * de Next.js, ideal para retratos con transparencia.
   */
  unoptimized?: boolean;
}

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "?"
  );
}

/**
 * Retrato cuadrado con fallback de iniciales. El contenedor
 * debe ser `relative` y tener un tamaño definido.
 */
export default function CharacterPortrait({
  src,
  name,
  className = "",
  sizes = "(max-width: 640px) 45vw, 220px",
  priority = false,
  fit = "cover",
  unoptimized = false,
}: CharacterPortraitProps) {
  const [failedSrc, setFailedSrc] =
    useState<string | null>(null);

  const failed =
    Boolean(src) && failedSrc === src;

  if (!src || failed) {
    return (
      <div
        aria-hidden
        className={`
          absolute
          inset-0
          flex
          items-center
          justify-center
          bg-gradient-to-br
          from-sky-600
          via-blue-800
          to-slate-950
          text-2xl
          font-black
          uppercase
          tracking-[0.12em]
          text-sky-100
          ${className}
        `}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={name}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={unoptimized}
      draggable={false}
      onError={() => setFailedSrc(src)}
      className={`
        ${
          fit === "contain"
            ? "object-contain"
            : "object-cover object-top"
        }
        ${className}
      `}
    />
  );
}
