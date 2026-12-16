import type { Prisma } from "@prisma/client";

export const DECK_TIMEFRAMES = [
  "30d",
  "90d",
  "all",
] as const;

export type DeckTimeframe =
  (typeof DECK_TIMEFRAMES)[number];

export const DEFAULT_DECK_TIMEFRAME: DeckTimeframe =
  "30d";

const TIMEFRAME_DAYS: Record<
  Exclude<DeckTimeframe, "all">,
  number
> = {
  "30d": 30,
  "90d": 90,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Normaliza el parámetro `timeframe` de `/decks`.
 * Cualquier valor desconocido o vacío cae en el
 * catálogo vigente por defecto (últimos 30 días).
 */
export function normalizeDeckTimeframe(
  value: unknown
): DeckTimeframe {
  if (typeof value !== "string") {
    return DEFAULT_DECK_TIMEFRAME;
  }

  const clean = value.trim().toLowerCase();

  if (
    (DECK_TIMEFRAMES as readonly string[]).includes(
      clean
    )
  ) {
    return clean as DeckTimeframe;
  }

  return DEFAULT_DECK_TIMEFRAME;
}

/**
 * Fecha mínima de creación para el filtro de vigencia.
 * Devuelve `null` para `all` (sin límite temporal).
 */
export function getDeckTimeframeCutoff(
  timeframe: DeckTimeframe,
  now: Date = new Date()
): Date | null {
  if (timeframe === "all") {
    return null;
  }

  return new Date(
    now.getTime() -
      TIMEFRAME_DAYS[timeframe] * DAY_MS
  );
}

/**
 * Condición Prisma lista para combinar en el `where` del
 * catálogo público. No borra datos: solo oculta del
 * listado los mazos fuera de la ventana elegida.
 */
export function buildDeckTimeframeWhere(
  timeframe: DeckTimeframe,
  now: Date = new Date()
): Prisma.DeckWhereInput {
  const cutoff = getDeckTimeframeCutoff(
    timeframe,
    now
  );

  if (!cutoff) {
    return {};
  }

  return {
    createdAt: {
      gte: cutoff,
    },
  };
}

export function getDeckTimeframeLabel(
  timeframe: DeckTimeframe
): string {
  switch (timeframe) {
    case "90d":
      return "Last 90 Days";

    case "all":
      return "All Time";

    default:
      return "Last 30 Days";
  }
}
