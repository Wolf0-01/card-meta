import {
  normalizeDuelFormat,
} from "@/lib/duelFormat";

import {
  normalizeRarity,
  type CardRarity,
} from "@/components/cards/cardRarity";

/**
 * Orden oficial de rarezas en Duel Links:
 * UR → SR → R → N.
 */
const RARITY_RANK: Record<CardRarity, number> = {
  UR: 0,
  SR: 1,
  R: 2,
  N: 3,
};

interface RaritySortableCard {
  card: {
    name: string;

    rarity: string | null;
  };
}

export type DeckCardTypeGroup =
  | "monsters"
  | "spells"
  | "traps"
  | "other";

/** Clasifica una carta por su tipo para ordenar la grilla. */
export function getDeckCardTypeGroup(
  type: string | null | undefined
): DeckCardTypeGroup {
  const normalized = (type ?? "").toLowerCase();

  if (normalized.includes("monster")) {
    return "monsters";
  }

  if (normalized.includes("spell")) {
    return "spells";
  }

  if (normalized.includes("trap")) {
    return "traps";
  }

  return "other";
}

interface DeckSortableCard {
  quantity?: number;

  zone?: string | null;

  card: {
    name: string;

    rarity: string | null;

    type: string | null;

    race?: string | null;

    frameType?: string | null;

    level?: number | null;

    linkRating?: number | null;

    attack?: number | null;

    description?: string | null;

    legend?: boolean | null;

    banlist?: string | null;

    banlistStatus?: string | null;

    format?: string | null;
  };
}

export interface SortDeckCardsOptions {
  /** Formato del mazo: "rush" aplica el orden de Rush Duel. */
  format?: string | null;
}

/** Devuelve la posición de una rareza dentro del orden UR → N. */
export function getRarityRank(
  rarity: string | null | undefined
): number {
  return RARITY_RANK[normalizeRarity(rarity)];
}

/**
 * Bloques del Extra Deck en el orden oficial:
 * Fusion → Synchro → Xyz → Link.
 */
const EXTRA_DECK_BLOCK_ORDER = [
  "fusion",
  "synchro",
  "xyz",
  "link",
] as const;

/**
 * Devuelve el bloque del Extra Deck. Los monstruos se
 * separan por su marco: Fusion → Synchro → Xyz → Link.
 */
function getExtraDeckBlockRank(
  card: DeckSortableCard
): number {
  const frame = (
    card.card.frameType ?? ""
  ).toLowerCase();

  const type = (card.card.type ?? "").toLowerCase();

  const frameAndType = `${frame} ${type}`;

  return EXTRA_DECK_BLOCK_ORDER.findIndex((block) =>
    frameAndType.includes(block)
  );
}

/**
 * Bloque principal del mazo:
 *
 * - Main Deck: Monsters → Spells → Traps.
 * - Extra Deck: Fusion → Synchro → Xyz → Link.
 */
function getDeckBlockRank(
  card: DeckSortableCard
): number {
  if ((card.zone ?? "main") === "extra") {
    const extraIndex = getExtraDeckBlockRank(card);

    return extraIndex === -1 ? 4 : extraIndex;
  }

  switch (getDeckCardTypeGroup(card.card.type)) {
    case "monsters":
      return 0;

    case "spells":
      return 10;

    case "traps":
      return 20;

    default:
      return 30;
  }
}

/**
 * Subtipo oficial de los monstruos del Main Deck:
 * Ritual → Effect → Normal.
 *
 * Duel Links Meta no separa las Mágicas ni las Trampas por
 * subtipo: dentro de cada bloque pasan directo a rareza,
 * copias y nombre. El Extra Deck ya queda separado por su
 * bloque (Fusion → Synchro → Xyz → Link).
 */
function getDeckSubtypeRank(
  card: DeckSortableCard
): number {
  if ((card.zone ?? "main") === "extra") {
    return 0;
  }

  if (
    getDeckCardTypeGroup(card.card.type) !==
    "monsters"
  ) {
    return 0;
  }

  const type = (
    card.card.type ?? ""
  ).toLowerCase();

  if (type.includes("ritual")) {
    return 0;
  }

  if (type.includes("effect")) {
    return 1;
  }

  if (type.includes("normal")) {
    return 2;
  }

  return 3;
}

/** 0 para el Main Deck y 1 para el Extra Deck. */
function getZoneRank(card: DeckSortableCard): number {
  return (card.zone ?? "main") === "extra" ? 1 : 0;
}

/**
 * Nivel, Rango o Link de la carta. Los Xyz guardan su
 * Rango en `level`, mientras que los Link usan
 * `linkRating`; ambos comparten la misma jerarquía.
 */
