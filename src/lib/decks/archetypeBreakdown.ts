import type { DeckCardInfo } from "@/types/deck";
import type { MetaDeck } from "@/types/meta";

export const NO_SKILL_LABEL = "No Skill";

const CORE_INCLUSION_THRESHOLD = 50;

const MAIN_TECH_LIMIT = 12;

const EXTRA_TECH_LIMIT = 8;

/**
 * Sufijos que algunas fuentes añaden a las variantes ALT de
 * una carta. Se eliminan para agrupar el arte base y sus
 * variantes bajo la misma entrada del Breakdown.
 */
const ALT_SUFFIX_PATTERN =
  /\s*(?:\((?:alt(?:ernate)?(?:\s*art)?|art)\)|\[(?:alt(?:ernate)?(?:\s*art)?|art)\]|[-\u2013\u2014]\s*alt(?:ernate)?(?:\s*art)?)\s*$/i;

export type ArchetypeBreakdownZone = "main" | "extra";

export interface ArchetypeBreakdownCopyBreakdown {
  /** Porcentaje de mazos que juegan exactamente 1 copia. */
  rate1x: number;

  /** Porcentaje de mazos que juegan exactamente 2 copias. */
  rate2x: number;

  /** Porcentaje de mazos que juegan 3 o más copias. */
  rate3x: number;

  /** Media de copias en los mazos que incluyen la carta. */
  averageCopies: number;
}

export interface ArchetypeBreakdownCard {
  /** Carta principal (arte base) usada para imagen, slug y tooltip. */
  card: DeckCardInfo;

  zone: ArchetypeBreakdownZone;

  /** Número de mazos distintos que incluyen al menos una copia. */
  deckInclusionCount: number;

  /** Porcentaje de mazos que incluyen la carta. */
  inclusionRate: number;

  /** Cantidad modal: 1x, 2x o 3x. */
  recommendedCopies: number;

  copyBreakdown: ArchetypeBreakdownCopyBreakdown;
}

export interface ArchetypeBreakdownSkill {
  name: string;

  /** Número de mazos que usan la Skill. */
  count: number;

  /** Porcentaje sobre el total de mazos analizados. */
  percentage: number;
}

export interface ArchetypeBreakdownStats {
  totalDecks: number;

  averageMainDeckSize: number;

  /** Media de inclusión de las Core Cards. */
  coreEngineStability: number;

  mostPlayedSkill: ArchetypeBreakdownSkill | null;

  skills: ArchetypeBreakdownSkill[];

  coreCards: ArchetypeBreakdownCard[];

  mainTechCards: ArchetypeBreakdownCard[];

  extraTechCards: ArchetypeBreakdownCard[];
}

export interface ArchetypeBreakdown
  extends ArchetypeBreakdownStats {
  archetype: string;

  /** Mazo destacado para el bloque Sample Deck. */
  sampleDeck: MetaDeck | null;
}

interface CardAccumulator {
  card: DeckCardInfo;

  zone: ArchetypeBreakdownZone;

  deckCount: number;

  /** Índice 0 = 1x, índice 1 = 2x, índice 2 = 3x. */
  copyCounts: [number, number, number];

  totalCopies: number;
}

interface DeckCardQuantity {
  card: DeckCardInfo;

  zone: ArchetypeBreakdownZone;

  quantity: number;
}

function toPercentage(
  count: number,
  total: number
): number {
  if (total <= 0) {
    return 0;
  }

  return Math.round((count / total) * 100);
}

function roundAverage(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Normaliza el nombre para unir arte base y variantes ALT sin
 * mezclar cartas distintas.
 */
export function normalizeBreakdownCardName(
  name: string
): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(ALT_SUFFIX_PATTERN, "")
    .trim();
}

function isAltArtName(name: string): boolean {
  return ALT_SUFFIX_PATTERN.test(name.trim());
}

function cardPriority(
  card: DeckCardInfo
): number {
  let score = 0;

  if (!isAltArtName(card.name)) {
    score += 8;
  }

  if (card.image) {
    score += 4;
  }

  if (card.rarity) {
    score += 2;
  }

  if (card.slug) {
    score += 1;
  }

  return score;
}

/**
 * Conserva la carta base por encima de una variante ALT. En
 * caso de empate se prefiere el id más bajo para que el
 * resultado sea estable entre peticiones.
 */
function pickPrimaryCard(
  current: DeckCardInfo,
  candidate: DeckCardInfo
): DeckCardInfo {
  const currentScore = cardPriority(current);

  const candidateScore = cardPriority(candidate);

  if (candidateScore > currentScore) {
    return candidate;
  }

  if (candidateScore < currentScore) {
    return current;
  }

  return candidate.id < current.id
    ? candidate
    : current;
}

function pickRecommendedCopies(
  copyCounts: [number, number, number]
): number {
  let best = 1;

  let bestCount = -1;

  for (
    let index = 0;
    index < copyCounts.length;
    index += 1
  ) {
    const count = copyCounts[index];

    if (
      count > bestCount ||
      (count === bestCount && index + 1 > best)
    ) {
      best = index + 1;

      bestCount = count;
    }
  }

  return best;
}

function toBreakdownCard(
  accumulator: CardAccumulator,
  totalDecks: number
): ArchetypeBreakdownCard {
  const {
    card,
    zone,
    deckCount,
    copyCounts,
    totalCopies,
  } = accumulator;

  return {
    card,

    zone,

    deckInclusionCount: deckCount,

    inclusionRate: toPercentage(
      deckCount,
      totalDecks
    ),

    recommendedCopies:
      pickRecommendedCopies(copyCounts),

    copyBreakdown: {
      rate1x: toPercentage(
        copyCounts[0],
        totalDecks
      ),

      rate2x: toPercentage(
        copyCounts[1],
        totalDecks
      ),

      rate3x: toPercentage(
        copyCounts[2],
        totalDecks
      ),

      averageCopies:
        deckCount > 0
          ? roundAverage(
              totalCopies / deckCount
            )
          : 0,
    },
  };
}

