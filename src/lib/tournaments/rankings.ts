/**
 * Convenciones de etiquetas de puesto usadas por Duel Links Meta.
 *
 * - Los torneos de eliminación agrupan por Top Cut:
 *   1st Place, 2nd Place, Top 4, Top 8, Top 16, Top 32...
 * - Los eventos de ranking global (KC Cup, KC Grand,
 *   Goha Rush Festival, GR Festival) muestran el puesto exacto:
 *   "Global Rank: 1", "Global Rank: 2", etc.
 */

export type TournamentRankingMode = "standard" | "global";

export type TournamentRankValue =
  | number
  | string
  | null
  | undefined;

export type TournamentRankingFormatOptions =
  | TournamentRankingMode
  | {
      rankingMode?: TournamentRankingMode | string | null;

      isGlobalRank?: boolean;

      globalRank?: boolean;
    };

export interface TournamentRankingSource {
  name?: string | null;

  format?: string | null;

  rankingMode?: unknown;

  standings?: readonly unknown[] | null;
}

const GLOBAL_EVENT_PATTERNS = [
  /\bkc[\s_-]*cup\b/i,

  /\bkc[\s_-]*grand\b/i,

  /\bgoha[\s_-]*rush[\s_-]*festival\b/i,

  /\bgr[\s_-]*festival\b/i,
];

export function isGlobalRankEventText(
  value: unknown
): boolean {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }

  return GLOBAL_EVENT_PATTERNS.some((pattern) =>
    pattern.test(value)
  );
}

export function normalizeTournamentRankingMode(
  value: unknown
): TournamentRankingMode | null {
  if (typeof value !== "string") {
    return null;
  }

  const key = value.trim().toLowerCase();

  if (!key) {
    return null;
  }

  if (
    key === "global" ||
    key === "global-rank" ||
    key === "global rank" ||
    key === "globalrank" ||
    key.includes("global rank") ||
    key.includes("kc cup") ||
    key.includes("kc grand") ||
    key.includes("goha rush") ||
    key.includes("gr festival")
  ) {
    return "global";
  }

  if (
    key === "standard" ||
    key === "top-cut" ||
    key === "top cut" ||
    key === "standard top cut" ||
    key.includes("standard top cut")
  ) {
    return "standard";
  }

  return null;
}

function readStandingRank(
  value: unknown
): unknown {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    const record = value as Record<
      string,
      unknown
    >;

    return (
      record.rank ??
      record.placement ??
      record.place
    );
  }

  return value;
}

export function hasExplicitGlobalRanking(
  standings: readonly unknown[] | null | undefined
): boolean {
  if (!standings) {
    return false;
  }

  return standings.some((entry) => {
    const rank = readStandingRank(entry);

    return (
      typeof rank === "string" &&
      /^global\s*rank\b/i.test(rank.trim())
    );
  });
}

export function isGlobalRankingTournament(
  source:
    | TournamentRankingSource
    | string
    | null
    | undefined
): boolean {
  if (!source) {
    return false;
  }

  if (typeof source === "string") {
    return isGlobalRankEventText(source);
  }

  if (
    normalizeTournamentRankingMode(
      source.rankingMode
    ) === "global"
  ) {
    return true;
  }

  if (
    isGlobalRankEventText(source.name) ||
    isGlobalRankEventText(source.format)
  ) {
    return true;
  }

  return hasExplicitGlobalRanking(
    source.standings
  );
}

export function getTournamentRankingMode(
  source:
    | TournamentRankingSource
    | string
    | null
    | undefined
): TournamentRankingMode {
  return isGlobalRankingTournament(source)
    ? "global"
    : "standard";
}

/**
 * Valor numérico usado solo para ordenar standings. Las
 * etiquetas explícitas como "Top 8" o "Global Rank: 1" se
 * traducen a su número para conservar el orden del reporte.
 */
export function getRankOrder(
  rank: TournamentRankValue
): number {
  if (
    typeof rank === "number" &&
    Number.isFinite(rank)
  ) {
    return Math.max(1, Math.floor(rank));
  }

  if (typeof rank !== "string") {
    return Number.MAX_SAFE_INTEGER;
  }

  const clean = rank.trim();

  if (!clean) {
    return Number.MAX_SAFE_INTEGER;
  }

  if (/^\d+$/.test(clean)) {
    return Math.max(1, Number(clean));
  }

  const globalMatch = clean.match(
    /^global\s*rank\s*[:#-]?\s*(\d+)/i
  );

  if (globalMatch) {
    return Math.max(1, Number(globalMatch[1]));
  }

  const topMatch = clean.match(
    /^top\s*(\d+)/i
  );

  if (topMatch) {
    return Math.max(1, Number(topMatch[1]));
  }

  const ordinalMatch = clean.match(
    /^(\d+)(?:st|nd|rd|th)?(?:\s+place)?$/i
  );

  if (ordinalMatch) {
    return Math.max(1, Number(ordinalMatch[1]));
  }

  return Number.MAX_SAFE_INTEGER;
}

function formatStandardRank(
  rank: number
): string {
  if (rank === 1) {
    return "1st Place";
  }

  if (rank === 2) {
    return "2nd Place";
  }

  if (rank <= 4) {
    return "Top 4";
  }

  if (rank <= 8) {
    return "Top 8";
  }

  if (rank <= 16) {
    return "Top 16";
  }

  if (rank <= 32) {
    return "Top 32";
  }

  if (rank <= 64) {
    return "Top 64";
  }

  if (rank <= 128) {
    return "Top 128";
  }

  if (rank <= 256) {
    return "Top 256";
  }

  return `Top ${rank}`;
}

function resolveRankingMode(
  options?: TournamentRankingFormatOptions
): TournamentRankingMode {
  if (typeof options === "string") {
    return (
      normalizeTournamentRankingMode(options) ??
      "standard"
    );
  }

  if (options && typeof options === "object") {
    if (
      options.isGlobalRank ||
      options.globalRank
    ) {
      return "global";
    }

    return (
      normalizeTournamentRankingMode(
        options.rankingMode
      ) ?? "standard"
    );
  }

  return "standard";
}

function formatNumericRank(
  rank: number,
  mode: TournamentRankingMode
): string {
  const normalized = Math.max(
    1,
    Math.floor(rank)
  );

  return mode === "global"
    ? `Global Rank: ${normalized}`
    : formatStandardRank(normalized);
}

/**
 * Formatea el `rank` de un standing según la convención de
 * Duel Links Meta. Si el rank ya es texto explícito (por
 * ejemplo "Top 8" o "Global Rank: 1") se respeta tal cual.
 */
export function formatStandingRank(
  rank: TournamentRankValue,
  options?: TournamentRankingFormatOptions
): string {
  const mode = resolveRankingMode(options);

  if (
    typeof rank === "number" &&
    Number.isFinite(rank)
  ) {
    return formatNumericRank(rank, mode);
  }

  if (typeof rank === "string") {
    const clean = rank.trim();

    if (!clean) {
      return "";
    }

    if (/^\d+$/.test(clean)) {
      return formatNumericRank(
        Number(clean),
        mode
      );
    }

    // Etiqueta explícita: "Top 8", "Global Rank: 1", etc.
    return clean;
  }

  return "";
}

export function formatTournamentRank(
  rank: TournamentRankValue,
  options?: TournamentRankingFormatOptions
): string {
  return formatStandingRank(rank, options);
}

export const formatTournamentPlace =
  formatStandingRank;
