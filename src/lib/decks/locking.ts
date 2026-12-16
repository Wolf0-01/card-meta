import { prisma } from "@/lib/prisma";

import { normalizeAchievement } from "./achievements";

export type DeckUserRole =
  | "USER"
  | "EDITOR"
  | "ADMIN";

export const DECK_LOCKED_MESSAGE =
  "This deck is linked to a tournament report and cannot be edited or deleted. Create a new deck instead.";

export function isStaffDeckRole(
  role: string | null | undefined
): boolean {
  const normalized = role?.trim().toUpperCase();

  return (
    normalized === "ADMIN" ||
    normalized === "EDITOR"
  );
}

/**
 * Etiqueta oficial de torneo: el mazo está marcado como
 * `TOURNAMENT` (se muestra como "Tournament Top" en la
 * ficha pública).
 */
export function isTournamentTopDeck(deck: {
  achievement?: string | null;
}): boolean {
  return (
    normalizeAchievement(deck.achievement) ===
    "TOURNAMENT"
  );
}

/**
 * Extrae todos los `Deck.id` referenciados por el JSON de
 * `standings` de un torneo, aceptando tanto el campo
 * moderno `deckIds` como el legacy `deckId`.
 */
export function collectStandingDeckIds(
  standings: unknown
): string[] {
  if (!Array.isArray(standings)) {
    return [];
  }

  const ids = new Set<string>();

  function push(value: unknown) {
    if (typeof value !== "string") {
      return;
    }

    const id = value.trim();

    if (id) {
      ids.add(id);
    }
  }

  for (const entry of standings) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const record = entry as Record<
      string,
      unknown
    >;

    if (Array.isArray(record.deckIds)) {
      for (const value of record.deckIds) {
        push(value);
      }
    }

    push(record.deckId);
  }

  return [...ids];
}

/**
 * Devuelve el conjunto de mazos bloqueados para el rol
 * indicado. ADMIN y EDITOR pueden editar/eliminar siempre,
 * por lo que nunca tienen bloqueos.
 */
export async function getLockedDeckIdsForUser(
  deckIds: string[],
  userRole: string | null | undefined
): Promise<Set<string>> {
  const locked = new Set<string>();

  if (isStaffDeckRole(userRole)) {
    return locked;
  }

  const uniqueIds = [
    ...new Set(
      deckIds
        .map((id) => id.trim())
        .filter(Boolean)
    ),
  ];

  if (uniqueIds.length === 0) {
    return locked;
  }

  const decks = await prisma.deck.findMany({
    where: {
      id: {
        in: uniqueIds,
      },
    },

    select: {
      id: true,
      achievement: true,
    },
  });

  for (const deck of decks) {
    if (isTournamentTopDeck(deck)) {
      locked.add(deck.id);
    }
  }

  const pending = uniqueIds.filter(
    (id) => !locked.has(id)
  );

  if (pending.length === 0) {
    return locked;
  }

  const tournaments =
    await prisma.tournament.findMany({
      select: {
        standings: true,
      },
    });

  const candidates = new Set(pending);

  for (const tournament of tournaments) {
    for (const deckId of collectStandingDeckIds(
      tournament.standings
    )) {
      if (candidates.has(deckId)) {
        locked.add(deckId);
      }
    }
  }

  return locked;
}

/**
 * Un mazo está bloqueado (inmutable) para un USER si está
 * referenciado en los standings de cualquier torneo o si
 * lleva la etiqueta oficial de torneo.
 */
export async function isDeckLockedForUser(
  deckId: string,
  userRole: string | null | undefined
): Promise<boolean> {
  if (isStaffDeckRole(userRole)) {
    return false;
  }

  const trimmedId = deckId?.trim();

  if (!trimmedId) {
    return false;
  }

  const locked = await getLockedDeckIdsForUser(
    [trimmedId],
    userRole
  );

  return locked.has(trimmedId);
}
