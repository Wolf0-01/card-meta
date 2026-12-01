"use client";

import Link from "next/link";

import {
  BookOpen,
  CalendarDays,
  Newspaper,
} from "lucide-react";

import { formatDate } from "@/lib/format";

import type {
  GlobalArticleResult,
} from "@/types/globalSearch";

interface GlobalArticleListProps {
  articles: GlobalArticleResult[];

  onNavigate?: () => void;
}

export default function GlobalArticleList({
  articles,
  onNavigate,
}: GlobalArticleListProps) {
  return (
    <div className="space-y-2">
      {articles.map((article) => {
        const isGuide =
          article.kind === "guide";

        const href = isGuide
          ? `/guides/${article.slug}`
          : `/news/${article.slug}`;

        const KindIcon = isGuide
          ? BookOpen
          : Newspaper;

        return (
          <Link
            key={`${article.kind}-${article.id}`}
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
                h-[62px]
                w-[92px]
                shrink-0
                overflow-hidden
                rounded-md
                border
                border-slate-700/60
                bg-slate-800
              "
            >
              {article.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={article.coverUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="
                    h-full
                    w-full
                    object-cover
                    object-center
                    transition-transform
                    duration-300
                    group-hover:scale-105
                  "
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-slate-500">
                  <KindIcon className="h-5 w-5" />
                </span>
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
                      isGuide
                        ? "border-sky-400/30 bg-sky-400/10 text-sky-200"
                        : "border-violet-400/30 bg-violet-400/10 text-violet-200"
                    }
                  `}
                >
                  <KindIcon className="h-2.5 w-2.5" />

                  {isGuide ? "Guide" : "News"}
                </span>

                <span
                  className="
                    rounded
                    bg-slate-800/80
                    px-1.5
                    py-0.5
                    text-[8px]
                    font-black
                    uppercase
                    tracking-[0.1em]
                    text-slate-300
                  "
                >
                  {article.category}
                </span>

                <span
                  className="
                    ml-auto
                    inline-flex
                    items-center
                    gap-1
                    text-[8px]
                    font-bold
                    uppercase
                    tracking-wide
                    text-slate-500
                  "
                >
                  <CalendarDays className="h-2.5 w-2.5" />

                  {formatDate(
                    article.publishedAt
                  )}
                </span>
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
                {article.title}
              </h3>

              <p
                className="
                  mt-0.5
                  line-clamp-1
                  text-[10px]
                  leading-relaxed
                  text-slate-400
                "
              >
                {article.summary ||
                  article.author}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
