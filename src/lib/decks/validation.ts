import { z } from "zod";

import type { DuelFormat } from "@/lib/duelFormat";

import {
  BANLIST_GROUP_STATUSES,
  describeBanlistGroupLimit,
  getBanlistLabel,
  getBanlistMaxCopies,
  type BanlistStatus,
} from "@/lib/banlist";

import type { DeckZone } from "@/types/deck";

import {
  DeckError,
  type DeckIssue,
} from "./errors";

import { DECK_RULES } from "./rules";

import {
  DECK_ACHIEVEMENTS,
  DECK_PLACEMENTS,
  normalizePlacement,
  type DeckPlacement,
} from "./achievements";

export { DECK_RULES };


export const deckZoneSchema = z.enum([
  "main",
  "extra",
]);

export const deckCardInputSchema = z.object({
  id: z.coerce
    .number()
    .int("The card id must be an integer")
    .positive("The card id is not valid"),

  quantity: z.coerce
    .number()
    .int("The quantity must be an integer")
    .min(1, "The minimum quantity is 1")
    .max(
      DECK_RULES.maxCopies,
      `You cannot use more than ${DECK_RULES.maxCopies} copies of a card`
    )
    .optional(),

  zone: deckZoneSchema.optional(),
});

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === "http:" ||
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
}

const deckFields = {
  name: z
    .string()
    .trim()
    .min(1, "The deck needs a name")
    .max(80, "The name cannot exceed 80 characters"),

  description: z
    .string()
    .trim()
    .max(
      500,
      "The description cannot exceed 500 characters"
    )
    .nullable()
    .optional(),

  skill: z
    .string()
    .trim()
    .max(
      120,
      "The skill cannot exceed 120 characters"
    )
    .nullable()
    .optional(),

  format: z
    .string()
    .trim()
    .min(1, "The format cannot be empty")
    .max(
      40,
      "The format cannot exceed 40 characters"
    )
    .optional(),

  archetypeId: z
    .string()
    .trim()
    .min(1, "The archetype is not valid")
    .max(64, "The archetype is not valid")
    .nullable()
    .optional(),

  archetypeName: z
    .string()
    .trim()
    .max(
      80,
      "The archetype cannot exceed 80 characters"
    )
    .nullable()
    .optional(),

  isPublic: z.boolean().optional(),

  /**
   * Modo No limits: permite hasta 3 copias de cualquier
   * carta ignorando Forbidden / Limited de la banlist.
   */
  noLimits: z.boolean().optional(),

  achievement: z
    .enum(DECK_ACHIEVEMENTS)
    .optional(),

  placement: z
    .string()
    .trim()
    .refine(
      (value) =>
        (
          DECK_PLACEMENTS as readonly string[]
        ).includes(value) ||
        normalizePlacement(value) !== null,
      {
        message: "The placement is not valid",
      }
    )
    .transform(
      (value) =>
        (normalizePlacement(value) ??
          value) as DeckPlacement
    )
    .nullable()
    .optional(),

  playerName: z
    .string()
    .trim()
    .max(
      80,
      "The player name cannot exceed 80 characters"
    )
    .nullable()
    .optional(),

  notes: z
    .string()
    .trim()
    .max(
      280,
      "The notes cannot exceed 280 characters"
    )
    .nullable()
    .optional(),

  proofUrl: z
    .string()
    .trim()
    .max(
      2048,
      "The proof URL is too long"
    )
    .nullable()
    .optional()
    .refine(
      (value) =>
        !value || isHttpUrl(value),
      "The proof URL must start with http:// or https://"
    ),

  cards: z
    .array(deckCardInputSchema)
    .max(
      400,
      "The deck contains too many card entries"
    )
    .optional(),
} as const;

export const deckCreateSchema = z.object(deckFields);

export const deckUpdateSchema = z
  .object(deckFields)
  .partial();

export type DeckCreateInput = z.infer<
  typeof deckCreateSchema
>;

export type DeckUpdateInput = z.infer<
  typeof deckUpdateSchema
>;

export interface NormalizedDeckCard {
  cardId: number;
  quantity: number;
  zone: DeckZone;

  /** Nombre resuelto desde la base de datos (para avisos). */
  name?: string | null;

  /** Estado de banlist resuelto desde la base de datos. */
  banlistStatus?: BanlistStatus | null;

  /** `false` para cartas anunciadas que aún no se lanzan. */
  isReleased?: boolean;
}

export interface DeckCounts {
  main: number;
  extra: number;
  total: number;
}

function toIssues(error: z.ZodError): DeckIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join(".") || "body",

    message: issue.message,
  }));
}

export function parseDeckCreate(body: unknown) {
  const parsed =
    deckCreateSchema.safeParse(body);

  if (!parsed.success) {
    throw new DeckError(
      "VALIDATION",
      "Check the deck data",
      toIssues(parsed.error)
    );
  }

  return parsed.data;
}

export function parseDeckUpdate(body: unknown) {
  const parsed =
    deckUpdateSchema.safeParse(body);

  if (!parsed.success) {
    throw new DeckError(
      "VALIDATION",
      "Check the deck data",
      toIssues(parsed.error)
    );
  }

  return parsed.data;
}

export function normalizeDeckCards(
  cards: z.infer<typeof deckCardInputSchema>[]
): NormalizedDeckCard[] {
  const map = new Map<
    string,
    NormalizedDeckCard
  >();

  for (const card of cards) {
    const zone = card.zone ?? "main";

    const quantity = card.quantity ?? 1;

    const key = `${card.id}:${zone}`;

    const current = map.get(key);

    if (current) {
      current.quantity += quantity;
    } else {
      map.set(key, {
        cardId: card.id,
        quantity,
        zone,
      });
    }
  }

  return [...map.values()];
}

