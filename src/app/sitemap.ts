import type { MetadataRoute } from "next";

import { prisma } from "@/lib/prisma";

const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "https://card-meta.vercel.app"
).replace(/\/+$/, "");

const PUBLIC_ROUTES: MetadataRoute.Sitemap = [
  {
    url: `${APP_URL}/`,
    changeFrequency: "daily",
    priority: 1,
  },
  {
    url: `${APP_URL}/cards`,
    changeFrequency: "daily",
    priority: 0.9,
  },
  {
    url: `${APP_URL}/decks`,
    changeFrequency: "daily",
    priority: 0.9,
  },
  {
    url: `${APP_URL}/tier-list`,
    changeFrequency: "weekly",
    priority: 0.9,
  },
  {
    url: `${APP_URL}/tournaments`,
    changeFrequency: "daily",
    priority: 0.8,
  },
  {
    url: `${APP_URL}/simulator`,
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    url: `${APP_URL}/characters`,
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    url: `${APP_URL}/news`,
    changeFrequency: "daily",
    priority: 0.8,
  },
  {
    url: `${APP_URL}/guides`,
    changeFrequency: "weekly",
    priority: 0.8,
  },
  {
    url: `${APP_URL}/articles/sets`,
    changeFrequency: "weekly",
    priority: 0.7,
  },
];

async function recentEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const [
      decks,
      tournaments,
      news,
      guides,
      characters,
    ] = await Promise.all([
      prisma.deck.findMany({
        where: {
          isPublic: true,
        },
        orderBy: {
          updatedAt: "desc",
        },
        take: 100,
        select: {
          slug: true,
          identifier: true,
          updatedAt: true,
        },
      }),
      prisma.tournament.findMany({
        orderBy: {
          date: "desc",
        },
        take: 50,
        select: {
          slug: true,
          date: true,
          updatedAt: true,
        },
      }),
      prisma.newsArticle.findMany({
        orderBy: {
          createdAt: "desc",
        },
        take: 50,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
      prisma.guide.findMany({
        orderBy: {
          createdAt: "desc",
        },
        take: 50,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
      prisma.character.findMany({
        orderBy: {
          updatedAt: "desc",
        },
        take: 100,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
    ]);

    return [
      ...decks.map((deck) => ({
        url: `${APP_URL}/decks/${deck.slug}/${deck.identifier}`,
        lastModified: deck.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
      ...tournaments.map((tournament) => ({
        url: `${APP_URL}/tournaments/${tournament.slug}`,
        lastModified: tournament.updatedAt ?? tournament.date,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
      ...news.map((article) => ({
        url: `${APP_URL}/news/${article.slug}`,
        lastModified: article.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
      ...guides.map((guide) => ({
        url: `${APP_URL}/guides/${guide.slug}`,
        lastModified: guide.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
      ...characters.map((character) => ({
        url: `${APP_URL}/characters/${character.slug}`,
        lastModified: character.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.5,
      })),
    ];
  } catch (error) {
    console.error(
      "SITEMAP RECENT ENTRIES ERROR:",
      error
    );

    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await recentEntries();

  return [...PUBLIC_ROUTES, ...entries];
}
