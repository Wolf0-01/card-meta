import { cache } from "react";

import type { Prisma } from "@prisma/client";

import { mapPrismaDeck } from "@/lib/mappers/deckMapper";

import { prisma } from "@/lib/prisma";

import {
  formatStandingRank,
  getRankOrder,
  getTournamentRankingMode,
  type TournamentRankingMode,
  type TournamentRankValue,
} from "@/lib/tournaments/rankings";

import type { MetaDeck } from "@/types/meta";

export {
  formatStandingRank,
  formatTournamentPlace,
  formatTournamentRank,
  getRankOrder,
  getTournamentRankingMode,
  hasExplicitGlobalRanking,
  isGlobalRankEventText,
  isGlobalRankingTournament,
  normalizeTournamentRankingMode,
  type TournamentRankingFormatOptions,
  type TournamentRankingMode,
  type TournamentRankingSource,
  type TournamentRankValue,
} from "@/lib/tournaments/rankings";

export type TournamentOrganizer = string;

export interface TournamentStandingSeed {
  /**
   * Número de puesto o etiqueta explícita ya guardada
   * (por ejemplo "Top 8" o "Global Rank: 1").
   */
  rank: TournamentRankValue;

  player: string;

  archetype: string;

  /**
   * Mazos públicos enlazados al puesto, en orden. Los torneos
   * Multi-Deck / Conquest pueden tener varios por jugador.
   */
  deckIds: string[];

  /**
   * Primer Deck.id del puesto. Se conserva por compatibilidad
   * con los reportes publicados antes del soporte Multi-Deck.
   */
  deckId?: string | null;
}

export interface TournamentSignatureCard {
  name: string;

  slug: string;

  ygoproId: number | null;

  image: string | null;
}

export interface TournamentDeckLink {
  name: string;

  slug: string;

  identifier: string;

  href: string;

  author: string | null;

  /**
   * `true` cuando el puesto enlaza exactamente el mazo
   * publicado por el jugador.
   */
  isExactList: boolean;
}

export interface TournamentPlacement {
  /** Valor numérico usado para ordenar y estilizar el puesto. */
  place: number;

  /** Rank original tal como se guardó en el reporte. */
  rank: TournamentRankValue;

  /**
   * Etiqueta pública del puesto según Duel Links Meta:
   * "1st Place", "2nd Place", "Top 4", "Top 8",
   * "Global Rank: 1", etc.
   */
  placeLabel: string;

  player: string;

  archetype: string;

  signatureCard: TournamentSignatureCard | null;

  /** Primer Deck.id público vinculado al puesto, si existe. */
  deckId: string | null;

  /** Todos los Deck.id públicos del puesto, en orden. */
  deckIds: string[];

  /** Primer mazo enlazado, por compatibilidad. */
  deck: TournamentDeckLink | null;

  /** Todos los mazos enlazados del puesto, en orden. */
  decks: TournamentDeckLink[];

  archetypeHref: string;
}

export interface TournamentDeckBreakdownEntry {
  archetype: string;

  /** Número de mazos registrados con este arquetipo. */
  count: number;

  /** Porcentaje sobre el total de mazos del reporte. */
  share: number;
}

export interface TournamentEvent {
  id: string;

  slug: string;

  name: string;

  organizer: TournamentOrganizer;

  date: string;

  players: number;

  format: string;

  /** Estilo de etiquetas del reporte (Top Cut o ranking global). */
  rankingMode: TournamentRankingMode;

  bannerUrl: string | null;

  /** Reglas, etapas o recompensas del torneo. */
  description: string | null;

  placements: TournamentPlacement[];

  champion: TournamentPlacement;

  topCount: number;

  publicListCount: number;
}

export interface TournamentData {
  events: TournamentEvent[];

  totalPlayers: number;

  totalPublicLists: number;

  updatedAt: string;
}

export interface TournamentDeckEntry {
  placement: TournamentPlacement;

  /** Todos los mazos enlazados a este puesto, en orden. */
  decks: MetaDeck[];
}

export interface TournamentDetail
  extends TournamentEvent {
  /** Listas completas del podio con al menos un mazo público. */
  podiumDecks: TournamentDeckEntry[];

  /** Desglose de arquetipos contando todos los mazos registrados. */
  deckBreakdown: TournamentDeckBreakdownEntry[];
}

const tournamentDeckInclude = {
  archetype: true,

  author: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
    },
  },

  cards: {
    include: {
      card: true,
    },
  },
} satisfies Prisma.DeckInclude;

function asRecord(
  value: unknown
): Record<string, unknown> | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  return value as Record<string, unknown>;
}

