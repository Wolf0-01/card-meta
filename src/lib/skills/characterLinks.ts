import { cache } from "react";

import { prisma } from "@/lib/prisma";

import {
  isGenericCharacterName,
} from "./characterImage";

import { getSkillNameKey } from "./slug";

export interface SkillCharacterLink {
  /** Nombre visible del personaje. */
  name: string;

  /**
   * Slug real de la ficha en `prisma.character`. Es `null`
   * cuando el personaje todavía no existe en la enciclopedia
   * y, por tanto, no debe generarse un enlace roto.
   */
  slug: string | null;
}

/**
 * Resuelve los personajes asociados a una Skill contra las
 * fichas enciclopédicas de `prisma.character`.
 *
 * Se comparan los nombres sin distinguir mayúsculas ni
 * tildes, y se conserva el orden y la deduplicación del
 * listado original. Los nombres genéricos ("Generic",
 * "Multiple characters") se descartan para no enlazar a una
 * ficha inexistente.
 */
export const getSkillCharacterLinks = cache(
  async (
    names: readonly string[]
  ): Promise<SkillCharacterLink[]> => {
    const uniqueNames: string[] = [];

    const seen = new Set<string>();

    for (const value of names) {
      const name = value.trim();

      const key = getSkillNameKey(name);

      if (
        !name ||
        isGenericCharacterName(name) ||
        seen.has(key)
      ) {
        continue;
      }

      seen.add(key);

      uniqueNames.push(name);
    }

    if (uniqueNames.length === 0) {
      return [];
    }

    const characters =
      await prisma.character.findMany({
        where: {
          name: {
            in: uniqueNames,
            mode: "insensitive",
          },
        },

        select: {
          name: true,
          slug: true,
        },
      });

    const charactersByName = new Map(
      characters.map((character) => [
        getSkillNameKey(character.name),
        character,
      ])
    );

    return uniqueNames.map((requestedName) => {
      const character = charactersByName.get(
        getSkillNameKey(requestedName)
      );

      return character
        ? {
            name: character.name,
            slug: character.slug,
          }
        : {
            name: requestedName,
            slug: null,
          };
    });
  }
);
