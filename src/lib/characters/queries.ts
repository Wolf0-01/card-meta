import { readdir } from "node:fs/promises";

import path from "node:path";

import { cache } from "react";

import { SKILLS } from "@/data/skills";

import { mapPrismaCardPreview } from "@/lib/mappers/cardMapper";

import { prisma } from "@/lib/prisma";

import {
  CHARACTER_IMAGE_EXTENSIONS,
  CHARACTERS_DIR,
  getCharacterImage,
} from "@/lib/skills/characterImage";

import type { CardPreviewData } from "@/types/CardPreviewData";

import {
  CHARACTER_WORLDS,
  type CharacterWorld,
} from "./worlds";

const CHARACTER_CARD_SELECT = {
  id: true,

  ygoproId: true,

  name: true,

  slug: true,

  format: true,

  image: true,

  type: true,

  attribute: true,

  race: true,

  rarity: true,

  banlistStatus: true,

  archetype: true,

  level: true,

  linkRating: true,

  linkMarkers: true,

  scale: true,

  attack: true,

  defense: true,

  frameType: true,

  description: true,
} as const;

const WORLD_ORDER = new Map<string, number>(
  CHARACTER_WORLDS.map((world, index) => [
    world,
    index,
  ])
);

export interface CharacterListItem {
  id: string;

  slug: string;

  name: string;

  world: string;

  portrait: string | null;

  unlockMissionCount: number;

  exclusiveSkillCount: number;

  genericSkillCount: number;

  dropRewardCount: number;

  levelUpRewardCount: number;
}

export interface CharacterDetail
  extends CharacterListItem {
  unlockMissions: string[];

  exclusiveSkills: string[];

  genericSkills: string[];

  dropRewards: CardPreviewData[];

  levelUpRewards: CardPreviewData[];
}

function resolvePortrait(
  name: string,
  portrait: string | null
): string | null {
  const custom = portrait?.trim();

  if (custom) {
    return custom;
  }

  return getCharacterImage(name);
}

function toListItem(character: {
  id: string;
  slug: string;
  name: string;
  world: string;
  portrait: string | null;
  unlockMissions: string[];
  dropRewardCardIds: number[];
  levelUpRewardCardIds: number[];
  exclusiveSkills: string[];
  genericSkills: string[];
}): CharacterListItem {
  return {
    id: character.id,

    slug: character.slug,

    name: character.name,

    world: character.world,

    portrait: resolvePortrait(
      character.name,
      character.portrait
    ),

    unlockMissionCount:
      character.unlockMissions.length,

    exclusiveSkillCount:
      character.exclusiveSkills.length,

    genericSkillCount:
      character.genericSkills.length,

    dropRewardCount:
      character.dropRewardCardIds.length,

    levelUpRewardCount:
      character.levelUpRewardCardIds.length,
  };
}

/**
 * Carga cartas reales respetando el orden de los IDs
 * guardados en el personaje.
 */
export async function getCharacterCardsByIds(
  ids: readonly number[]
): Promise<CardPreviewData[]> {
  const orderedIds = [...new Set(ids)].filter(
    (id) => Number.isInteger(id) && id > 0
  );

  if (orderedIds.length === 0) {
    return [];
  }

  const cards = await prisma.card.findMany({
    where: {
      id: {
        in: orderedIds,
      },
    },

    select: CHARACTER_CARD_SELECT,
  });

  const cardsById = new Map(
    cards.map((card) => [
      card.id,
      mapPrismaCardPreview(card),
    ])
  );

  return orderedIds
    .map((id) => cardsById.get(id))
    .filter(
      (card): card is CardPreviewData =>
        card !== undefined
    );
}

export const getCharacters = cache(
  async (): Promise<CharacterListItem[]> => {
    const characters =
      await prisma.character.findMany({
        orderBy: {
          name: "asc",
        },
      });

    return characters
      .map(toListItem)
      .sort((a, b) => {
        const worldDiff =
          (WORLD_ORDER.get(a.world) ?? 99) -
          (WORLD_ORDER.get(b.world) ?? 99);

        return (
          worldDiff ||
          a.name.localeCompare(b.name)
        );
      });
  }
);

export const getCharacterBySlug = cache(
  async (
    slug: string
  ): Promise<CharacterDetail | null> => {
    const character =
      await prisma.character.findUnique({
        where: {
          slug,
        },
      });

    if (!character) {
      return null;
    }

    const [dropRewards, levelUpRewards] =
      await Promise.all([
        getCharacterCardsByIds(
          character.dropRewardCardIds
        ),

        getCharacterCardsByIds(
          character.levelUpRewardCardIds
        ),
      ]);

    return {
      ...toListItem(character),

      unlockMissions:
        character.unlockMissions,

      exclusiveSkills:
        character.exclusiveSkills,

      genericSkills:
        character.genericSkills,

      dropRewards,

      levelUpRewards,
    };
  }
);

/**
 * Rutas de los retratos ya presentes en `public/characters`,
 * usadas por el editor como sugerencias.
 */
export async function getAvailableCharacterPortraits(): Promise<
  string[]
> {
  try {
    const files = await readdir(
      CHARACTERS_DIR
    );

    return files
      .filter((file) => {
        const extension = path
          .extname(file)
          .toLowerCase();

        return (
          (CHARACTER_IMAGE_EXTENSIONS as readonly string[]).includes(
            extension
          ) &&
          path.parse(file).name !== "generic"
        );
      })
      .sort((a, b) =>
        a.localeCompare(b)
      )
      .map((file) => "/characters/" + file);
  } catch {
    return [];
  }
}

/**
 * Nombres de Skills para el autocompletado del editor:
 * combina SkillMeta (sincronizada) con el catálogo local.
 */
export async function getCharacterSkillOptions(): Promise<
  string[]
> {
  const [records, localSkills] =
    await Promise.all([
      prisma.skillMeta.findMany({
        select: {
          name: true,
        },

        orderBy: {
          name: "asc",
        },
      }),

      Promise.resolve(
        SKILLS.map((skill) => skill.name)
      ),
    ]);

  const byKey = new Map<string, string>();

  for (const name of [
    ...localSkills,
    ...records.map((record) => record.name),
  ]) {
    const trimmed = name.trim();

    if (!trimmed) {
      continue;
    }

    const key = trimmed.toLowerCase();

    if (!byKey.has(key)) {
      byKey.set(key, trimmed);
    }
  }

  return [...byKey.values()].sort((a, b) =>
    a.localeCompare(b)
  );
}

export function getWorldOrder(
  world: string
): number {
  return (
    WORLD_ORDER.get(
      world as CharacterWorld
    ) ?? 99
  );
}
