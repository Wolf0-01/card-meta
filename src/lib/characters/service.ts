import type { Character } from "@prisma/client";

import type { GuideEditorCard } from "@/lib/guides/editor";

import { prisma } from "@/lib/prisma";

import type {
  CharacterEditorData,
  CharacterMutationResult,
} from "./editor";

import { CharacterError } from "./errors";

import { slugifyCharacterName } from "./slug";

import {
  parseCharacterCreate,
  parseCharacterUpdate,
} from "./validation";

const CHARACTER_EDITOR_CARD_SELECT = {
  id: true,

  name: true,

  slug: true,

  image: true,
} as const;

function uniqueStrings(
  values: readonly string[]
): string[] {
  const result: string[] = [];

  const seen = new Set<string>();

  for (const value of values) {
    const trimmed = value.trim();

    if (!trimmed) {
      continue;
    }

    const key = trimmed.toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    result.push(trimmed);
  }

  return result;
}

function uniqueIds(
  values: readonly number[]
): number[] {
  return [...new Set(values)];
}

async function uniqueCharacterSlug(
  name: string,
  excludeId?: string
): Promise<string> {
  const root = slugifyCharacterName(name);

  let candidate = root;

  let suffix = 2;

  for (;;) {
    const existing =
      await prisma.character.findFirst({
        where: {
          slug: candidate,

          ...(excludeId
            ? {
                id: {
                  not: excludeId,
                },
              }
            : {}),
        },

        select: {
          id: true,
        },
      });

    if (!existing) {
      return candidate;
    }

    candidate = `${root}-${suffix}`;

    suffix += 1;
  }
}

async function assertNameAvailable(
  name: string,
  excludeId?: string
): Promise<void> {
  const existing =
    await prisma.character.findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },

        ...(excludeId
          ? {
              id: {
                not: excludeId,
              },
            }
          : {}),
      },

      select: {
        id: true,
      },
    });

  if (existing) {
    throw new CharacterError(
      "CONFLICT",
      "A character with that name already exists",
      [
        {
          path: "name",

          message:
            "This character name is already in use",
        },
      ]
    );
  }
}

async function ensureCardsExist(
  ids: readonly number[]
): Promise<void> {
  const uniqueIdsList = uniqueIds(ids);

  if (uniqueIdsList.length === 0) {
    return;
  }

  const found = await prisma.card.findMany({
    where: {
      id: {
        in: uniqueIdsList,
      },
    },

    select: {
      id: true,
    },
  });

  const foundIds = new Set(
    found.map((card) => card.id)
  );

  const missing = uniqueIdsList.filter(
    (id) => !foundIds.has(id)
  );

  if (missing.length === 0) {
    return;
  }

  throw new CharacterError(
    "VALIDATION",
    "One or more reward cards do not exist",
    missing.slice(0, 10).map((id) => ({
      path: "dropRewardCardIds",

      message: `The card with ID ${id} does not exist in the catalog`,
    }))
  );
}

async function loadEditorCards(
  ids: readonly number[]
): Promise<GuideEditorCard[]> {
  const orderedIds = uniqueIds(ids);

  if (orderedIds.length === 0) {
    return [];
  }

  const cards = await prisma.card.findMany({
    where: {
      id: {
        in: orderedIds,
      },
    },

    select: CHARACTER_EDITOR_CARD_SELECT,
  });

  const cardsById = new Map(
    cards.map((card) => [card.id, card])
  );

  return orderedIds
    .map((id) => cardsById.get(id))
    .filter(
      (
        card
      ): card is (typeof cards)[number] =>
        card !== undefined
    )
    .map((card) => ({
      id: card.id,

      name: card.name,

      slug: card.slug,

      image: card.image,
    }));
}

async function toEditorData(
  character: Character
): Promise<CharacterEditorData> {
  const [dropRewards, levelUpRewards] =
    await Promise.all([
      loadEditorCards(
        character.dropRewardCardIds
      ),

      loadEditorCards(
        character.levelUpRewardCardIds
      ),
    ]);

  return {
    id: character.id,

    slug: character.slug,

    name: character.name,

    world: character.world,

    portrait: character.portrait,

    unlockMissions:
      character.unlockMissions,

    dropRewards,

    levelUpRewards,

    exclusiveSkills:
      character.exclusiveSkills,

    genericSkills:
      character.genericSkills,
  };
}

