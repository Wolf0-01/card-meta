import Link from "next/link";

import {
  ArrowUpRight,
  CalendarDays,
} from "lucide-react";

import { formatDate } from "@/lib/format";

import type {
  HomeFeedItem,
  HomeFeedLabel,
} from "@/lib/home";

const LABEL_STYLES: Record<
  HomeFeedLabel,
  string
> = {
  TOURNAMENTS:
    "border-blue-400/40 bg-slate-950/75 text-blue-200",

  UPDATES:
    "border-emerald-400/40 bg-slate-950/75 text-emerald-200",

  EVENTS:
    "border-sky-400/40 bg-slate-950/75 text-sky-200",

  BOXES:
    "border-violet-400/40 bg-slate-950/75 text-violet-200",

  BANLIST:
    "border-amber-400/40 bg-slate-950/75 text-amber-200",
};

interface HomeFeedCardProps {
  item: HomeFeedItem;
}

/**
 * Tarjeta del feed cronológico de la portada.
 * En móvil muestra un banner panorámico compacto con texto superpuesto;
 * en escritorio mantiene la fila horizontal con miniatura lateral.
 */
export default function HomeFeedCard({
  item,
}: HomeFeedCardProps) {
  return (
    <Link
      href={item.href}
      className="
        group
        relative
        flex
        h-[132px]
        flex-col
        justify-between
        overflow-hidden
        rounded-lg
        border
        border-slate-700/60
        bg-[#0B132B]
        ring-1
        ring-inset
        ring-white/5
        transition-all
        duration-200
        hover:-translate-y-0.5
        hover:border-blue-400/70
        hover:shadow-[0_0_28px_rgba(59,130,246,0.18)]
        sm:h-auto
        sm:flex-row
      "
    >
      <div
        className="
          absolute
          inset-0
          overflow-hidden
          bg-[#070D1F]
          sm:relative
          sm:inset-auto
          sm:min-h-[84px]
          sm:w-48
          sm:shrink-0
          sm:self-stretch
        "
      >
        {item.image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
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
                opacity-90
                transition-transform
                duration-300
                group-hover:scale-[1.04]
              "
            />

            <span
              aria-hidden
              className="
                absolute
                inset-0
                bg-gradient-to-t
                from-[#070D1F]/95
                via-[#070D1F]/45
                to-transparent
                sm:bg-gradient-to-r
                sm:from-transparent
                sm:via-transparent
                sm:to-[#0B132B]
              "
            />
          </>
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
          className={`
            absolute
            left-2.5
            top-2.5
            z-10
            inline-flex
            items-center
            gap-1
            rounded
            border
            px-2
            py-0.5
            text-[8px]
            font-black
            uppercase
            tracking-[0.12em]
            backdrop-blur-sm
            ${LABEL_STYLES[item.label]}
          `}
        >
          {item.label}
        </span>
      </div>

      <div
        className="
          relative
          z-10
          mt-auto
          flex
          min-w-0
          flex-col
          justify-end
          px-3 pb-2 pt-2.5 sm:mt-0
          sm:flex-1
          sm:justify-center
          sm:p-3
        "
      >
        <div
          className="
            order-2
            mt-0.5
            flex
            items-center
            justify-between
            gap-2
            text-[9px]
            font-bold
            uppercase
            tracking-[0.12em]
            text-slate-300
            sm:order-1
            sm:mt-0
            sm:text-slate-500
          "
        >
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="hidden h-2.5 w-2.5 sm:inline" />

            {formatDate(item.date)}
          </span>

          <span
            aria-hidden
            className="
              hidden
              h-5
              w-5
              shrink-0
              items-center
              justify-center
              rounded-full
              border
              border-slate-700
              bg-[#070D1F]
              text-slate-400
              transition-colors
              group-hover:border-blue-400/60
              group-hover:text-blue-200
              sm:flex
            "
          >
            <ArrowUpRight className="h-3 w-3" />
          </span>
        </div>

        <h3
          className="
            order-1
            line-clamp-1
            text-sm
            font-black
            uppercase
            leading-tight
            tracking-tight
            text-white
            drop-shadow-sm
            transition-colors
            group-hover:text-blue-100
            sm:order-2
            sm:mt-1
            sm:line-clamp-2
            sm:normal-case
            sm:leading-snug
            sm:tracking-normal
            sm:drop-shadow-none
          "
        >
          {item.title}
        </h3>
      </div>
    </Link>
  );
}