export function countDeckCards(
  cards: {
    quantity: number;
    zone: DeckZone;
  }[]
): DeckCounts {
  const counts: DeckCounts = {
    main: 0,
    extra: 0,
    total: 0,
  };

  for (const card of cards) {
    counts[card.zone] += card.quantity;

    counts.total += card.quantity;
  }

  return counts;
}

function getDeckCardIdentity(
  card: NormalizedDeckCard
): string {
  const name =
    typeof card.name === "string"
      ? card.name
          .trim()
          .toLowerCase()
          .replace(/\s+/g, " ")
      : "";

  return name
    ? `name:${name}`
    : `id:${card.cardId}`;
}

export function validateDeckCards(
  cards: NormalizedDeckCard[],
  isPublic: boolean,
  format: DuelFormat = "speed",
  noLimits = false
): DeckCounts {
  const issues: DeckIssue[] = [];

  const counts = countDeckCards(cards);

  const copiesByCard = new Map<
    string,
    number
  >();

  const statusByCard = new Map<
    string,
    BanlistStatus | null
  >();

  const nameByCard = new Map<
    string,
    string | null
  >();

  const releasedByCard = new Map<
    string,
    boolean
  >();

  const idByCard = new Map<
    string,
    number
  >();

  const statusesWithCardIssue = new Set<
    BanlistStatus
  >();

  for (const card of cards) {
    const key = getDeckCardIdentity(card);

    copiesByCard.set(
      key,
      (copiesByCard.get(key) ?? 0) +
        card.quantity
    );

    if (!statusByCard.has(key)) {
      statusByCard.set(
        key,
        card.banlistStatus ?? null
      );
    }

    if (!nameByCard.has(key)) {
      nameByCard.set(
        key,
        card.name ?? null
      );
    }

    if (!releasedByCard.has(key)) {
      releasedByCard.set(
        key,
        card.isReleased !== false
      );
    }

    if (!idByCard.has(key)) {
      idByCard.set(key, card.cardId);
    }
  }

  for (const [
    key,
    copies,
  ] of copiesByCard) {
    const status =
      statusByCard.get(key) ?? null;

    const name =
      nameByCard.get(key) ?? null;

    const label = name
      ? `"${name}"`
      : `#${idByCard.get(key)}`;

    if (
      isPublic &&
      releasedByCard.get(key) === false
    ) {
      issues.push({
        path: "cards",

        message: `The card ${label} has not been released in Duel Links yet and cannot be used in published decks`,
      });
    }

    const maxCopies = noLimits
      ? DECK_RULES.maxCopies
      : getBanlistMaxCopies(status);

    if (maxCopies === 0) {
      issues.push({
        path: "cards",

        message: `The card ${label} is Forbidden in Duel Links`,
      });

      if (status) {
        statusesWithCardIssue.add(status);
      }

      continue;
    }

    if (copies > maxCopies) {
      issues.push({
        path: "cards",

        message: status
          ? `You cannot use more than ${maxCopies} ${
              maxCopies === 1
                ? "copy"
                : "copies"
            } of card ${label} (${getBanlistLabel(
              status
            )})`
          : `You cannot use more than ${maxCopies} copies of card ${label} (current: ${copies})`,
      });

      if (status) {
        statusesWithCardIssue.add(status);
      }
    }
  }

  /*
   * Cupo global por grupo de la banlist: todas las cartas
   * de un mismo grupo suman entre Main y Extra. El modo No
   * limits omite estas restricciones.
   */
  if (!noLimits) {
    const groupTotals = new Map<
      BanlistStatus,
      number
    >();

    for (const card of cards) {
      const status =
        card.banlistStatus ?? null;

      if (!status) {
        continue;
      }

      groupTotals.set(
        status,
        (groupTotals.get(status) ?? 0) +
          card.quantity
      );
    }

    for (const status of BANLIST_GROUP_STATUSES) {
      if (
        status === "forbidden" ||
        statusesWithCardIssue.has(status)
      ) {
        continue;
      }

      const groupTotal =
        groupTotals.get(status) ?? 0;

      const maxCopies =
        getBanlistMaxCopies(status);

      if (groupTotal > maxCopies) {
        issues.push({
          path: "cards",

          message: `${describeBanlistGroupLimit(
            status
          )} (current: ${groupTotal})`,
        });
      }
    }
  }

  if (counts.main > DECK_RULES.mainMax) {
    issues.push({
      path: "cards",

      message: `The Main Deck cannot exceed ${DECK_RULES.mainMax} cards (current: ${counts.main})`,
    });
  }

  if (counts.extra > DECK_RULES.extraMax) {
    issues.push({
      path: "cards",

      message: `The Extra Deck cannot exceed ${DECK_RULES.extraMax} cards (current: ${counts.extra})`,
    });
  }

  if (
    isPublic &&
    counts.main < DECK_RULES.mainMin
  ) {
    issues.push({
      path: "cards",

      message: `The Main Deck needs at least ${DECK_RULES.mainMin} cards to be published (current: ${counts.main})`,
    });
  }

  if (issues.length > 0) {
    throw new DeckError(
      "VALIDATION",
      "The deck does not meet the rules",
      issues
    );
  }

  return counts;
}

