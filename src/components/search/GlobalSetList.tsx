"use client";

import Link from "next/link";

import {
  CalendarDays,
  Package,
  Trophy,
} from "lucide-react";

import { formatDate } from "@/lib/format";

import type {
  GlobalSetResult,
} from "@/types/globalSearch";

interface GlobalSetListProps {
  sets: GlobalSetResult[];

  onNavigate?: () => void;
}

export default function GlobalSetList({
  sets,
  onNavigate,
}: GlobalSetListProps) {
  return (
    <div className="space-y-2">
      {sets.map((item) => {
        const isSet = item.kind === "set";

        const href = isSet
          ? `/articles/sets/${item.slug}`
          : `/tournaments/${item.slug}`;

        const Icon = isSet
          ? Package
          : Trophy;

        return (
          <Link
            key={item.id}
            href={href}
            onNavigate={onNavigate}
            className="
              group
              flex
              gap-2.5
              rounded-lg
              border
              border-slate-700/60
              bg-[#070D1F]
              p-2
              transition-colors
              hover:border-blue-400/60
              hover:bg-[#101C3D]
            "
          >
            <div
              className="
                relative
                h-[58px]
                w-[92px]
                shrink-0
                overflow-hidden
                rounded-md
                border
                border-slate-700/60
                bg-slate-800
              "
            >
              <span className="flex h-full w-full items-center justify-center text-slate-500">
                <Icon className="h-5 w-5" />
              </span>

              {item.bannerUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.bannerUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    event.currentTarget.style.display =
                      "none";
                  }}
                  className="
                    absolute
                    inset-0
                    h-full
                    w-full
                    object-cover
                    object-center
                    transition-transform
                    duration-300
                    group-hover:scale-105
                  "
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`
                    inline-flex
                    items-center
                    gap-1
                    rounded
                    border
                    px-1.5
                    py-0.5
                    text-[8px]
                    font-black
                    uppercase
                    tracking-[0.12em]
                    ${
                      isSet
                        ? "border-sky-400/30 bg-sky-400/10 text-sky-200"
                        : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                    }
                  `}
                >
                  <Icon className="h-2.5 w-2.5" />

                  {isSet ? "Set" : "Tournament"}
                </span>

                {item.subtitle && (
                  <span
                    className="
                      line-clamp-1
                      text-[8px]
                      font-bold
                      uppercase
                      tracking-[0.1em]
                      text-slate-400
                    "
                  >
                    {item.subtitle}
                  </span>
                )}
              </div>

              <h3
                className="
                  mt-1
                  line-clamp-2
                  text-[12px]
                  font-black
                  leading-tight
                  text-white
                  transition-colors
                  group-hover:text-blue-100
                "
              >
                {item.name}
              </h3>

              <div
                className="
                  mt-0.5
                  flex
                  flex-wrap
                  items-center
                  gap-x-2
                  gap-y-0.5
                  text-[9px]
                  font-semibold
                  text-slate-400
                "
              >
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-2.5 w-2.5 text-slate-500" />

                  {formatDate(item.date)}
                </span>

                {item.detail && (
                  <span className="text-slate-500">
                    {item.detail}
                  </span>
                )}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