function getCardLevel(card: DeckSortableCard): number {
  return Math.max(
    card.card.level ?? 0,
    card.card.linkRating ?? 0
  );
}

/**
 * Compara dos cartas de mazo por rareza y, como desempate
 * estable, por nombre. No muta la colección original.
 */
export function sortCardsByRarity<
  T extends RaritySortableCard,
>(cards: readonly T[]): T[] {
  return [...cards].sort((a, b) => {
    const rarityDiff =
      getRarityRank(a.card.rarity) -
      getRarityRank(b.card.rarity);

    if (rarityDiff !== 0) {
      return rarityDiff;
    }

    return a.card.name.localeCompare(b.card.name);
  });
}

/**
 * Ordena las cartas de un mazo replicando estrictamente el
 * orden de Duel Links Meta:
 *
 * 1. Main Deck: Monsters → Spells → Traps.
 *    Extra Deck: Fusion → Synchro → Xyz → Link.
 * 2. Monsters: Ritual → Effect → Normal. Las Mágicas y
 *    Trampas no se separan por subtipo.
 * 3. Rareza UR → SR → R → N.
 * 4. Nivel / Rango / Link descendente (12 → 1).
 * 5. Nombre A → Z.
 *
 * Se aplica sobre las cartas agrupadas (con su `quantity`)
 * antes de expandir las copias individuales. No muta la
 * colección original.
 */
export function sortDeckCards<
  T extends DeckSortableCard,
>(
  cards: readonly T[],
  options: SortDeckCardsOptions = {}
): T[] {
  const format = normalizeDuelFormat(
    options.format ?? cards[0]?.card.format
  );

  if (format === "rush") {
    return [...cards].sort(compareRushDeckCards);
  }

  return [...cards].sort(compareSpeedDeckCards);
}

/** Orden clásico de Duel Links Meta para Speed Duel. */
function compareSpeedDeckCards(
  a: DeckSortableCard,
  b: DeckSortableCard
): number {
  const zoneDiff = getZoneRank(a) - getZoneRank(b);

  if (zoneDiff !== 0) {
    return zoneDiff;
  }

  const blockDiff =
    getDeckBlockRank(a) - getDeckBlockRank(b);

  if (blockDiff !== 0) {
    return blockDiff;
  }

  const subtypeDiff =
    getDeckSubtypeRank(a) -
    getDeckSubtypeRank(b);

  if (subtypeDiff !== 0) {
    return subtypeDiff;
  }

  const rarityDiff =
    getRarityRank(a.card.rarity) -
    getRarityRank(b.card.rarity);

  if (rarityDiff !== 0) {
    return rarityDiff;
  }

  const levelDiff =
    getCardLevel(b) - getCardLevel(a);

  if (levelDiff !== 0) {
    return levelDiff;
  }

  return a.card.name.localeCompare(b.card.name);
}

/**
 * Posiciones del Main Deck de Rush Duel (Duel Links Meta):
 * Maximum → Effect → Ritual → Normal → Spell → Trap → Other.
 */
const RUSH_GROUP_MAXIMUM = 0;

const RUSH_GROUP_EFFECT = 1;

const RUSH_GROUP_RITUAL = 2;

const RUSH_GROUP_NORMAL = 3;

const RUSH_GROUP_SPELL = 10;

const RUSH_GROUP_TRAP = 20;

const RUSH_GROUP_OTHER = 30;

function hasAnyField(
  fields: Array<string | null | undefined>,
  value: string
): boolean {
  return fields.some((field) =>
    (field ?? "").toLowerCase().includes(value)
  );
}

function isMaximumMonster(
  card: DeckSortableCard
): boolean {
  return hasAnyField(
    [
      card.card.type,
      card.card.race,
      card.card.frameType,
      card.card.description,
    ],
    "maximum"
  );
}

function isRitualMonster(
  card: DeckSortableCard
): boolean {
  return hasAnyField(
    [
      card.card.type,
      card.card.race,
      card.card.frameType,
    ],
    "ritual"
  );
}

/**
 * Orden de las piezas Maximum: [L] → central → [R].
 */
function getMaximumPieceRank(
  card: DeckSortableCard
): number {
  const name = card.card.name
    .trim()
    .toLowerCase();

  if (/(\(l\)|\[l\])\s*$/.test(name)) {
    return 0;
  }

  if (/(\(r\)|\[r\])\s*$/.test(name)) {
    return 2;
  }

  return 1;
}

