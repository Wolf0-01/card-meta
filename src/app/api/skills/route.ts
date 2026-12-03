import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

import { fetchDlmSkillByName } from "@/lib/skills/dlm";

import {
  findSkillByName,
  querySkills,
} from "@/lib/skills/search";

import type {
  Skill,
  SkillCategory,
} from "@/types/skill";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 18;
const MAX_LIMIT = 60;

function toNumber(
  value: string | null
): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : undefined;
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

export async function GET(request: Request) {
  const { searchParams } = new URL(
    request.url
  );

  const name = searchParams.get("name");

  if (name) {
    const dbSkill = await prisma.skillMeta.findFirst({
      where: {
        name: {
          equals: name.trim(),
          mode: "insensitive",
        },
      },
    });

    if (dbSkill) {
      return NextResponse.json({
        skill: {
          id: dbSkill.id,
          name: dbSkill.name,
          character:
            dbSkill.characters[0] ?? "Archive Skill",
          category: inferCategory(
            dbSkill.name,
            dbSkill.description
          ),
          description: dbSkill.description,
        },
      });
    }

    const skill =
      findSkillByName(name) ??
      (await fetchDlmSkillByName(name));

    return NextResponse.json({
      skill,
    });
  }

  const search = searchParams.get("search")?.trim() ?? "";
  const character = searchParams.get("character")?.trim() ?? "";
  const rawFormat = searchParams.get("format")?.trim().toLowerCase();
  const format =
    rawFormat === "rush"
      ? "rush"
      : rawFormat === "speed"
        ? "speed"
        : undefined;

  const page = Math.max(
    Math.floor(toNumber(searchParams.get("page")) ?? 1),
    1
  );
  const limit = Math.min(
    Math.max(
      Math.floor(toNumber(searchParams.get("limit")) ?? DEFAULT_LIMIT),
      1
    ),
    MAX_LIMIT
  );

  const dbCount = await prisma.skillMeta.count({
    where: format ? { format } : undefined,
  });

  if (dbCount > 0) {
    const where = {
      ...(format ? { format } : {}),
      ...(character
        ? { characters: { has: character } }
        : {}),
      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                description: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                characters: {
                  has: search,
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
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.skillMeta.findMany({
          where: format ? { format } : undefined,
          select: { characters: true },
        }),
      ]);

    const pages = Math.max(
      1,
      Math.ceil(total / limit)
    );
    const safePage = Math.min(page, pages);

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

    return NextResponse.json({
      skills,
      total,
      page: safePage,
      pages,
      characters,
    });
  }

  const result = querySkills({
    search: search || undefined,
    character: character || undefined,
    page,
    limit,
  });

  return NextResponse.json(result);
}