function parseStanding(
  value: unknown
): TournamentStandingSeed | null {
  const record = asRecord(value);

  if (!record) {
    return null;
  }

  const player =
    typeof record.player === "string"
      ? record.player.trim()
      : "";

  const archetype =
    typeof record.archetype === "string"
      ? record.archetype.trim()
      : "";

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

    if (/^\d+$/.test(cleanRank)) {
      rank = Math.max(1, Number(cleanRank));
    } else {
      // Etiquetas explícitas como "Top 8" o "Global Rank: 1".
      rank = cleanRank;
    }
  }

  if (
    !player ||
    !archetype ||
    rank === 0 ||
    rank === ""
  ) {
    return null;
  }

  const seenDeckIds = new Set<string>();

  const deckIds: string[] = [];

  function pushDeckId(value: unknown) {
    if (typeof value !== "string") {
      return;
    }

    const id = value.trim();

    if (!id || seenDeckIds.has(id)) {
      return;
    }

    seenDeckIds.add(id);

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

    deckId: deckIds[0] ?? null,
  };
}

export function parseTournamentStandings(
  value: Prisma.JsonValue
): TournamentStandingSeed[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map(parseStanding)
    .filter(
      (
        standing
      ): standing is TournamentStandingSeed =>
        standing !== null
    )
    .sort(
      (a, b) =>
        getRankOrder(a.rank) -
        getRankOrder(b.rank)
    );
}

interface PublicDeckRow {
  id: string;

  name: string;

  slug: string;

  identifier: string;

  author: {
    username: string;

    displayName: string | null;
  } | null;
}

function toDeckLink(
  deck: PublicDeckRow
): TournamentDeckLink {
  return {
    name: deck.name,

    slug: deck.slug,

    identifier: deck.identifier,

    href: `/decks/${deck.slug}/${deck.identifier}`,

    author:
      deck.author?.displayName?.trim() ||
      deck.author?.username ||
      null,

    isExactList: true,
  };
}

interface TournamentRow {
  id: string;

  slug: string;

  name: string;

  organizer: string;

  date: Date;

  playerCount: number;

  format: string;

  bannerUrl: string | null;

  description: string | null;
}

function buildTournamentEvent(
  tournament: TournamentRow,
  standings: TournamentStandingSeed[],
  decksById: Map<string, PublicDeckRow>
): TournamentEvent | null {
  const rankingMode =
    getTournamentRankingMode({
      name: tournament.name,
      format: tournament.format,
      standings,
    });

  const placements: TournamentPlacement[] =
    standings.map((standing) => {
      const linkedDecks = standing.deckIds.flatMap(
        (deckId) => {
          const deck = decksById.get(deckId);

          return deck ? [deck] : [];
        }
      );

      const deck = linkedDecks[0] ?? null;

      return {
        place: getRankOrder(standing.rank),

        rank: standing.rank,

        placeLabel: formatStandingRank(
          standing.rank,
          rankingMode
        ),

        player: standing.player,

        archetype: standing.archetype,

        signatureCard: null,

        deckId: deck?.id ?? null,

        deckIds: linkedDecks.map(
          (linkedDeck) => linkedDeck.id
        ),

        deck: deck ? toDeckLink(deck) : null,

        decks: linkedDecks.map(toDeckLink),

        archetypeHref: `/decks?q=${encodeURIComponent(
          standing.archetype
        )}`,
      };
    });

  if (placements.length === 0) {
    return null;
  }

  return {
    id: tournament.id,

    slug: tournament.slug,

    name: tournament.name,

    organizer: tournament.organizer,

    date: tournament.date.toISOString(),

    players: tournament.playerCount,

    format: tournament.format,

    rankingMode,

    bannerUrl: tournament.bannerUrl,

    description: tournament.description,

    placements,

    champion: placements[0],

    topCount: placements.length,

    publicListCount: placements.reduce(
      (total, placement) =>
        total + placement.decks.length,
      0
    ),
  };
}

/**
 * Construye la página de torneos a partir de los resultados
 * reales guardados en PostgreSQL. Cada puesto puede enlazar
 * el Deck.id exacto de un mazo público.
 */