function getRushMainGroupRank(
  card: DeckSortableCard
): number {
  switch (getDeckCardTypeGroup(card.card.type)) {
    case "monsters": {
      if (isMaximumMonster(card)) {
        return RUSH_GROUP_MAXIMUM;
      }

      if (isRitualMonster(card)) {
        return RUSH_GROUP_RITUAL;
      }

      const type = (
        card.card.type ?? ""
      ).toLowerCase();

      if (type.includes("normal")) {
        return RUSH_GROUP_NORMAL;
      }

      return RUSH_GROUP_EFFECT;
    }

    case "spells":
      return RUSH_GROUP_SPELL;

    case "traps":
      return RUSH_GROUP_TRAP;

    default:
      return RUSH_GROUP_OTHER;
  }
}

function isLimitedOne(
  value: string | null | undefined
): boolean {
  return (
    (value ?? "")
      .toLowerCase()
      .replace(/[\s_-]+/g, "") === "limited1"
  );
}

/**
 * En Rush Duel las cartas Legend se reconocen por marca
 * explícita, rareza/tipo/descripción con "Legend" o por su
 * límite de 1 copia en la banlist (p. ej. Pot of Greed).
 */
function isLegendCard(
  card: DeckSortableCard
): boolean {
  if (card.card.legend === true) {
    return true;
  }

  if (
    hasAnyField(
      [
        card.card.rarity,
        card.card.type,
        card.card.race,
        card.card.description,
      ],
      "legend"
    )
  ) {
    return true;
  }

  return (
    isLimitedOne(card.card.banlistStatus) ||
    isLimitedOne(card.card.banlist)
  );
}

function getCardAttack(
  card: DeckSortableCard
): number {
  return card.card.attack ?? 0;
}

/**
 * Orden de Duel Links Meta para Rush Duel en el Main Deck:
 *
 * 1. Monstruos Maximum (Nivel descendente, piezas [L] → central → [R] y nombre).
 * 2. Monstruos de Efecto (Rareza UR → N, Nivel descendente, ATK descendente y nombre).
 * 3. Monstruos Ritual (Rareza UR → N, Nivel descendente, ATK descendente y nombre).
 * 4. Monstruos Normales (Rareza UR → N, Nivel descendente, ATK descendente y nombre).
 * 5. Mágicas: Legend primero, luego Rareza UR → N y nombre A → Z.
 * 6. Trampas: Legend primero, luego Rareza UR → N y nombre A → Z.
 *
 * El Extra Deck mantiene el orden por bloques de Duel Links Meta.
 */
function compareRushDeckCards(
  a: DeckSortableCard,
  b: DeckSortableCard
): number {
  const zoneDiff = getZoneRank(a) - getZoneRank(b);

  if (zoneDiff !== 0) {
    return zoneDiff;
  }

  if ((a.zone ?? "main") === "extra") {
    return compareSpeedDeckCards(a, b);
  }

  const groupDiff =
    getRushMainGroupRank(a) -
    getRushMainGroupRank(b);

  if (groupDiff !== 0) {
    return groupDiff;
  }

  const group = getRushMainGroupRank(a);

  if (group === RUSH_GROUP_MAXIMUM) {
    const levelDiff =
      getCardLevel(b) - getCardLevel(a);

    if (levelDiff !== 0) {
      return levelDiff;
    }

    const pieceDiff =
      getMaximumPieceRank(a) -
      getMaximumPieceRank(b);

    if (pieceDiff !== 0) {
      return pieceDiff;
    }

    return a.card.name.localeCompare(b.card.name);
  }

  if (
    group === RUSH_GROUP_EFFECT ||
    group === RUSH_GROUP_RITUAL ||
    group === RUSH_GROUP_NORMAL
  ) {
    const rarityDiff =
      getRarityRank(a.card.rarity) -
      getRarityRank(b.card.rarity);

    if (rarityDiff !== 0) {
      return rarityDiff;
    }

    const levelDiff =
      getCardLevel(b) - getCardLevel(a);

    if (levelDiff !== 0) {
      return levelDiff;
    }

    const attackDiff =
      getCardAttack(b) - getCardAttack(a);

    if (attackDiff !== 0) {
      return attackDiff;
    }

    return a.card.name.localeCompare(b.card.name);
  }

  if (
    group === RUSH_GROUP_SPELL ||
    group === RUSH_GROUP_TRAP
  ) {
    const legendDiff =
      Number(isLegendCard(b)) -
      Number(isLegendCard(a));

    if (legendDiff !== 0) {
      return legendDiff;
    }

    const rarityDiff =
      getRarityRank(a.card.rarity) -
      getRarityRank(b.card.rarity);

    if (rarityDiff !== 0) {
      return rarityDiff;
    }

    return a.card.name.localeCompare(b.card.name);
  }

  return a.card.name.localeCompare(b.card.name);
}
