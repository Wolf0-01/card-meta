import {
  getArchetypeBreakdown,
  getPublicDeckArchetypeGroups,
  getPublicDeckExplorer,
  getRecentPublicDecks,
  type PublicDeckExplorerOptions,
} from "@/lib/decks";

import { listPendingCompetitiveResults } from "@/lib/decks/service";

import type { DuelFormat } from "@/lib/duelFormat";
import {
  DEFAULT_DECK_TIMEFRAME,
  type DeckTimeframe,
} from "@/lib/decks/timeframe";

export async function findPublicDeckExplorer(
  options: PublicDeckExplorerOptions = {}
) {
  return getPublicDeckExplorer(options);
}

export async function findPublicDeckArchetypeGroups(
  format: DuelFormat = "speed",
  timeframe: DeckTimeframe = DEFAULT_DECK_TIMEFRAME
) {
  return getPublicDeckArchetypeGroups(
    format,
    timeframe
  );
}

export async function findArchetypeBreakdown(
  format: DuelFormat = "speed",
  archetype = ""
) {
  return getArchetypeBreakdown(
    format,
    archetype
  );
}

export async function findRecentPublicDecks(
  limit = 6
) {
  return getRecentPublicDecks(limit);
}

export async function findPendingCompetitiveResults() {
  return listPendingCompetitiveResults();
}
