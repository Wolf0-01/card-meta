"use client";

import { useState } from "react";

import Image from "next/image";
import Link from "next/link";

import RarityBadge from "@/components/cards/RarityBadge";

import type { CardPreviewData } from "@/types/CardPreviewData";

interface BanlistSummarySection {
  heading: string;

  featuredCards: CardPreviewData[];
}

interface BanlistFullChangesSummaryProps {
  sections: BanlistSummarySection[];
}

type BanlistFormat = "SPEED" | "RUSH";

type BanlistBandKey =
  | "forbidden"
  | "limited1"
  | "limited2"
  | "limited3"
  | "unlimited";

interface BanlistBandDefinition {
  key: BanlistBandKey;

  title: string;

  iconSrc: string | null;

  fallback: string;
}

interface BanlistBandGroup {
  definition: BanlistBandDefinition;

  cards: CardPreviewData[];
}

interface BanlistFormatGroup {
  format: BanlistFormat;

  bands: BanlistBandGroup[];
}

const BANDS: BanlistBandDefinition[] = [
  {
    key: "forbidden",
    title: "Forbidden",
    iconSrc: "/icons/forbidden.png",
    fallback: "0",
  },
  {
    key: "limited1",
    title: "Limit 1",
    iconSrc: "/icons/limited1.png",
    fallback: "1",
  },
  {
    key: "limited2",
    title: "Limit 2",
    iconSrc: "/icons/limited2.png",
    fallback: "2",
  },
  {
    key: "limited3",
    title: "Limit 3",
    iconSrc: "/icons/limited3.png",
    fallback: "3",
  },
  {
    key: "unlimited",
    title: "Unlimited",
    iconSrc: null,
    fallback: "",
  },
];

const FORMATS: BanlistFormat[] = ["SPEED", "RUSH"];

/**
 * Detecta el formato a partir del encabezado editorial.
 * Los títulos de banlist combinan formato y banda, por
 * ejemplo "Forbidden [SPEED]" o "Limit 1 [RUSH]".
 */
function getFormat(
  heading: string
): BanlistFormat | null {
  const normalized = heading.toUpperCase();

  if (normalized.includes("SPEED")) {
    return "SPEED";
  }

  if (normalized.includes("RUSH")) {
    return "RUSH";
  }

  return null;
}

/**
 * Detecta la banda de cambio. "Unlimited" se comprueba
 * antes que los límites para no confundirlo con "Limited".
 */
function getBand(
  heading: string
): BanlistBandKey | null {
  const normalized = heading.toLowerCase();

  if (normalized.includes("unlimited")) {
    return "unlimited";
  }

  if (normalized.includes("forbidden")) {
    return "forbidden";
  }

  if (/limit(?:ed)?\s*1\b/.test(normalized)) {
    return "limited1";
  }

  if (/limit(?:ed)?\s*2\b/.test(normalized)) {
    return "limited2";
  }

  if (/limit(?:ed)?\s*3\b/.test(normalized)) {
    return "limited3";
  }

  return null;
}

/**
 * Agrupa las cartas adjuntas de cada sección por formato y
 * banda. Las cartas repetidas dentro de la misma banda se
 * muestran una sola vez.
 */
function groupSections(
  sections: BanlistSummarySection[]
): BanlistFormatGroup[] {
  const cardsByFormat = new Map<
    BanlistFormat,
    Map<BanlistBandKey, Map<number, CardPreviewData>>
  >();

  for (const section of sections) {
    const format = getFormat(section.heading);

    const band = getBand(section.heading);

    if (!format || !band) {
      continue;
    }

    let formatBands = cardsByFormat.get(format);

    if (!formatBands) {
      formatBands = new Map();

      cardsByFormat.set(format, formatBands);
    }

    let bandCards = formatBands.get(band);

    if (!bandCards) {
      bandCards = new Map();

      formatBands.set(band, bandCards);
    }

    for (const card of section.featuredCards) {
      if (!bandCards.has(card.id)) {
        bandCards.set(card.id, card);
      }
    }
  }

  return FORMATS.map((format) => {
    const formatBands = cardsByFormat.get(format);

    return {
      format,

      bands: BANDS.map((definition) => ({
        definition,

        cards: Array.from(
          formatBands?.get(definition.key)?.values() ??
            []
        ),
      })).filter((band) => band.cards.length > 0),
    };
  }).filter((group) => group.bands.length > 0);
}

interface BanlistSummaryCardProps {
  card: CardPreviewData;

  band: BanlistBandDefinition;
}

/**
 * Miniatura compacta con el icono de la banda en la esquina
 * superior izquierda y la rareza arriba a la derecha. Si el
 * icono oficial no está disponible se usa un badge numérico.
 */
