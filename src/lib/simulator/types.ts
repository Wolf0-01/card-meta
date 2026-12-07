import type { CardRarity } from "@/components/cards/cardRarity";

import type { BanlistStatus } from "@/lib/banlist";

import type { DuelFormat } from "@/lib/duelFormat";

/**
 * Cajas de Duel Links que alimentan el simulador de
 * apertura. Las fuentes de evento, Level-Up, Card Trader,
 * Gate o Ticket quedan fuera a propósito.
 */
export const SIMULATOR_BOX_TYPES = [
  "Main Box",
  "Mini Box",
  "Selection Box",
  "Deck Build Box",
] as const;

export type SimulatorBoxType =
  (typeof SIMULATOR_BOX_TYPES)[number];

export const SIMULATOR_RARITY_ORDER: CardRarity[] = [
  "UR",
  "SR",
  "R",
  "N",
];

export interface SimulatorBoxSummary {
  name: string;

  slug: string;

  type: SimulatorBoxType;

  format: DuelFormat;

  /** Cartas distintas dentro de la caja. */
  cardCount: number;

  /** Copias totales, ajustadas a un múltiplo de 3. */
  copies: number;

  /** Sobres totales de la caja finita. */
  packs: number;

  releasedAt: string | null;

  bannerUrl: string | null;
}

export interface SimulatorBoxCard {
  id: number;

  name: string;

  slug: string;

  image: string | null;

  rarity: CardRarity;

  banlistStatus: BanlistStatus | null;

  /** Copias reales de esta carta dentro de la caja. */
  copies: number;
}

export interface SimulatorBoxDetails
  extends SimulatorBoxSummary {
  cards: SimulatorBoxCard[];

  rarityCounts: Record<CardRarity, number>;
}

export interface SimulatorDeckCard {
  id: number;

  name: string;

  slug: string;

  image: string | null;

  rarity: string | null;

  type: string;

  banlistStatus: BanlistStatus | null;

  quantity: number;
}

export interface SimulatorDeckSummary {
  id: string;

  name: string;

  slug: string;

  identifier: string;

  format: DuelFormat;

  skill: string | null;

  archetype: string | null;

  playerName: string | null;

  authorName: string | null;

  mainDeckCount: number;

  updatedAt: string;
}

export interface SimulatorDeck
  extends SimulatorDeckSummary {
  mainDeck: SimulatorDeckCard[];
}
