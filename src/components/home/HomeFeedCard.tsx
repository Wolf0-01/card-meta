import Link from "next/link";

import {
  ArrowUpRight,
  CalendarDays,
} from "lucide-react";

import {
  formatDate,
  formatNumber,
} from "@/lib/format";

import type {
  HomeFeedItem,
  HomeFeedLabel,
} from "@/lib/home";

const LABEL_STYLES: Record<
  HomeFeedLabel,
  {
    badge: string;
    hover: string;
  }
> = {
  TOURNAMENTS: {
    badge:
      "border-fuchsia-400/50 bg-fuchsia-600/90 text-white",
    hover:
      "hover:border-fuchsia-500/50 hover:shadow-[0_0_28px_-4px_rgba(217,70,239,0.35)]",
  },

  UPDATES: {
    badge:
      "border-emerald-400/50 bg-emerald-600/90 text-white",
    hover:
      "hover:border-emerald-400/50 hover:shadow-[0_0_28px_-4px_rgba(52,211,153,0.32)]",
  },

  EVENTS: {
    badge:
      "border-sky-400/50 bg-sky-600/90 text-white",
    hover:
      "hover:border-sky-400/50 hover:shadow-[0_0_28px_-4px_rgba(56,189,248,0.34)]",
  },

  BOXES: {
    badge:
      "border-violet-400/50 bg-violet-600/90 text-white",
    hover:
      "hover:border-violet-400/50 hover:shadow-[0_0_28px_-4px_rgba(167,139,250,0.32)]",
  },

  BANLIST: {
    badge:
      "border-amber-300/60 bg-amber-500/90 text-slate-950",
    hover:
      "hover:border-amber-400/50 hover:shadow-[0_0_28px_-4px_rgba(251,191,36,0.30)]",
  },
};

interface HomeFeedCardProps {
  item: HomeFeedItem;
}

interface FeedMeta {
  format: string | null;
  players: string | null;
  fallback: string | null;
}

function getFeedMeta(item: HomeFeedItem): FeedMeta {
  const format = item.format?.trim() || null;

  const players =
    item.players && item.players > 0
      ? `${formatNumber(item.players)} players`
      : null;

  const fallback =
    !format && !players
      ? item.organizer?.trim() || null
      : null;

  return { format, players, fallback };
}

/**
 * Tarjeta del feed cronológico de la portada.
 * Miniatura lateral con fundido hacia el fondo de la tarjeta y
 * jerarquía compacta de tres líneas: fecha/meta, título y resumen.
 */
export default function HomeFeedCard({
  item,
}: HomeFeedCardProps) {
  const styles = LABEL_STYLES[item.label];
  const meta = getFeedMeta(item);

  const hasMeta = Boolean(
    meta.format || meta.players || meta.fallback
  );

  return (
    <Link
      href={item.href}
      className={`
        group
        relative
        flex
        min-h-[92px]
        items-stretch
        overflow-hidden
        rounded-xl
        border
        border-slate-700/60
        bg-[#0B132B]
        ring-1
        ring-inset
        ring-white/5
        transition-all
        duration-200
        hover:-translate-y-0.5
        sm:min-h-[104px]
        ${styles.hover}
      `}
    >
      <div
        className="
          relative
          w-36
          shrink-0
          overflow-hidden
          bg-[#070D1F]
          sm:w-52
        "
      >
        {item.image ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="
              absolute
              inset-0
              h-full
              w-full
              object-cover
              object-center
              opacity-95
              transition-transform
              duration-300
              group-hover:scale-105
            "
          />
        ) : (
          <span
            aria-hidden
            className="
              absolute
              inset-0
              bg-[radial-gradient(circle_at_20%_0%,rgba(37,99,235,0.35),transparent_60%),radial-gradient(circle_at_90%_100%,rgba(14,165,233,0.2),transparent_55%)]
            "
          />
        )}

        <span
          aria-hidden
          className="
            pointer-events-none
            absolute
            inset-y-0
            right-0
            w-16
            bg-gradient-to-r
            from-transparent
            to-[#0B132B]
          "
        />

        <span
          className={`
            absolute
            left-2
            top-2
            z-10
            inline-flex
            items-center
            rounded-md
            border
            px-1.5
            py-0.5
            text-[8px]
            font-black
            uppercase
            leading-none
            tracking-[0.12em]
            shadow-sm
            backdrop-blur-sm
            ${styles.badge}
          `}
        >
          {item.label}
        </span>
      </div>

      <div
        className="
          relative
          z-10
          flex
          min-w-0
          flex-1
          items-center
          gap-2.5
          px-3
          py-2.5
          sm:gap-3
          sm:px-4
          sm:py-3
        "
      >
        <div
          className="
            flex
            min-w-0
            flex-1
            flex-col
            gap-1
            sm:gap-1.5
          "
        >
          <div
            className="
              flex
              min-w-0
              items-center
              gap-1.5
              sm:gap-2
            "
          >
            <span
              className="
                inline-flex
                shrink-0
                items-center
                gap-1
                whitespace-nowrap
                text-[9px]
                font-semibold
                uppercase
                tracking-[0.1em]
                text-slate-400
                sm:text-[10px]
              "
            >
              <CalendarDays className="h-3 w-3 text-slate-500" />

              {formatDate(item.date)}
            </span>

            {hasMeta && (
              <span
                className="
                  min-w-0
                  truncate
                  rounded-full
                  border
                  border-white/10
                  bg-white/[0.04]
                  px-2
                  py-0.5
                  text-[9px]
                  font-bold
                  uppercase
                  leading-none
                  tracking-[0.1em]
                  text-slate-300
                "
              >
                {meta.format ??
                  meta.players ??
                  meta.fallback}

                {meta.format && meta.players && (
                  <span className="hidden sm:inline">
                    {" · "}
                    {meta.players}
                  </span>
                )}
              </span>
            )}
          </div>

          <h3
            title={item.title}
            className="
              line-clamp-1
              text-sm
              font-extrabold
              tracking-tight
              text-white
              transition-colors
              group-hover:text-sky-300
              sm:text-base
            "
          >
            {item.title}
          </h3>

          {item.summary && (
            <p
              className="
                line-clamp-1
                text-xs
                text-slate-400
              "
            >
              {item.summary}
            </p>
          )}
        </div>

        <ArrowUpRight
          aria-hidden
          className="
            hidden
            h-4
            w-4
            shrink-0
            text-slate-600
            transition-all
            duration-200
            group-hover:-translate-y-0.5
            group-hover:translate-x-0.5
            group-hover:text-sky-300
            sm:block
          "
        />
      </div>
    </Link>
  );
}