export async function getCharacterForEditorBySlug(
  slug: string
): Promise<CharacterEditorData | null> {
  const character =
    await prisma.character.findUnique({
      where: {
        slug,
      },
    });

  return character
    ? toEditorData(character)
    : null;
}

export async function createCharacter(
  body: unknown
): Promise<CharacterMutationResult> {
  const input = parseCharacterCreate(body);

  await assertNameAvailable(input.name);

  const dropRewardCardIds = uniqueIds(
    input.dropRewardCardIds ?? []
  );

  const levelUpRewardCardIds = uniqueIds(
    input.levelUpRewardCardIds ?? []
  );

  await ensureCardsExist([
    ...dropRewardCardIds,
    ...levelUpRewardCardIds,
  ]);

  const slug = await uniqueCharacterSlug(
    input.name
  );

  return prisma.character.create({
    data: {
      slug,

      name: input.name,

      world: input.world,

      portrait: input.portrait?.trim() || null,

      unlockMissions: uniqueStrings(
        input.unlockMissions ?? []
      ),

      dropRewardCardIds,

      levelUpRewardCardIds,

      exclusiveSkills: uniqueStrings(
        input.exclusiveSkills ?? []
      ),

      genericSkills: uniqueStrings(
        input.genericSkills ?? []
      ),
    },

    select: {
      id: true,

      slug: true,

      name: true,
    },
  });
}

export async function updateCharacter(
  characterId: string,
  body: unknown
): Promise<CharacterMutationResult> {
  const patch = parseCharacterUpdate(body);

  const existing =
    await prisma.character.findUnique({
      where: {
        id: characterId,
      },
    });

  if (!existing) {
    throw new CharacterError(
      "NOT_FOUND",
      "The character does not exist"
    );
  }

  const name = patch.name ?? existing.name;

  if (name !== existing.name) {
    await assertNameAvailable(
      name,
      existing.id
    );
  }

  if (patch.dropRewardCardIds) {
    await ensureCardsExist(
      patch.dropRewardCardIds
    );
  }

  if (patch.levelUpRewardCardIds) {
    await ensureCardsExist(
      patch.levelUpRewardCardIds
    );
  }

  const slug =
    name !== existing.name
      ? await uniqueCharacterSlug(
          name,
          existing.id
        )
      : existing.slug;

  return prisma.character.update({
    where: {
      id: existing.id,
    },

    data: {
      slug,

      name,

      world: patch.world ?? existing.world,

      portrait:
        patch.portrait === undefined
          ? existing.portrait
          : patch.portrait?.trim() || null,

      unlockMissions:
        patch.unlockMissions === undefined
          ? existing.unlockMissions
          : uniqueStrings(
              patch.unlockMissions
            ),

      dropRewardCardIds:
        patch.dropRewardCardIds ===
        undefined
          ? existing.dropRewardCardIds
          : uniqueIds(
              patch.dropRewardCardIds
            ),

      levelUpRewardCardIds:
        patch.levelUpRewardCardIds ===
        undefined
          ? existing.levelUpRewardCardIds
          : uniqueIds(
              patch.levelUpRewardCardIds
            ),

      exclusiveSkills:
        patch.exclusiveSkills === undefined
          ? existing.exclusiveSkills
          : uniqueStrings(
              patch.exclusiveSkills
            ),

      genericSkills:
        patch.genericSkills === undefined
          ? existing.genericSkills
          : uniqueStrings(
              patch.genericSkills
            ),
    },

    select: {
      id: true,

      slug: true,

      name: true,
    },
  });
}

export async function deleteCharacter(
  characterId: string
): Promise<CharacterMutationResult> {
  const existing =
    await prisma.character.findUnique({
      where: {
        id: characterId,
      },

      select: {
        id: true,

        slug: true,

        name: true,
      },
    });

  if (!existing) {
    throw new CharacterError(
      "NOT_FOUND",
      "The character does not exist"
    );
  }

  await prisma.character.delete({
    where: {
      id: characterId,
    },
  });

  return existing;
}
