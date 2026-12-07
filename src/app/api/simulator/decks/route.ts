import { NextResponse } from "next/server";

import {
  getSimulatorDeck,
  listSimulatorDecks,
} from "@/lib/simulator/decks";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(
    request.url
  );

  const deckId = searchParams.get("id");

  try {
    if (deckId) {
      const deck = await getSimulatorDeck(deckId);

      if (!deck) {
        return NextResponse.json(
          {
            error: "Deck not found",
          },
          {
            status: 404,
          }
        );
      }

      return NextResponse.json({
        deck,
      });
    }

    const query =
      searchParams.get("q")?.trim() || "";

    const formatParam = searchParams.get(
      "format"
    );

    const format =
      formatParam === "rush" ||
      formatParam === "speed"
        ? formatParam
        : undefined;

    const limitParam = Number(
      searchParams.get("limit")
    );

    const decks = await listSimulatorDecks({
      query,

      format,

      limit:
        Number.isFinite(limitParam) &&
        limitParam > 0
          ? limitParam
          : undefined,
    });

    return NextResponse.json({
      decks,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "The deck catalog could not be loaded",
      },
      {
        status: 500,
      }
    );
  }
}
