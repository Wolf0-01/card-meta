"use client";

import { useState } from "react";

import CardCatalog from "./CardCatalog";

import { BTN_DLM_SECONDARY } from "@/lib/buttonStyles";

import type { CardPreviewData } from "@/types/CardPreviewData";

interface Props {
  cards: CardPreviewData[];
}

export default function CardPageClient({
  cards,
}: Props) {
  const [selectedCard, setSelectedCard] =
    useState<CardPreviewData | null>(null);

  return (
    <>
      <CardCatalog
        cards={cards}
        onSelectCard={setSelectedCard}
      />

      {selectedCard && (
        <div
          className="
            fixed
            inset-0
            z-50
            flex
            items-center
            justify-center
            bg-black/70
            p-4
          "
          onClick={() =>
            setSelectedCard(null)
          }
        >
          <div
            className="
              w-full
              max-w-sm
              rounded-xl
              border
              border-zinc-700
              bg-zinc-900
              p-6
              shadow-xl
            "
            onClick={(e) =>
              e.stopPropagation()
            }
          >
            <img
              src={
                selectedCard.image ??
                "/cards/default.jpg"
              }
              alt={selectedCard.name}
            />

            <h2
              className="
                mt-4
                text-center
                text-xl
                font-bold
              "
            >
              {selectedCard.name}
            </h2>

            <div
              className="
                mt-4
                space-y-2
                text-sm
                text-zinc-300
              "
            >
              <p>
                ID: {selectedCard.id}
              </p>

              {selectedCard.type && (
                <p>
                  Type: {selectedCard.type}
                </p>
              )}

              {selectedCard.attribute && (
                <p>
                  Attribute: {selectedCard.attribute}
                </p>
              )}

              {selectedCard.level && (
                <p>
                  Level: {selectedCard.level}
                </p>
              )}
            </div>

            <button
              onClick={() =>
                setSelectedCard(null)
              }
              className={`mt-5 w-full py-2 text-xs font-black uppercase tracking-[0.08em] ${BTN_DLM_SECONDARY}`}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}