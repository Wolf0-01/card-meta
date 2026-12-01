import { NextResponse } from "next/server";

import {
  getNewsCategory,
  newsCategoryKeyFromEnum,
} from "@/lib/newsCategories";

import { prisma } from "@/lib/prisma";

import type {
  GlobalArticleResult,
} from "@/types/globalSearch";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

const DEFAULT_PAGE_SIZE = 10;

const MAX_PAGE_SIZE = 50;

function toPositiveNumber(
  value: string | null,
  fallback: number
): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : fallback;
}

export async function GET(
  request: Request
) {
  try {
    const { searchParams } = new URL(
      request.url
    );

    const search = (
      searchParams.get("search") ?? ""
    ).trim();

    const page = toPositiveNumber(
      searchParams.get("page"),
      1
    );

    const limit = Math.min(
      toPositiveNumber(
        searchParams.get("limit"),
        DEFAULT_PAGE_SIZE
      ),
      MAX_PAGE_SIZE
    );

    const textWhere = search
      ? {
          OR: [
            {
              title: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              summary: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : undefined;

    const [guides, news] = await Promise.all([
      prisma.guide.findMany({
        where: textWhere,

        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          coverUrl: true,
          author: true,
          createdAt: true,
        },
      }),

      prisma.newsArticle.findMany({
        where: textWhere,

        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          coverUrl: true,
          author: true,
          createdAt: true,
          category: true,
        },
      }),
    ]);

    const articles: GlobalArticleResult[] = [
      ...guides.map((guide) => ({
        id: guide.id,

        kind: "guide" as const,

        slug: guide.slug,

        title: guide.title,

        summary: guide.summary,

        coverUrl: guide.coverUrl,

        author: guide.author,

        publishedAt:
          guide.createdAt.toISOString(),

        category: "Guide",
      })),

      ...news.map((article) => ({
        id: article.id,

        kind: "news" as const,

        slug: article.slug,

        title: article.title,

        summary: article.summary,

        coverUrl: article.coverUrl,

        author: article.author,

        publishedAt:
          article.createdAt.toISOString(),

        category: getNewsCategory(
          newsCategoryKeyFromEnum(
            article.category
          )
        ).label,
      })),
    ].sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt)
    );

    const total = articles.length;

    const pages = Math.max(
      Math.ceil(total / limit),
      1
    );

    const currentPage = Math.min(
      page,
      pages
    );

    const start =
      (currentPage - 1) * limit;

    return NextResponse.json({
      articles: articles.slice(
        start,
        start + limit
      ),

      total,

      page: currentPage,

      pageSize: limit,

      pages,
    });
  } catch (error) {
    console.error(
      "API SEARCH ARTICLES ERROR:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Could not load the articles",
      },
      {
        status: 500,
      }
    );
  }
}
