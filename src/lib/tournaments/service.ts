import type {
  Prisma,
  Tournament,
} from "@prisma/client";

import { getRecentPublicDecks } from "@/lib/decks";

import { prisma } from "@/lib/prisma";

import type {
  TournamentDeckOption,
  TournamentEditorData,
  TournamentEditorStanding,
  TournamentMutationResult,
} from "./editor";

import { TournamentError } from "./errors";

import {
  getRankOrder,
  getTournamentRankingMode,
  type TournamentRankingMode,
  type TournamentRankValue,
} from "./rankings";

import { slugifyTournamentName } from "./slug";

import {
  parseTournamentCreate,
  parseTournamentUpdate,
  type TournamentCreateInput,
} from "./validation";

interface NormalizedStanding {
  rank: TournamentRankValue;

  player: string;

  archetype: string;

  deckIds: string[];
}

/**
 * Combina `deckIds` con el campo legacy `deckId` conservando el
 * orden elegido por el editor y eliminando duplicados.
 */
function normalizeDeckIds(
  standing: TournamentCreateInput["standings"][number]
): string[] {
  const seen = new Set<string>();

  const ids: string[] = [];

  function push(value: string | null | undefined) {
    const id = value?.trim();

    if (!id || seen.has(id)) {
      return;
    }

    seen.add(id);

    ids.push(id);
  }

  for (const value of standing.deckIds ?? []) {
    push(value);
  }

  push(standing.deckId);

  return ids;
}

function normalizeRankForMode(
  rank: TournamentRankValue,
  rankingMode?: TournamentRankingMode
): TournamentRankValue {
  if (rankingMode !== "global") {
    return rank;
  }

  if (
    typeof rank === "number" &&
    Number.isFinite(rank)
  ) {
    return `Global Rank: ${Math.max(
      1,
      Math.floor(rank)
    )}`;
  }

  if (typeof rank === "string") {
    const cleanRank = rank.trim();

    if (/^\d+$/.test(cleanRank)) {
      return `Global Rank: ${Math.max(
        1,
        Number(cleanRank)
      )}`;
    }

    // Respeta etiquetas explícitas como "Global Rank: 1"
    // o "DLv. MAX".
    return cleanRank;
  }

  return rank;
}

function normalizeStanding(
  standing: TournamentCreateInput["standings"][number],
  rankingMode?: TournamentRankingMode
): NormalizedStanding {
  const rank = normalizeRankForMode(
    standing.rank,
    rankingMode
  );

  return {
    rank:
      typeof rank === "string"
        ? rank.trim()
        : rank,

    player: standing.player.trim(),

    archetype: standing.archetype.trim(),

    deckIds: normalizeDeckIds(standing),
  };
}

function sortStandings(
  standings: NormalizedStanding[]
): NormalizedStanding[] {
  return [...standings].sort(
    (a, b) =>
      getRankOrder(a.rank) -
      getRankOrder(b.rank)
  );
}

function buildStandings(
  standings: NormalizedStanding[]
): Prisma.InputJsonValue {
  return sortStandings(standings).map(
    (standing) => ({
      rank: standing.rank,

      player: standing.player,

      archetype: standing.archetype,

      ...(standing.deckIds.length > 0
        ? {
            /**
             * `deckId` se mantiene como primer mazo para que
             * los reportes antiguos y el listado sigan
             * funcionando sin cambios.
             */
            deckId: standing.deckIds[0],

            deckIds: standing.deckIds,
          }
        : {}),
    })
  ) as Prisma.InputJsonValue;
}

function parseDate(value: string) {
  const date = new Date(
    `${value}T12:00:00.000Z`
  );

  if (Number.isNaN(date.getTime())) {
    throw new TournamentError(
      "VALIDATION",
      "The date is not valid",
      [
        {
          path: "date",

          message:
            "Use a valid date (YYYY-MM-DD)",
        },
      ]
    );
  }

  return date;
}

