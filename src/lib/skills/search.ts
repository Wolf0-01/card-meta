import { SKILLS } from "@/data/skills";

import { prisma } from "@/lib/prisma";

import type {
  Skill,
  SkillCategory,
  SkillSearchResult,
} from "@/types/skill";

const DEFAULT_LIMIT = 18;

const MAX_LIMIT = 60;

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function inferCategory(
  name: string,
  description: string
): SkillCategory {
  const text = `${name} ${description}`.toLowerCase();

  if (text.includes("fusion") || text.includes("polymerization")) {
    return "fusion";
  }
  if (text.includes("field spell") || text.includes("field zone")) {
    return "campo";
  }
  if (text.includes("atk") || text.includes("def")) {
    return "ataque";
  }
  if (text.includes("draw") || text.includes("add 1")) {
    return "robo";
  }
  if (text.includes("life points") || text.includes("lp")) {
    return "recuperacion";
  }
  if (text.includes("summon") || text.includes("play 1")) {
    return "invocacion";
  }
  return "especial";
}

export function getSkillCharacters(): string[] {
  return [...new Set(SKILLS.map((skill) => skill.character))].sort(
    (a, b) => a.localeCompare(b)
  );
}

/** Busca una Skill registrada por su nombre, ignorando tildes y mayúsculas. */
export function findSkillByName(
  name: string
): Skill | null {
  const term = normalize(name);

  if (!term) {
    return null;
  }

  return (
    SKILLS.find(
      (skill) => normalize(skill.name) === term
    ) ?? null
  );
}

interface QuerySkillsOptions {
  search?: string;

  character?: string;

  format?: string;

  page?: number;

  limit?: number;
}

export async function querySkills({
  search,
  character,
  format,
  page = 1,
  limit = DEFAULT_LIMIT,
}: QuerySkillsOptions = {}): Promise<SkillSearchResult> {
  const normalizedFormat =
    format?.trim().toLowerCase() === "rush"
      ? "rush"
      : format?.trim().toLowerCase() === "speed"
        ? "speed"
        : undefined;

  const safeLimit = Math.min(
    Math.max(Math.floor(limit), 1),
    MAX_LIMIT
  );

  const trimmedSearch = search?.trim() ?? "";
  const trimmedCharacter = character?.trim() ?? "";

  try {
    const dbCount = await prisma.skillMeta.count({
      where: normalizedFormat
        ? { format: normalizedFormat }
        : undefined,
    });

    if (dbCount > 0) {
      const where = {
        ...(normalizedFormat
          ? { format: normalizedFormat }
          : {}),
        ...(trimmedCharacter
          ? { characters: { has: trimmedCharacter } }
          : {}),
        ...(trimmedSearch
          ? {
              OR: [
                {
                  name: {
                    contains: trimmedSearch,
                    mode: "insensitive" as const,
                  },
                },
                {
                  description: {
                    contains: trimmedSearch,
                    mode: "insensitive" as const,
                  },
                },
                {
                  characters: {
                    has: trimmedSearch,
                  },
                },
              ],
            }
          : {}),
      };

      const [total, rows, charRows] =
        await Promise.all([
          prisma.skillMeta.count({ where }),
          prisma.skillMeta.findMany({
            where,
            orderBy: { name: "asc" },
            skip:
              (Math.max(Math.floor(page), 1) - 1) *
              safeLimit,
            take: safeLimit,
          }),
          prisma.skillMeta.findMany({
            where: normalizedFormat
              ? { format: normalizedFormat }
              : undefined,
            select: { characters: true },
          }),
        ]);

      const pages = Math.max(
        1,
        Math.ceil(total / safeLimit)
      );

      const safePage = Math.min(
        Math.max(Math.floor(page), 1),
        pages
      );

      const characters = [
        ...new Set(
          charRows.flatMap((r) => r.characters)
        ),
      ].sort((a, b) => a.localeCompare(b));

      const skills: Skill[] = rows.map((row) => ({
        id: row.id,
        name: row.name,
        character:
          row.characters[0] ?? "Archive Skill",
        category: inferCategory(
          row.name,
          row.description
        ),
        description: row.description,
      }));

      return {
        skills,
        total,
        page: safePage,
        pages,
        characters,
      };
    }
  } catch {
    // Fallback al catálogo local si aún no hay tabla sincronizada
  }

  const term = normalize(trimmedSearch);
  const selectedCharacter = normalize(
    trimmedCharacter
  );
  const characters = getSkillCharacters();

  const filtered = SKILLS.filter((skill) => {
    if (
      selectedCharacter &&
      normalize(skill.character) !==
        selectedCharacter
    ) {
      return false;
    }

    if (!term) {
      return true;
    }

    return normalize(
      `${skill.name} ${skill.character} ${skill.description}`
    ).includes(term);
  });

  const total = filtered.length;
  const pages = Math.max(
    1,
    Math.ceil(total / safeLimit)
  );
  const safePage = Math.min(
    Math.max(Math.floor(page), 1),
    pages
  );
  const start = (safePage - 1) * safeLimit;

  return {
    skills: filtered.slice(start, start + safeLimit),
    total,
    page: safePage,
    pages,
    characters,
  };
}
