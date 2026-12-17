"use client";

import DeckCardItem from "./DeckCardItem";

import { sortDeckCards } from "@/lib/decks/rarityOrder";

import type { DeckCard } from "@/types/deck";

interface DeckCardGridProps {
  cards: DeckCard[];

  /** Formato del mazo para aplicar el orden de Rush Duel. */
  format?: string | null;
}

export default function DeckCardGrid({
  cards,
  format,
}: DeckCardGridProps) {
  if (cards.length === 0) {
    return null;
  }

  const sortedCards = sortDeckCards(cards, { format });

  return (
            <div
      className="
        mx-auto
        grid
        w-full
        max-w-[376px]
        grid-cols-5
        gap-x-1
        gap-y-2.5
      "
    >
      {sortedCards.map((deckCard) =>
        Array.from(
          {
            length: Math.max(
              deckCard.quantity,
              1
            ),
          },
          (_, copyIndex) => (
            <DeckCardItem
              key={`${deckCard.id}-${copyIndex}`}
              card={deckCard.card}
              compact
            />
          )
        )
      )}
    </div>
  );
}
