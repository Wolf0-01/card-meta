import Link from "next/link";

import { Layers } from "lucide-react";

import type { TournamentDeckBreakdownEntry } from "@/lib/tournaments";

interface TournamentDeckBreakdownProps {
  entries: TournamentDeckBreakdownEntry[];
}

/**
 * Desglose de arquetipos del reporte. Cuenta cada mazo
 * registrado, no cada participante, para que los torneos
 * Multi-Deck / Conquest sumen todas sus listas.
 */
export default function TournamentDeckBreakdown({
  entries,
}: TournamentDeckBreakdownProps) {
  if (entries.length === 0) {
    return null;
  }

  const total = entries.reduce(
    (sum, entry) => sum + entry.count,
    0
  );

  return (
    <section
      aria-label="Deck Breakdown"
      className="
        overflow-hidden
        rounded-xl
        border
        border-slate-700/60
        bg-[#0B132B]
        ring-1
        ring-inset
        ring-white/5
      "
    >
      <div
        className="
          flex
          flex-wrap
          items-center
          gap-2
          border-b
          border-slate-800
          px-3
          py-2.5
        "
      >
        <Layers className="h-4 w-4 text-sky-300" />

        <h2
          className="
            text-[10px]
            font-black
            uppercase
            tracking-[0.2em]
            text-slate-200
          "
        >
          Deck Breakdown
        </h2>

        <span
          className="
            ml-auto
            text-[9px]
            font-black
            tabular-nums
            text-slate-500
          "
        >
          {total} {total === 1 ? "deck" : "decks"}
        </span>
      </div>

      <div className="space-y-2.5 p-3">
        {entries.map((entry) => (
          <Link
            key={entry.archetype}
            href={`/decks?q=${encodeURIComponent(
              entry.archetype
            )}`}
            className="
              group
              block
              space-y-1
              rounded-lg
              border
              border-slate-800
              bg-[#070D1F]/50
              px-2.5
              py-2
              transition-colors
              hover:border-sky-500/40
              hover:bg-[#0B132B]
            "
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="
                  truncate
                  text-[11px]
                  font-bold
                  text-slate-200
                  transition-colors
                  group-hover:text-white
                "
              >
                {entry.archetype}
              </span>

              <span
                className="
                  shrink-0
                  text-[9px]
                  font-black
                  tabular-nums
                  text-slate-400
                "
              >
                {entry.count}{" "}
                {entry.count === 1 ? "deck" : "decks"} ·{" "}
                {entry.share}%
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-400"
                style={{
                  width: `${Math.max(entry.share, 2)}%`,
                }}
              />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
