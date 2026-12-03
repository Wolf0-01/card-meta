import Image from "next/image";

import Link from "next/link";

import { ArrowUpRight } from "lucide-react";

import type {
  DuelFormat,
  TierListArchetype,
} from "@/lib/tier-list";

import { TIER_BAND_META } from "./tierBands";

interface ArchetypeTierCardProps {
  archetype: TierListArchetype;

  format: DuelFormat;
}

/**
 * Tarjeta compacta de arquetipo dentro de una franja de Tier.
 * Muestra el arte recortado de la carta insignia y enlaza
 * directamente al Deck Breakdown del arquetipo.
 */
export default function ArchetypeTierCard({
  archetype,
  format,
}: ArchetypeTierCardProps) {
  const meta = TIER_BAND_META[archetype.tier];

  return (
    <Link
      href={`/decks/breakdown/${encodeURIComponent(
        archetype.searchTerm
      )}${
        format === "rush" ? "?format=rush" : ""
      }`}
      aria-label={`View deck breakdown for ${archetype.name}`}
      className="
        group
        flex
        items-center
        gap-3
        rounded-xl
        border
        border-slate-700/60
        bg-[#0B132B]
        p-2.5
        ring-1
        ring-inset
        ring-white/5
        transition-all
        duration-200
        hover:border-blue-400/70
        hover:bg-[#101A36]
        hover:shadow-[0_0_22px_rgba(59,130,246,0.14)]
      "
    >
      <div
        className="
          relative
          h-14
          w-14
          shrink-0
          overflow-hidden
          rounded-xl
          border
          border-slate-600/70
          bg-slate-900
          shadow-md
          sm:h-16
          sm:w-16
        "
      >
        {archetype.image ? (
          <Image
            src={archetype.image}
            alt={
              archetype.signatureName ??
              archetype.name
            }
            fill
            sizes="80px"
            className="
              scale-[1.38]
              object-cover
              object-[50%_26%]
              transition-transform
              duration-200
              group-hover:scale-[1.45]
            "
          />
        ) : (
          <span
            aria-hidden
            className="
              flex
              h-full
              w-full
              items-center
              justify-center
              bg-[radial-gradient(circle_at_50%_20%,rgba(59,130,246,0.35),transparent_70%)]
              text-xs
              font-black
              uppercase
              tracking-widest
              text-slate-500
            "
          >
            {archetype.name.slice(0, 2)}
          </span>
        )}

        <span
          aria-hidden
          className={`
            pointer-events-none
            absolute
            inset-x-0
            top-0
            h-[3px]
            ${meta.bar}
          `}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3
            className="
              truncate
              text-base
              font-black
              leading-5
              tracking-tight
              text-white
              transition-colors
              group-hover:text-blue-100
              sm:text-lg
            "
          >
            {archetype.name}
          </h3>

          <span
            className={`
              shrink-0
              text-right
              text-base
              font-black
              leading-none
              tabular-nums
              ${meta.accent}
            `}
          >
            {archetype.powerScore}

            <span
              className="
                block
                text-[7px]
                font-black
                uppercase
                tracking-[0.12em]
                text-slate-500
              "
            >
              Power
            </span>
          </span>
        </div>

        <div className="mt-2">
          <div
            className="
              flex
              items-center
              justify-between
              text-[7px]
              font-black
              uppercase
              tracking-[0.14em]
              text-slate-500
            "
          >
            <span>Power Ranking</span>

            <span className="tabular-nums">
              {archetype.powerScore}/100
            </span>
          </div>

          <div
            role="presentation"
            className="
              mt-1
              h-1.5
              overflow-hidden
              rounded-full
              bg-slate-800
              ring-1
              ring-inset
              ring-white/5
            "
          >
            <span
              className={`
                block
                h-full
                rounded-full
                ${meta.bar}
              `}
              style={{
                width: `${archetype.powerScore}%`,
              }}
            />
          </div>
        </div>

        <div className="mt-1.5 flex justify-end">
          <span
            className="
              inline-flex
              items-center
              gap-0.5
              text-[8px]
              font-bold
              uppercase
              tracking-wide
              text-blue-300
              opacity-0
              transition-opacity
              group-hover:opacity-100
            "
          >
            Deck breakdown

            <ArrowUpRight className="h-2.5 w-2.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