async function ensureDecksExist(
  deckIds: string[]
) {
  if (deckIds.length === 0) {
    return;
  }

  const found = await prisma.deck.findMany({
    where: {
      id: {
        in: deckIds,
      },

      isPublic: true,
    },

    select: {
      id: true,
    },
  });

  const foundIds = new Set(
    found.map((deck) => deck.id)
  );

  const missing = deckIds.filter(
    (id) => !foundIds.has(id)
  );

  if (missing.length === 0) {
    return;
  }

  throw new TournamentError(
    "VALIDATION",
    "One or more linked decks are not public or do not exist",
    missing.slice(0, 10).map((id) => ({
      path: "standings",

      message: `The deck "${id}" is not a public deck`,
    }))
  );
}

async function uniqueTournamentSlug(
  name: string,
  excludeId?: string
) {
  const root = slugifyTournamentName(name);

  let candidate = root;

  let suffix = 2;

  for (;;) {
    const existing =
      await prisma.tournament.findFirst({
        where: {
          slug: candidate,

          ...(excludeId
            ? {
                id: {
                  not: excludeId,
                },
              }
            : {}),
        },

        select: {
          id: true,
        },
      });

    if (!existing) {
      return candidate;
    }

    candidate = `${root}-${suffix}`;

    suffix += 1;
  }
}

function toEditorStanding(
  value: unknown
): TournamentEditorStanding | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  const record = value as Record<
    string,
    unknown
  >;

  const rawRank =
    record.rank ??
    record.placement ??
    record.place;

  let rank: TournamentRankValue = 0;

  if (
    typeof rawRank === "number" &&
    Number.isFinite(rawRank)
  ) {
    rank = Math.max(1, Math.floor(rawRank));
  } else if (typeof rawRank === "string") {
    const cleanRank = rawRank.trim();

    if (!cleanRank) {
      return null;
    }

    rank = /^\d+$/.test(cleanRank)
      ? Math.max(1, Number(cleanRank))
      : cleanRank;
  }

  const player =
    typeof record.player === "string"
      ? record.player
      : "";

  const archetype =
    typeof record.archetype === "string"
      ? record.archetype
      : "";

  if (!rank || rank === "" || !player || !archetype) {
    return null;
  }

  const seen = new Set<string>();

  const deckIds: string[] = [];

  function pushDeckId(value: unknown) {
    if (typeof value !== "string") {
      return;
    }

    const id = value.trim();

    if (!id || seen.has(id)) {
      return;
    }

    seen.add(id);

    deckIds.push(id);
  }

  if (Array.isArray(record.deckIds)) {
    for (const value of record.deckIds) {
      pushDeckId(value);
    }
  }

  // Compatibilidad con torneos publicados solo con `deckId`.
  pushDeckId(record.deckId);

  return {
    rank,

    player,

    archetype,

    deckIds,

    deckId: deckIds[0] ?? "",
  };
}

function parseEditorStandings(
  value: Prisma.JsonValue
): TournamentEditorStanding[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map(toEditorStanding)
    .filter(
      (
        standing
      ): standing is TournamentEditorStanding =>
        standing !== null
    )
    .sort(
      (a, b) =>
        getRankOrder(a.rank) -
        getRankOrder(b.rank)
    );
}

function toEditorData(
  tournament: Tournament
): TournamentEditorData {
  const standings = parseEditorStandings(
    tournament.standings
  );

  return {
    id: tournament.id,

    slug: tournament.slug,

    name: tournament.name,

    organizer: tournament.organizer,

    format: tournament.format,

    rankingMode: getTournamentRankingMode({
      name: tournament.name,
      format: tournament.format,
      standings,
    }),

    playerCount: tournament.playerCount,

    date: tournament.date
      .toISOString()
      .slice(0, 10),

    bannerUrl: tournament.bannerUrl ?? "",

    description: tournament.description ?? "",

    standings,
  };
}

/**
 * Banners ya usados en otros torneos, para reutilizarlos
 * desde el editor sin tener que pegar la URL otra vez.
 */
export async function getTournamentBannerOptions(): Promise<
  string[]
> {
  const rows = await prisma.tournament.findMany({
    where: {
      bannerUrl: {
        not: null,
      },
    },

    select: {
      bannerUrl: true,
    },

    distinct: ["bannerUrl"],

    orderBy: {
      bannerUrl: "asc",
    },
  });

  return rows.flatMap((row) =>
    row.bannerUrl ? [row.bannerUrl] : []
  );
}

