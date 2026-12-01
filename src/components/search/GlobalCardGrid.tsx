"use client";

import type {
  CardSearchResultData,
} from "@/types/CardPreviewData";

import CatalogCardTile from "@/components/cards/CatalogCardTile";

interface GlobalCardGridProps {
  cards: CardSearchResultData[];

  onNavigate?: () => void;
}

/**
 * Cuadrícula de resultados del buscador global.
 *
 * El endpoint devuelve una fila por ilustración (arte base
 * y artes alternativos), así que aquí solo hay que pintar
 * cada resultado tal cual.
 */
export default function GlobalCardGrid({
  cards,
  onNavigate,
}: GlobalCardGridProps) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {cards.map((card, index) => (
        <CatalogCardTile
          key={`${card.id}-${
            card.altArtId ?? "base"
          }`}
          card={card}
          priority={index < 10}
          prefetch={false}
          onNavigate={onNavigate}
          artId={card.altArtId ?? undefined}
        />
      ))}
    </div>
  );
}
