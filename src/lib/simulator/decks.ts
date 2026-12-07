import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import { normalizeBanlistStatus } from "@/lib/banlist";

import { normalizeDuelFormat } from "@/lib/duelFormat";

import type {
  SimulatorDeck,
  SimulatorDeckCard,
  SimulatorDeckSummary,
} from "./types";

interface ListSimulatorDecksOptions {
  query?: string;

  format?: "speed" | "rush";

  limit?: number;
}

const deckSummarySelect =
  Prisma.validator<Prisma.DeckSelect>()({
    id: true,

    name: true,

    slug: true,

    identifier: true,

    format: true,

    skill: true,

    playerName: true,

    updatedAt: true,

    archetype: {
      select: {
        name: true,
      },
    },

    author: {
      select: {
        username: true,

        displayName: true,
      },
    },

    cards: {
      where: {
        zone: "main",
      },

      select: {
        quantity: true,
      },
    },
  });

type DeckSummaryRow = Prisma.DeckGetPayload<{
  select: typeof deckSummarySelect;
}>;

function mapDeckSummary(
  deck: DeckSummaryRow
): SimulatorDeckSummary {
  const mainDeckCount = deck.cards.reduce(
    (sum, card) => sum + card.quantity,
    0
  );

  return {
    id: deck.id,

    name: deck.name,

    slug: deck.slug,

    identifier: deck.identifier,

    format: normalizeDuelFormat(deck.format),

    skill: deck.skill,

    archetype: deck.archetype?.name ?? null,

    playerName: deck.playerName,

    authorName:
      deck.playerName ??
      deck.author?.displayName ??
      deck.author?.username ??
      null,

    mainDeckCount,

    updatedAt: deck.updatedAt.toISOString(),
  };
}

/**
 * Lista mazos públicos para el selector del Test Hand.
 * La búsqueda cubre nombre, Skill, arquetipo y jugador.
 */
export async function listSimulatorDecks(
  options: ListSimulatorDecksOptions = {}
): Promise<SimulatorDeckSummary[]> {
  const query = options.query?.trim();

  const limit = Math.min(
    Math.max(options.limit ?? 40, 1),
    100
  );

  const where: Prisma.DeckWhereInput = {
    isPublic: true,
  };

  if (options.format) {
    where.format = options.format;
  }

  if (query) {
    where.OR = [
      {
        name: {
          contains: query,
          mode: "insensitive",
        },
      },
      {
        skill: {
          contains: query,
          mode: "insensitive",
        },
      },
      {
        playerName: {
          contains: query,
          mode: "insensitive",
        },
      },
      {
        archetype: {
          name: {
            contains: query,
            mode: "insensitive",
          },
        },
      },
    ];
  }

  const decks = await prisma.deck.findMany({
    where,

    orderBy: [
      {
        popularity: "desc",
      },
      {
        tournamentResults: "desc",
      },
      {
        updatedAt: "desc",
      },
    ],

    take: limit,

    select: deckSummarySelect,
  });

  return decks.map(mapDeckSummary);
}

const deckDetailSelect =
  Prisma.validator<Prisma.DeckSelect>()({
    id: true,

    name: true,

    slug: true,

    identifier: true,

    format: true,

    skill: true,

    playerName: true,

    updatedAt: true,

    archetype: {
      select: {
        name: true,
      },
    },

    author: {
      select: {
        username: true,

        displayName: true,
      },
    },

    cards: {
      where: {
        zone: "main",
      },

      orderBy: {
        cardId: "asc",
      },

      select: {
        quantity: true,

        card: {
          select: {
            id: true,

            name: true,

            slug: true,

            image: true,

            rarity: true,

            type: true,

            banlistStatus: true,
          },
        },
      },
    },
  });

/**
 * Carga el Main Deck completo de un mazo público. El Extra
 * Deck no participa en la mano inicial y se omite.
 */
export async function getSimulatorDeck(
  deckId: string
): Promise<SimulatorDeck | null> {
  const deck = await prisma.deck.findFirst({
    where: {
      id: deckId,

      isPublic: true,
    },

    select: deckDetailSelect,
  });

  if (!deck) {
    return null;
  }

  const mainDeck: SimulatorDeckCard[] =
    deck.cards.map((deckCard) => ({
      id: deckCard.card.id,

      name: deckCard.card.name,

      slug: deckCard.card.slug,

      image: deckCard.card.image,

      rarity: deckCard.card.rarity,

      type: deckCard.card.type ?? "",

      banlistStatus: normalizeBanlistStatus(
        deckCard.card.banlistStatus
      ),

      quantity: deckCard.quantity,
    }));

  const mainDeckCount = mainDeck.reduce(
    (sum, card) => sum + card.quantity,
    0
  );

  return {
    id: deck.id,

    name: deck.name,

    slug: deck.slug,

    identifier: deck.identifier,

    format: normalizeDuelFormat(deck.format),

    skill: deck.skill,

    archetype: deck.archetype?.name ?? null,

    playerName: deck.playerName,

    authorName:
      deck.playerName ??
      deck.author?.displayName ??
      deck.author?.username ??
      null,

    mainDeckCount,

    updatedAt: deck.updatedAt.toISOString(),

    mainDeck,
  };
}