export async function getTournamentDeckOptions(): Promise<
  TournamentDeckOption[]
> {
  const decks = await getRecentPublicDecks(100);

  return decks.map((deck) => ({
    id: deck.id,

    name: deck.name,

    slug: deck.slug,

    identifier: deck.identifier,

    author:
      deck.author?.displayName?.trim() ||
      deck.author?.username ||
      null,

    archetype:
      deck.archetype?.name ??
      deck.archetypeName ??
      null,

    playerName: deck.playerName ?? null,

    achievement: deck.achievement ?? "NONE",

    placement: deck.placement ?? null,

    skill: deck.skill ?? null,
  }));
}

export async function getTournamentForEditorBySlug(
  slug: string
): Promise<TournamentEditorData | null> {
  const tournament =
    await prisma.tournament.findUnique({
      where: {
        slug,
      },
    });

  return tournament
    ? toEditorData(tournament)
    : null;
}

export async function getTournamentForEditorById(
  id: string
): Promise<TournamentEditorData | null> {
  const tournament =
    await prisma.tournament.findUnique({
      where: {
        id,
      },
    });

  return tournament
    ? toEditorData(tournament)
    : null;
}

export async function createTournament(
  body: unknown
): Promise<TournamentMutationResult> {
  const input = parseTournamentCreate(body);

  const standings = sortStandings(
    input.standings.map((standing) =>
      normalizeStanding(
        standing,
        input.rankingMode
      )
    )
  );

  await ensureDecksExist(
    standings.flatMap((standing) => standing.deckIds)
  );

  const slug =
    await uniqueTournamentSlug(input.name);

  return prisma.tournament.create({
    data: {
      slug,

      name: input.name,

      organizer: input.organizer,

      format: input.format,

      playerCount: input.playerCount,

      date: parseDate(input.date),

      bannerUrl: input.bannerUrl?.trim() || null,

      description:
        input.description?.trim() || null,

      standings: buildStandings(standings),
    },

    select: {
      id: true,

      slug: true,
    },
  });
}

export async function updateTournament(
  tournamentId: string,
  body: unknown
): Promise<TournamentMutationResult> {
  const patch = parseTournamentUpdate(body);

  const existing =
    await prisma.tournament.findUnique({
      where: {
        id: tournamentId,
      },
    });

  if (!existing) {
    throw new TournamentError(
      "NOT_FOUND",
      "The tournament does not exist"
    );
  }

  const standings = patch.standings
    ? sortStandings(
        patch.standings.map((standing) =>
          normalizeStanding(
            standing,
            patch.rankingMode
          )
        )
      )
    : null;

  if (standings) {
    await ensureDecksExist(
      standings.flatMap(
        (standing) => standing.deckIds
      )
    );
  }

  const name = patch.name ?? existing.name;

  const slug =
    patch.name && patch.name !== existing.name
      ? await uniqueTournamentSlug(
          name,
          existing.id
        )
      : existing.slug;

  return prisma.tournament.update({
    where: {
      id: existing.id,
    },

    data: {
      slug,

      name,

      organizer:
        patch.organizer ?? existing.organizer,

      format: patch.format ?? existing.format,

      playerCount:
        patch.playerCount ?? existing.playerCount,

      date: patch.date
        ? parseDate(patch.date)
        : existing.date,

      bannerUrl:
        patch.bannerUrl === undefined
          ? existing.bannerUrl
          : patch.bannerUrl?.trim() || null,

      description:
        patch.description === undefined
          ? existing.description
          : patch.description?.trim() || null,

      standings: standings
        ? buildStandings(standings)
        : (existing.standings as Prisma.InputJsonValue),
    },

    select: {
      id: true,

      slug: true,
    },
  });
}

export async function deleteTournament(
  tournamentId: string
): Promise<TournamentMutationResult> {
  const existing =
    await prisma.tournament.findUnique({
      where: {
        id: tournamentId,
      },

      select: {
        id: true,

        slug: true,
      },
    });

  if (!existing) {
    throw new TournamentError(
      "NOT_FOUND",
      "The tournament does not exist"
    );
  }

  await prisma.tournament.delete({
    where: {
      id: tournamentId,
    },
  });

  return existing;
}