export const getTournamentData = cache(
  async (): Promise<TournamentData> => {
    const tournaments =
      await prisma.tournament.findMany({
        orderBy: {
          date: "desc",
        },
      });

    const standingsBySlug = new Map(
      tournaments.map((tournament) => [
        tournament.slug,

        parseTournamentStandings(
          tournament.standings
        ),
      ])
    );

    const deckIds = Array.from(
      new Set(
        [...standingsBySlug.values()]
          .flatMap((standings) =>
            standings.flatMap(
              (standing) => standing.deckIds
            )
          )
      )
    );

    const decks =
      deckIds.length > 0
        ? await prisma.deck.findMany({
            where: {
              id: {
                in: deckIds,
              },

              isPublic: true,
            },

            select: {
              id: true,

              name: true,

              slug: true,

              identifier: true,

              author: {
                select: {
                  username: true,

                  displayName: true,
                },
              },
            },
          })
        : [];

    const decksById = new Map(
      decks.map((deck) => [deck.id, deck])
    );

    const events: TournamentEvent[] = tournaments
      .map((tournament) =>
        buildTournamentEvent(
          tournament,

          standingsBySlug.get(
            tournament.slug
          ) ?? [],

          decksById
        )
      )
      .filter(
        (
          event
        ): event is TournamentEvent =>
          event !== null
      );

    const uniquePublicDecks = new Set(
      events.flatMap((event) =>
        event.placements.flatMap((placement) =>
          placement.decks.map(
            (deck) => deck.identifier
          )
        )
      )
    );

    return {
      events,

      totalPlayers: events.reduce(
        (total, event) => total + event.players,
        0
      ),

      totalPublicLists: uniquePublicDecks.size,

      updatedAt:
        events[0]?.date ??
        new Date().toISOString(),
    };
  }
);

function resolveDeckArchetype(
  deck: MetaDeck,
  fallback: string
): string {
  const linked =
    deck.archetype?.name?.trim() ||
    deck.archetypeName?.trim() ||
    "";

  if (linked && linked !== "Unknown") {
    return linked;
  }

  return fallback;
}

/**
 * Cuenta todos los mazos registrados en el reporte. Cada mazo
 * enlazado suma una entrada; los puestos sin listas públicas
 * siguen aportando su arquetipo declarado.
 */
function buildDeckBreakdown(
  placements: TournamentPlacement[],
  podiumDecks: TournamentDeckEntry[]
): TournamentDeckBreakdownEntry[] {
  const decksByPlacement = new Map<
    string,
    MetaDeck[]
  >();

  for (const entry of podiumDecks) {
    const key = `${entry.placement.place}\u0000${entry.placement.player}`;

    decksByPlacement.set(key, entry.decks);
  }

  const counts = new Map<string, number>();

  let total = 0;

  function add(archetype: string) {
    const name = archetype.trim();

    if (!name) {
      return;
    }

    counts.set(name, (counts.get(name) ?? 0) + 1);

    total += 1;
  }

  for (const placement of placements) {
    const key = `${placement.place}\u0000${placement.player}`;

    const decks =
      decksByPlacement.get(key) ?? [];

    if (decks.length === 0) {
      add(placement.archetype);

      continue;
    }

    for (const deck of decks) {
      add(
        resolveDeckArchetype(
          deck,
          placement.archetype
        )
      );
    }
  }

  return [...counts.entries()]
    .map(([archetype, count]) => ({
      archetype,

      count,

      share:
        total > 0
          ? Math.round((count / total) * 1000) / 10
          : 0,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.archetype.localeCompare(b.archetype)
    );
}

/**
 * Detalle de un torneo por slug, incluyendo las listas
 * completas del podio que tienen un Deck.id público.
 */
export const getTournamentBySlug = cache(
  async (
    slug: string
  ): Promise<TournamentDetail | null> => {
    const tournament =
      await prisma.tournament.findUnique({
        where: {
          slug,
        },
      });

    if (!tournament) {
      return null;
    }

    const standings = parseTournamentStandings(
      tournament.standings
    );

    const deckIds = Array.from(
      new Set(
        standings.flatMap(
          (standing) => standing.deckIds
        )
      )
    );

    const deckRows =
      deckIds.length > 0
        ? await prisma.deck.findMany({
            where: {
              id: {
                in: deckIds,
              },

              isPublic: true,
            },

            include: tournamentDeckInclude,
          })
        : [];

    const decksById = new Map<
      string,
      PublicDeckRow
    >(
      deckRows.map((deck) => [
        deck.id,
        {
          id: deck.id,
          name: deck.name,
          slug: deck.slug,
          identifier: deck.identifier,
          author: deck.author,
        },
      ])
    );

    const fullDecksById = new Map(
      deckRows.map((deck) => [deck.id, deck])
    );

    const event = buildTournamentEvent(
      tournament,
      standings,
      decksById
    );

    if (!event) {
      return null;
    }

    const podiumDecks: TournamentDeckEntry[] =
      event.placements.flatMap(
        (placement) => {
          const decks = placement.deckIds.flatMap(
            (deckId) => {
              const row =
                fullDecksById.get(deckId);

              return row
                ? [mapPrismaDeck(row)]
                : [];
            }
          );

          return decks.length > 0
            ? [
                {
                  placement,

                  decks,
                },
              ]
            : [];
        }
      );

    return {
      ...event,

      podiumDecks,

      deckBreakdown: buildDeckBreakdown(
        event.placements,
        podiumDecks
      ),
    };
  }
);

export function getTournamentOrganizerLabel(
  organizer: TournamentOrganizer
): string {
  return organizer;
}
