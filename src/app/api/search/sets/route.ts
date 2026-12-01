import { NextResponse } from "next/server";

import { formatNumber } from "@/lib/format";

import { prisma } from "@/lib/prisma";

import { formatSetType } from "@/lib/setSlug";

import { getCardSets } from "@/lib/sets";

import type {
  GlobalSetResult,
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

function dateScore(
  value: string | null
): number {
  if (!value) {
    return Number.NEGATIVE_INFINITY;
  }

  const time = Date.parse(value);

  return Number.isNaN(time)
    ? Number.NEGATIVE_INFINITY
    : time;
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

    const needle = search.toLowerCase();

    const [sets, setMetaRows, tournaments] =
      await Promise.all([
        getCardSets(),

        prisma.setMeta.findMany({
          select: {
            slug: true,
            bannerUrl: true,
            releasedAt: true,
          },
        }),

        prisma.tournament.findMany({
          where: search
            ? {
                OR: [
                  {
                    name: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                  {
                    organizer: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                ],
              }
            : undefined,

          select: {
            id: true,
            slug: true,
            name: true,
            organizer: true,
            format: true,
            playerCount: true,
            date: true,
            bannerUrl: true,
          },
        }),
      ]);

    const metaBySlug = new Map(
      setMetaRows.map((meta) => [
        meta.slug,
        meta,
      ])
    );

    const setResults: GlobalSetResult[] = sets
      .filter((set) =>
        needle
          ? set.name
              .toLowerCase()
              .includes(needle)
          : true
      )
      .map((set) => {
        const meta = metaBySlug.get(set.slug);

        return {
          id: `set-${set.slug}`,

          kind: "set" as const,

          slug: set.slug,

          name: set.name,

          subtitle: formatSetType(set.type),

          bannerUrl:
            meta?.bannerUrl?.trim() || null,

          date:
            meta?.releasedAt?.toISOString() ??
            null,

          detail: `${formatNumber(
            set.cardCount
          )} cards`,
        };
      });

    const tournamentResults: GlobalSetResult[] =
      tournaments.map((tournament) => ({
        id: `tournament-${tournament.id}`,

        kind: "tournament" as const,

        slug: tournament.slug,

        name: tournament.name,

        subtitle: tournament.organizer,

        bannerUrl: tournament.bannerUrl,

        date: tournament.date.toISOString(),

        detail: `${formatNumber(
          tournament.playerCount
        )} players · ${tournament.format}`,
      }));

    const items = [
      ...setResults,
      ...tournamentResults,
    ].sort(
      (a, b) =>
        dateScore(b.date) -
        dateScore(a.date)
    );

    const total = items.length;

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
      sets: items.slice(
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
      "API SEARCH SETS ERROR:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Could not load the sets",
      },
      {
        status: 500,
      }
    );
  }
}
