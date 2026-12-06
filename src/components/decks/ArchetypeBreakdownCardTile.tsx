"use client";

import Image from "next/image";

import Link from "next/link";

import {
  useEffect,
  useState,
} from "react";

import CardHoverTooltip, {
  type TooltipAnchor,
} from "@/components/cards/CardHoverTooltip";

import BanlistBadge from "@/components/cards/BanlistBadge";

import RarityBadge from "@/components/cards/RarityBadge";

import {
  normalizeRarity,
  RARITY_STYLES,
} from "@/components/cards/cardRarity";

import type { ArchetypeBreakdownCard } from "@/lib/decks";

interface ArchetypeBreakdownCardTileProps {
  entry: ArchetypeBreakdownCard;
}

const COPY_SEGMENTS = [
  {
    key: "rate1x",
    label: "1x",
    className: "bg-sky-500",
  },
  {
    key: "rate2x",
    label: "2x",
    className: "bg-cyan-400",
  },
  {
    key: "rate3x",
    label: "3x",
    className: "bg-emerald-400",
  },
] as const;

/**
 * Miniatura de carta del DECK BREAKDOWN.
 *
 * Reproduce el estilo de Duel Links Meta: enlace a la ficha
 * de la carta, pestaña de rareza, insignia de banlist,
 * tooltip al pasar el mouse, porcentaje principal, copia
 * recomendada y una barra segmentada con el desglose real de
 * 1x / 2x / 3x.
 */
export default function ArchetypeBreakdownCardTile({
  entry,
}: ArchetypeBreakdownCardTileProps) {
  const {
    card,
    zone,
    inclusionRate,
    recommendedCopies,
    copyBreakdown,
  } = entry;

  const [anchor, setAnchor] =
    useState<TooltipAnchor | null>(null);

  const [element, setElement] =
    useState<HTMLElement | null>(null);

  const rarity = normalizeRarity(card.rarity);

  const rarityStyle = RARITY_STYLES[rarity];

  const activeCopies = COPY_SEGMENTS.filter(
    (segment) => copyBreakdown[segment.key] > 0
  ).reverse();

  const copySummary =
    activeCopies.length > 0
      ? activeCopies
          .map(
            (segment) =>
              `${segment.label} ${copyBreakdown[segment.key]}%`
          )
          .join(" · ")
      : "No copies recorded";

  function showTooltip() {
    const rect =
      element?.getBoundingClientRect();

    if (!rect) {
      return;
    }

    setAnchor({
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    });
  }

  function hideTooltip() {
    setAnchor(null);
  }

  useEffect(() => {
    if (!anchor) {
      return;
    }

    function handleViewportChange() {
      setAnchor(null);
    }

    window.addEventListener(
      "scroll",
      handleViewportChange,
      true
    );

    window.addEventListener(
      "resize",
      handleViewportChange
    );

    return () => {
      window.removeEventListener(
        "scroll",
        handleViewportChange,
        true
      );

      window.removeEventListener(
        "resize",
        handleViewportChange
      );
    };
  }, [anchor]);

  return (
    <>
      <Link
        ref={setElement}
        href={`/cards/${card.slug}`}
        title={`${card.name} · ${inclusionRate}% · ${recommendedCopies}x recommended`}
        aria-label={`${card.name}, included in ${inclusionRate}% of decks, ${recommendedCopies}x recommended`}
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
        className="
          group
          relative
          block
          min-w-0
          outline-none
        "
      >
        <span
          className="
            relative
            block
            aspect-[59/86]
            overflow-hidden
            rounded-lg
            border
            border-slate-700
            bg-slate-800
            transition-colors
            group-hover:border-blue-400/80
            group-focus-visible:border-blue-400/80
          "
        >
          {card.image ? (
            <Image
              src={card.image}
              alt={card.name}
              fill
              sizes="(max-width: 640px) 22vw, 96px"
              className="
                object-cover
                transition-transform
                duration-200
                group-hover:scale-[1.04]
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
                text-[9px]
                font-black
                text-slate-500
              "
            >
              {rarity}
            </span>
          )}

          <span
            aria-hidden
            className={`absolute inset-x-0 top-0 h-[2px] ${rarityStyle.strip}`}
          />

          {card.banlistStatus && (
            <span className="absolute left-0.5 top-1 z-10 flex">
              <BanlistBadge
                status={card.banlistStatus}
                size="sm"
              />
            </span>
          )}

          <RarityBadge
            rarity={rarity}
            size="xs"
            className="absolute right-0.5 top-1 z-10"
          />

          <span
            className="
              absolute
              inset-x-0
              bottom-0
              flex
              items-end
              justify-between
              gap-1
              bg-gradient-to-t
              from-slate-950
              via-slate-950/90
              to-transparent
              px-1.5
              pb-1.5
              pt-5
            "
          >
            <span className="text-[12px] font-black leading-none tabular-nums tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {inclusionRate}%
            </span>

            <span className="shrink-0 rounded bg-amber-400 px-1 py-0.5 text-[8px] font-black leading-none text-slate-950 shadow-[0_0_8px_rgba(251,191,36,0.45)]">
              {recommendedCopies}x
            </span>
          </span>
        </span>

        <span className="mt-1 block min-w-0">
          <span className="block truncate text-[9px] font-bold leading-tight text-slate-300 transition-colors group-hover:text-white">
            {card.name}
          </span>

          <span
            aria-hidden
            className="mt-1 flex h-1 w-full overflow-hidden rounded-full bg-slate-800"
          >
            {COPY_SEGMENTS.map((segment) => {
              const value =
                copyBreakdown[segment.key];

              if (value <= 0) {
                return null;
              }

              return (
                <span
                  key={segment.key}
                  className={segment.className}
                  style={{ width: `${value}%` }}
                />
              );
            })}
          </span>

          <span className="mt-0.5 flex items-center justify-between gap-1">
            <span
              title={copySummary}
              className="truncate text-[7px] font-bold uppercase tracking-[0.06em] text-slate-500"
            >
              {copySummary}
            </span>

            {zone === "extra" && (
              <span className="shrink-0 text-[7px] font-black uppercase tracking-[0.1em] text-sky-400/80">
                Extra
              </span>
            )}
          </span>
        </span>
      </Link>

      {anchor && (
        <CardHoverTooltip
          card={card}
          anchor={anchor}
        />
      )}
    </>
  );
}