function BanlistSummaryCard({
  card,
  band,
}: BanlistSummaryCardProps) {
  const [imageFailed, setImageFailed] =
    useState(false);

  const [iconFailed, setIconFailed] =
    useState(false);

  const imageSrc =
    imageFailed || !card.image
      ? "/cards/default.jpg"
      : card.image;

  return (
    <Link
      href={`/cards/${card.slug}`}
      scroll={false}
      prefetch={false}
      aria-label={card.name}
      className="
        group
        relative
        block
        w-[64px]
        shrink-0
        select-none
        sm:w-[72px]
      "
    >
      <div
        className="
          relative
          aspect-[59/86]
          overflow-hidden
          rounded-lg
          border
          border-slate-700
          bg-slate-800
          shadow-sm
          ring-1
          ring-inset
          ring-white/5
          transition-all
          duration-150
          group-hover:border-blue-400/80
          group-hover:shadow-[0_0_18px_rgba(59,130,246,0.35)]
        "
      >
        <Image
          src={imageSrc}
          alt={card.name}
          fill
          sizes="72px"
          unoptimized={imageFailed}
          draggable={false}
          onError={() => setImageFailed(true)}
          className="
            object-cover
            transition-transform
            duration-200
            group-hover:scale-[1.03]
          "
        />

        <div
          className="
            pointer-events-none
            absolute
            inset-x-0
            top-0
            h-8
            bg-gradient-to-b
            from-black/70
            to-transparent
          "
        />

        {band.iconSrc && (
          <span className="pointer-events-none absolute left-1 top-1 z-20 flex">
            {iconFailed ? (
              <span
                role="img"
                aria-label={band.title}
                title={band.title}
                className="
                  inline-flex
                  h-5
                  w-5
                  shrink-0
                  items-center
                  justify-center
                  rounded-full
                  border-2
                  border-red-500
                  bg-red-600
                  text-[9px]
                  font-black
                  leading-none
                  text-white
                  shadow-[0_2px_8px_rgba(0,0,0,0.65)]
                "
              >
                {band.fallback}
              </span>
            ) : (
              <Image
                src={band.iconSrc}
                alt={band.title}
                width={20}
                height={20}
                unoptimized
                draggable={false}
                onError={() => setIconFailed(true)}
                className="
                  h-5
                  w-5
                  object-contain
                  drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]
                "
              />
            )}
          </span>
        )}
      </div>

      <RarityBadge
        rarity={card.rarity}
        size="sm"
        className="absolute -top-2 right-0 z-20"
      />
    </Link>
  );
}

/**
 * Resumen automático de cambios de banlist. Lee las
 * secciones del artículo, clasifica sus cartas por formato
 * (SPEED / RUSH) y banda, y omite los bloques vacíos.
 */
export default function BanlistFullChangesSummary({
  sections,
}: BanlistFullChangesSummaryProps) {
  const groups = groupSections(sections);

  if (groups.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Full banlist changes summary"
      className="space-y-3"
    >
      {groups.map(({ format, bands }) => {
        const totalCards = bands.reduce(
          (total, band) => total + band.cards.length,
          0
        );

        return (
          <div
            key={format}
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
                justify-between
                gap-2
                border-b
                border-slate-700/60
                px-4
                py-3
              "
            >
              <h2
                className="
                  text-[11px]
                  font-black
                  uppercase
                  tracking-[0.16em]
                  text-white
                "
              >
                Full Changes{" "}
                <span
                  className={
                    format === "SPEED"
                      ? "text-sky-300"
                      : "text-fuchsia-300"
                  }
                >
                  [{format}]
                </span>
              </h2>

              <span
                className="
                  text-[8px]
                  font-black
                  uppercase
                  tracking-[0.14em]
                  text-slate-500
                "
              >
                {totalCards}{" "}
                {totalCards === 1 ? "card" : "cards"}
              </span>
            </div>

            <div className="space-y-3 p-3 sm:p-4">
              {bands.map(({ definition, cards }) => (
                <div key={definition.key}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <h3
                      className="
                        text-[10px]
                        font-black
                        uppercase
                        tracking-[0.16em]
                        text-slate-300
                      "
                    >
                      {definition.title}
                    </h3>

                    <span
                      className="
                        text-[8px]
                        font-bold
                        tabular-nums
                        text-slate-500
                      "
                    >
                      {cards.length}
                    </span>
                  </div>

                  <div
                    className="
                      rounded-lg
                      border
                      border-slate-700/60
                      bg-[#070D1F]/90
                      p-2.5
                    "
                  >
                    <div className="flex flex-wrap items-start gap-2">
                      {cards.map((card) => (
                        <BanlistSummaryCard
                          key={card.id}
                          card={card}
                          band={definition}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
