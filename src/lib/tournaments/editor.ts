import type {
  TournamentRankingMode,
  TournamentRankValue,
} from "./rankings";

export interface TournamentEditorStanding {
  /** Número de puesto o etiqueta explícita ya guardada. */
  rank: TournamentRankValue;

  player: string;

  archetype: string;

  /**
   * Mazos públicos enlazados al puesto, en orden. En torneos
   * Multi-Deck / Conquest un mismo jugador puede registrar
   * varios mazos.
   */
  deckIds: string[];

  /**
   * Primer mazo del puesto. Se conserva por compatibilidad con
   * los torneos publicados antes del soporte Multi-Deck.
   */
  deckId: string;
}

export interface TournamentEditorData {
  id: string;

  slug: string;

  name: string;

  organizer: string;

  format: string;

  /** Estilo de etiquetas del reporte (Top Cut o ranking global). */
  rankingMode: TournamentRankingMode;

  playerCount: number;

  date: string;

  bannerUrl: string;

  /** Reglas, etapas o recompensas del torneo. */
  description: string;

  standings: TournamentEditorStanding[];
}

export interface TournamentDeckOption {
  id: string;

  name: string;

  slug: string;

  identifier: string;

  author: string | null;

  archetype: string | null;

  /** Etiqueta de staff que reemplaza al autor. */
  playerName: string | null;

  achievement: string;

  placement: string | null;

  skill: string | null;
}

export interface TournamentMutationResult {
  id: string;

  slug: string;
}
