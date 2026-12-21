import type { Card as PrismaCard } from "@prisma/client";

import { normalizeDuelFormat } from "@/lib/duelFormat";

import { normalizeBanlistStatus } from "@/lib/banlist";

import type {
  Card,
  CardObtainEntry,
  LinkMarker,
} from "@/types/card";

import type {
  CardPreviewData,
} from "@/types/CardPreviewData";

// ======================================
// Helpers
// ======================================

function normalizeObtain(
  value: unknown
): CardObtainEntry[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const entries: CardObtainEntry[] = [];

  for (const item of value) {
    if (
      !item ||
      typeof item !== "object"
    ) {
      continue;
    }

    const record = item as Record<
      string,
      unknown
    >;

    const name =
      typeof record.name === "string"
        ? record.name.trim()
        : "";

    if (!name) {
      continue;
    }

    const rawType =
      typeof record.type === "string"
        ? record.type.trim()
        : "";

    const rawCategory =
      typeof record.category === "string"
        ? record.category.trim()
        : "";

    const rawSubSource =
      typeof record.subSource === "string"
        ? record.subSource.trim()
        : "";

    /*
     * Compatibilidad con filas antiguas, donde `type`
     * guardaba la categoría (characters/sets/otherSources)
     * en lugar del tipo real de la fuente.
     */
    const category =
      rawCategory ||
      (rawType === "characters" ||
      rawType === "sets" ||
      rawType === "otherSources"
        ? rawType
        : "");

    entries.push({
      name,

      type:
        rawType &&
        rawType !== category
          ? rawType
          : null,

      category: category || null,

      subSource:
        rawSubSource || null,

      amount:
        typeof record.amount === "number"
          ? record.amount
          : null,
    });
  }

  return entries.length > 0
    ? entries
    : null;
}

// ======================================
// Prisma Card -> Card
// ======================================

export function mapPrismaCard(
  card: PrismaCard
): Card {
  return {
    ...card,

    format: normalizeDuelFormat(card.format),

    type: card.type ?? "",

    banlistStatus: normalizeBanlistStatus(
      card.banlistStatus
    ),

    linkMarkers: Array.isArray(card.linkMarkers)
      ? (card.linkMarkers as LinkMarker[])
      : null,

    obtain: normalizeObtain(card.obtain),
  };
}

// ======================================
// Prisma Preview -> CardPreviewData
// ======================================

export function mapPrismaCardPreview(
  card: Omit<
    CardPreviewData,
    "linkMarkers" | "format" | "banlistStatus"
  > & {
    format: string;

    linkMarkers: unknown;

    banlistStatus?: unknown;
  }
): CardPreviewData {
  return {
    ...card,

    format: normalizeDuelFormat(card.format),

    isReleased: card.isReleased ?? true,

    banlistStatus: normalizeBanlistStatus(
      card.banlistStatus
    ),

    linkMarkers: Array.isArray(card.linkMarkers)
      ? (card.linkMarkers as LinkMarker[])
      : null,
  };
}