function compareBreakdownCards(
  a: ArchetypeBreakdownCard,
  b: ArchetypeBreakdownCard
): number {
  return (
    b.inclusionRate - a.inclusionRate ||
    b.copyBreakdown.averageCopies -
      a.copyBreakdown.averageCopies ||
    a.card.name.localeCompare(b.card.name)
  );
}

function collectSkills(
  skillCounts: Map<string, number>,
  totalDecks: number
): {
  skills: ArchetypeBreakdownSkill[];
  mostPlayedSkill: ArchetypeBreakdownSkill | null;
} {
  const entries: ArchetypeBreakdownSkill[] = [
    ...skillCounts.entries(),
  ].map(([name, count]) => ({
    name,

    count,

    percentage: toPercentage(count, totalDecks),
  }));

  const namedSkills = entries
    .filter((skill) => skill.name !== NO_SKILL_LABEL)
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.name.localeCompare(b.name)
    );

  const noSkill = entries.find(
    (skill) => skill.name === NO_SKILL_LABEL
  );

  return {
    skills: noSkill
      ? [...namedSkills, noSkill]
      : namedSkills,

    mostPlayedSkill:
      namedSkills[0] ?? noSkill ?? null,
  };
}

/**
 * Calcula el desglose completo de un arquetipo a partir de los
 * mazos ya cargados. Es una función pura: no divide por cero y
 * devuelve estructuras vacías cuando no hay mazos.
 */
export function buildArchetypeBreakdownStats(
  decks: MetaDeck[]
): ArchetypeBreakdownStats {
  const totalDecks = decks.length;

  if (totalDecks === 0) {
    return {
      totalDecks: 0,

      averageMainDeckSize: 0,

      coreEngineStability: 0,

      mostPlayedSkill: null,

      skills: [],

      coreCards: [],

      mainTechCards: [],

      extraTechCards: [],
    };
  }

  const cardStats = new Map<string, CardAccumulator>();

  const skillCounts = new Map<string, number>();

  let mainDeckTotal = 0;

  for (const deck of decks) {
    const skill =
      deck.skill?.trim() || NO_SKILL_LABEL;

    skillCounts.set(
      skill,
      (skillCounts.get(skill) ?? 0) + 1
    );

    const quantities = new Map<string, DeckCardQuantity>();

    let mainDeckSize = 0;

    for (const deckCard of deck.cards) {
      const zone: ArchetypeBreakdownZone | null =
        deckCard.zone === "main"
          ? "main"
          : deckCard.zone === "extra"
            ? "extra"
            : null;

      if (!zone) {
        continue;
      }

      const quantity = Math.max(
        0,
        Math.floor(Number(deckCard.quantity) || 0)
      );

      if (quantity === 0) {
        continue;
      }

      if (zone === "main") {
        mainDeckSize += quantity;
      }

      const key = `${zone}:${normalizeBreakdownCardName(
        deckCard.card.name
      )}`;

      const current = quantities.get(key);

      if (current) {
        current.quantity += quantity;

        current.card = pickPrimaryCard(
          current.card,
          deckCard.card
        );
      } else {
        quantities.set(key, {
          card: deckCard.card,

          zone,

          quantity,
        });
      }
    }

    mainDeckTotal += mainDeckSize;

    for (const [key, entry] of quantities) {
      const current = cardStats.get(key);

      if (current) {
        current.deckCount += 1;

        current.totalCopies += entry.quantity;

        current.card = pickPrimaryCard(
          current.card,
          entry.card
        );
      } else {
        cardStats.set(key, {
          card: entry.card,

          zone: entry.zone,

          deckCount: 1,

          copyCounts: [0, 0, 0],

          totalCopies: entry.quantity,
        });
      }

      const accumulator = cardStats.get(key);

      if (!accumulator) {
        continue;
      }

      const bucket = Math.min(
        Math.max(entry.quantity, 1),
        3
      );

      accumulator.copyCounts[bucket - 1] += 1;
    }
  }

  const allCards = [...cardStats.values()]
    .map((accumulator) =>
      toBreakdownCard(accumulator, totalDecks)
    )
    .sort(compareBreakdownCards);

  const coreCards = allCards.filter(
    (card) =>
      card.inclusionRate >=
      CORE_INCLUSION_THRESHOLD
  );

  const mainTechCards = allCards
    .filter(
      (card) =>
        card.zone === "main" &&
        card.inclusionRate <
          CORE_INCLUSION_THRESHOLD
    )
    .slice(0, MAIN_TECH_LIMIT);

  const extraTechCards = allCards
    .filter(
      (card) =>
        card.zone === "extra" &&
        card.inclusionRate <
          CORE_INCLUSION_THRESHOLD
    )
    .slice(0, EXTRA_TECH_LIMIT);

  const { skills, mostPlayedSkill } =
    collectSkills(skillCounts, totalDecks);

  const coreEngineStability =
    coreCards.length > 0
      ? Math.round(
          coreCards.reduce(
            (total, card) =>
              total + card.inclusionRate,
            0
          ) / coreCards.length
        )
      : 0;

  return {
    totalDecks,

    averageMainDeckSize: Math.round(
      mainDeckTotal / totalDecks
    ),

    coreEngineStability,

    mostPlayedSkill,

    skills,

    coreCards,

    mainTechCards,

    extraTechCards,
  };
}
