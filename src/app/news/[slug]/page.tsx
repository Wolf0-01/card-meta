import type { Metadata } from "next";

import Link from "next/link";

import { notFound } from "next/navigation";

import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Tag,
  UserRound,
} from "lucide-react";

import MultilineText from "@/components/cards/MultilineText";

import SectionCardStrip from "@/components/cards/SectionCardStrip";

import CommentsSection from "@/components/comments/CommentsSection";

import BanlistFullChangesSummary from "@/components/news/BanlistFullChangesSummary";

import NewsActions from "@/components/news/NewsActions";

import { getCurrentUser } from "@/lib/auth/currentUser";

import { canManageGuides } from "@/lib/auth/roles";

import { formatDate } from "@/lib/format";

import { getNewsArticle } from "@/lib/news";

import { getNewsCategory } from "@/lib/newsCategories";

function splitTableLines(value: string): string[] {
  return value
    .split(/\s+\/\s+|\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function TableCellContent({
  text,
}: {
  text: string;
}) {
  const lines = splitTableLines(text);

  const visibleLines =
    lines.length > 0 ? lines : [text];

  return (
    <div className="space-y-0.5 leading-snug">
      {visibleLines.map((line, index) => (
        <div
          key={`${line}-${index}`}
          className={
            index === 0 && line.endsWith(":")
              ? "font-semibold text-slate-100"
              : undefined
          }
        >
          {line}
        </div>
      ))}
    </div>
  );
}

function isCompactFirstColumnTable(
  table:
    | {
        headers: [string, string];
        rows: [string, string][];
      }
    | undefined
): boolean {
  if (!table) {
    return false;
  }

  if (
    table.headers[0].trim().toLowerCase() ===
    "draws"
  ) {
    return true;
  }

  return (
    table.rows.length > 0 &&
    table.rows.every(([left]) =>
      /^(?=.*\d)[\d.,%+\-\s]{1,8}$/.test(
        left.trim()
      )
    )
  );
}

interface NewsArticlePageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({
  params,
}: NewsArticlePageProps): Promise<Metadata> {
  const { slug } = await params;

  const article = await getNewsArticle(slug);

  if (!article) {
    return {
      title: "Article not found | Card Meta",
    };
  }

  const title = `${article.title} | Card Meta`;

  const description = article.summary;

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(
      /\/+$/,
      ""
    ) || "https://card-meta.vercel.app";

  const banner = article.bannerUrl?.trim();

  if (!banner) {
    return {
      title,
      description,
      openGraph: {
        siteName: "Card Meta",
        title,
        description,
        type: "article",
        images: [
          {
            url: "/logo.png",
            width: 512,
            height: 512,
            alt: article.title,
          },
        ],
      },
      twitter: {
        card: "summary",
        title,
        description,
        images: ["/logo.png"],
      },
    };
  }

  const imageUrl = /^https?:\/\//i.test(banner)
    ? banner
    : banner.startsWith("/")
      ? `${baseUrl}${banner}`
      : `${baseUrl}/${banner}`;

  return {
    title,
    description,
    openGraph: {
      siteName: "Card Meta",
      title,
      description,
      type: "article",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function NewsArticlePage({
  params,
}: NewsArticlePageProps) {
  const { slug } = await params;

  const article = await getNewsArticle(slug);

  if (!article) {
    notFound();
  }

  const category = getNewsCategory(article.category);

  const user = await getCurrentUser();

  const isBanlistArticle =
    article.category.toUpperCase() === "BANLIST";

  return (
    <main
      className="
        min-h-screen
        bg-[#070D1F]
        px-3
        py-5
        text-slate-100
        sm:px-6
        sm:py-7
      "
    >
      <div
        className="
          mx-auto
          w-full
          max-w-4xl
          space-y-4
        "
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/news"
            className="
              inline-flex
              items-center
              gap-1
              text-[9px]
              font-black
              uppercase
              tracking-[0.18em]
              text-slate-500
              transition-colors
              hover:text-blue-300
            "
          >
            <ArrowLeft className="h-3 w-3" />
            Back to News
          </Link>

          {canManageGuides(user) && (
            <NewsActions
              articleId={article.id}
              slug={article.slug}
            />
          )}
        </div>

        <header
          className="
            relative
            overflow-hidden
            rounded-2xl
            border
            border-slate-700/60
            bg-[#0B132B]
            ring-1
            ring-inset
            ring-white/5
          "
        >
          {article.bannerUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.bannerUrl}
                alt={article.bannerAlt}
                referrerPolicy="no-referrer"
                className="
                  absolute
                  inset-0
                  h-full
                  w-full
                  object-cover
                  object-center
                  opacity-80
                "
              />

              <span
                aria-hidden
                className="
                  absolute
                  inset-0
                  bg-gradient-to-t
                  from-[#070D1F]
                  via-[#070D1F]/75
                  to-[#070D1F]/20
                "
              />
            </>
          ) : (
            <span
              aria-hidden
              className={`
                absolute
                inset-0
                bg-gradient-to-br
                ${category.glowClass}
              `}
            />
          )}

          <div
            className="
              relative
              flex
              min-h-[250px]
              flex-col
              justify-end
              gap-2.5
              p-4
              sm:min-h-[300px]
              sm:p-6
            "
          >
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
                  backdrop-blur-sm
                  ${category.badgeClass}
                `}
              >
                <span
                  aria-hidden
                  className={`h-1 w-1 rounded-full ${category.dotClass}`}
                />

                {category.label}
              </span>

              <span
                className="
                  inline-flex
                  items-center
                  gap-1
                  rounded
                  border
                  border-white/10
                  bg-slate-950/60
                  px-1.5
                  py-0.5
                  text-[8px]
                  font-bold
                  text-slate-200
                  backdrop-blur-sm
                "
              >
                <CalendarDays className="h-2.5 w-2.5" />

                {formatDate(article.publishedAt)}
              </span>

              <span
                className="
                  inline-flex
                  items-center
                  gap-1
                  rounded
                  border
                  border-white/10
                  bg-slate-950/60
                  px-1.5
                  py-0.5
                  text-[8px]
                  font-bold
                  text-slate-200
                  backdrop-blur-sm
                "
              >
                <Clock3 className="h-2.5 w-2.5" />

                {article.readingMinutes} min read
              </span>
            </div>

            <h1
              className="
                max-w-3xl
                text-2xl
                font-black
                uppercase
                leading-tight
                tracking-tight
                text-white
                sm:text-4xl
              "
            >
              {article.title}
            </h1>

            <p
              className="
                max-w-2xl
                text-[11px]
                leading-relaxed
                text-slate-300
                sm:text-xs
              "
            >
              {article.summary}
            </p>

            <p
              className="
                flex
                items-center
                gap-1.5
                text-[9px]
                font-black
                uppercase
                tracking-[0.14em]
                text-slate-400
              "
            >
              <UserRound className="h-3 w-3 text-blue-300" />

              {article.author}
            </p>
          </div>
        </header>

        <div className="space-y-4">
          <article className="space-y-3">
            {article.sections.map(
              (section, index) => (
                <section
                  key={section.heading}
                  className="
                    rounded-xl
                    border
                    border-slate-700/60
                    bg-[#0B132B]
                    p-4
                    ring-1
                    ring-inset
                    ring-white/5
                  "
                >
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="
                        flex
                        h-5
                        w-5
                        shrink-0
                        items-center
                        justify-center
                        rounded
                        border
                        border-blue-500/30
                        bg-blue-500/10
                        text-[8px]
                        font-black
                        tabular-nums
                        text-blue-200
                      "
                    >
                      {String(index + 1).padStart(
                        2,
                        "0"
                      )}
                    </span>

                    <h2
                      className="
                        text-[11px]
                        font-black
                        uppercase
                        tracking-[0.16em]
                        text-white
                      "
                    >
                      {section.heading}
                    </h2>
                  </div>

                  <div className="mt-2.5 space-y-2.5">
                    {section.paragraphs.map(
                      (paragraph) => (
                        <p
                          key={paragraph}
                          className="
                            whitespace-pre-line
                            text-[12.5px]
                            leading-7
                            text-slate-300
                          "
                        >
                          <MultilineText
                            text={paragraph}
                          />
                        </p>
                      )
                    )}

                    {section.bullets &&
                      section.bullets.length > 0 && (
                        <ul className="space-y-1.5 pt-0.5">
                          {section.bullets.map(
                            (bullet) => (
                              <li
                                key={bullet}
                                className="
                                  flex
                                  items-start
                                  gap-2
                                  whitespace-pre-line
                                  text-[12px]
                                  leading-6
                                  text-slate-400
                                "
                              >
                                <span
                                  aria-hidden
                                  className="
                                    mt-2
                                    h-1.5
                                    w-1.5
                                    shrink-0
                                    rotate-45
                                    border
                                    border-blue-300/80
                                    bg-blue-400/30
                                  "
                                />

                                <MultilineText
                                  text={bullet}
                                />
                              </li>
                            )
                          )}
                        </ul>
                      )}

                    {section.table &&
                      section.table.rows.length > 0 && (
                        <div className="overflow-hidden rounded-lg border border-slate-700/60 bg-[#070D1F]/90">
                          <table className="w-full border-collapse text-left">
                            <thead className="bg-[#0E1833] text-xs font-black uppercase tracking-wider text-slate-200">
                              <tr>
                                <th
                                  scope="col"
                                  className={
                                    isCompactFirstColumnTable(
                                      section.table
                                    )
                                      ? "w-24 px-3.5 py-2 text-center align-top sm:w-32"
                                      : "w-36 px-3.5 py-2 align-top sm:w-48"
                                  }
                                >
                                  {
                                    section.table
                                      .headers[0]
                                  }
                                </th>

                                <th
                                  scope="col"
                                  className="px-3.5 py-2 text-left"
                                >
                                  {
                                    section.table
                                      .headers[1]
                                  }
                                </th>
                              </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-800/80 text-sm text-slate-200">
                              {section.table.rows.map(
                                (
                                  [left, right],
                                  rowIndex
                                ) => (
                                  <tr
                                    key={`${left}-${right}-${rowIndex}`}
                                    className="transition-colors odd:bg-white/[0.02] hover:bg-white/[0.04]"
                                  >
                                    <td
                                      className={
                                        isCompactFirstColumnTable(
                                          section.table
                                        )
                                          ? "w-24 px-3.5 py-2 text-center align-top font-semibold text-white sm:w-32"
                                          : "w-36 px-3.5 py-2 align-top font-semibold text-white sm:w-48"
                                      }
                                    >
                                      <TableCellContent
                                        text={left}
                                      />
                                    </td>

                                    <td className="px-3.5 py-2 text-left text-slate-300">
                                      <TableCellContent
                                        text={right}
                                      />
                                    </td>
                                  </tr>
                                )
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                    <SectionCardStrip
                      cards={section.featuredCards}
                    />

                    {section.images &&
                      section.images.length > 0 && (
                        <div
                          className={
                            section.images.length === 1
                              ? "pt-1"
                              : "grid gap-2 pt-1 sm:grid-cols-2"
                          }
                        >
                          {section.images.map(
                            (imageUrl, imageIndex) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={`${imageUrl}-${imageIndex}`}
                                src={imageUrl}
                                alt={`${section.heading} image ${
                                  imageIndex + 1
                                }`}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                className="
                                  w-full
                                  rounded-lg
                                  border
                                  border-slate-700/60
                                  bg-slate-900
                                  object-contain
                                "
                              />
                            )
                          )}
                        </div>
                      )}
                  </div>
                </section>
              )
            )}

            {article.tags.length > 0 && (
              <div
                className="
                  flex
                  flex-wrap
                  items-center
                  gap-1.5
                  border-t
                  border-slate-800
                  pt-3
                "
              >
                <Tag className="h-3.5 w-3.5 text-slate-500" />

                {article.tags.map((tag) => (
                  <span
                    key={tag}
                    className="
                      rounded
                      border
                      border-slate-700/70
                      bg-[#0B132B]
                      px-1.5
                      py-0.5
                      text-[8px]
                      font-black
                      uppercase
                      tracking-[0.1em]
                      text-slate-400
                    "
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </article>

          {isBanlistArticle && (
            <BanlistFullChangesSummary
              sections={article.sections}
            />
          )}

          <CommentsSection
            type="news"
            targetId={article.id}
            currentUser={
              user
                ? {
                    id: user.id,
                    username: user.username,
                    role: user.role,
                  }
                : null
            }
          />
        </div>
      </div>
    </main>
  );
}
