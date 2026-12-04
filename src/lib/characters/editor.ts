import type { GuideEditorCard } from "@/lib/guides/editor";

/**
 * Tipos compartidos entre el editor cliente y la capa de
 * servicio de personajes. No importan Prisma para que el
 * bundle del navegador no arrastre el cliente de base de
 * datos.
 */
export interface CharacterEditorData {
  id: string;

  slug: string;

  name: string;

  world: string;

  portrait: string | null;

  unlockMissions: string[];

  dropRewards: GuideEditorCard[];

  levelUpRewards: GuideEditorCard[];

  exclusiveSkills: string[];

  genericSkills: string[];
}

export interface CharacterMutationResult {
  id: string;

  slug: string;

  name: string;
}

export interface CharacterEditorOptions {
  /** Rutas de retratos ya disponibles en `public/characters`. */
  portraitOptions: string[];

  /** Nombres de Skills para el autocompletado. */
  skillOptions: string[];
}
