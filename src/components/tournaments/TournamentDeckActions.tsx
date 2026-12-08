"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Check,
  Share2,
} from "lucide-react";

import type { MetaDeck } from "@/types/meta";

interface TournamentDeckActionsProps {
  deck: MetaDeck;

  className?: string;
}

/**
 * Acciones individuales de cada lista del reporte. Cada mazo de
 * un puesto Multi-Deck tiene su propio enlace de clonado y su
 * propio botón para compartir.
 */
export default function TournamentDeckActions({
  deck,
  className = "",
}: TournamentDeckActionsProps) {
  const [copied, setCopied] = useState(false);

  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    };
  }, []);

  async function handleShare() {
    const url = `${window.location.origin}/decks/${encodeURIComponent(
      deck.slug
    )}/${encodeURIComponent(deck.identifier)}`;

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({
          title: deck.name,
          url,
        });

        return;
      } catch {
        // El usuario puede cancelar el diálogo nativo.
      }
    }

    try {
      await navigator.clipboard.writeText(url);

      setCopied(true);

      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }

      timer.current = window.setTimeout(() => {
        setCopied(false);

        timer.current = null;
      }, 1800);
    } catch {
      window.prompt("Copy deck link", url);
    }
  }

  return (
    <div
      className={`
        flex
        flex-wrap
        items-stretch
        gap-2
        ${className}
      `}
    >
      <a
        href={`/decks/new?clone=${encodeURIComponent(
          deck.identifier
        )}`}
        className="
          inline-flex
          min-w-[150px]
          flex-1
          items-center
          justify-center
          rounded-lg
          bg-primary
          px-3
          py-2
          text-[10px]
          font-black
          uppercase
          tracking-[0.08em]
          text-white
          transition-colors
          hover:bg-primary-hover
        "
      >
        Build in Deck Builder
      </a>

      <button
        type="button"
        onClick={() => {
          void handleShare();
        }}
        className="
          inline-flex
          shrink-0
          items-center
          justify-center
          gap-1.5
          rounded-lg
          border
          border-slate-600/80
          bg-[#0B132B]
          px-3
          py-2
          text-[10px]
          font-black
          uppercase
          tracking-[0.08em]
          text-slate-200
          transition-colors
          hover:border-sky-400/70
          hover:text-white
        "
        aria-label={`Share ${deck.name}`}
      >
        {copied ? (
          <Check className="h-3 w-3 text-emerald-300" />
        ) : (
          <Share2 className="h-3 w-3" />
        )}

        {copied ? "Copied" : "Share"}
      </button>
    </div>
  );
}
