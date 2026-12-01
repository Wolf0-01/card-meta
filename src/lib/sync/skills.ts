import type { Prisma } from "@prisma/client";

import { prisma } from "../prisma";

import { getCharacterSlug } from "../skills/characterImage";

import {
  resolveSyncLog,
  type SyncLog,
} from "./logger";

/**
 * Sincroniza el catálogo de Skills con Duel Links Meta.
 *
 * La API pública expone el nombre, la descripción y el
 * indicador `rush`, que se normaliza a "speed" | "rush".
 * `SkillMeta.id` conserva el `_id` estable de DLM para que
 * las actualizaciones sean idempotentes.
 */

const API_URL =
  "https://www.duellinksmeta.com/api/v1/skills";

const PAGE_SIZE = 1000;

const MAX_PAGES = 25;

const WRITE_BATCH_SIZE = 50;

const REQUEST_FIELDS =
  "name,description,rush,characters";

export interface SyncSkillsOptions {
  dryRun?: boolean;

  /**
   * Descarga los retratos de personajes en
   * `public/characters`. Se inyecta desde el script de CLI
   * para no incluir operaciones de escritura en disco en el
   * bundle del API route, que en Vercel es de solo lectura.
   */
  syncCharacterImages?: (
    characters: DlmCharacter[]
  ) => Promise<void>;

  log?: SyncLog;
}

export interface SyncSkillsResult {
  skills: number;

  characters: number;

  created: number;

  updated: number;

  unchanged: number;
}

interface DlmSkill {
  _id?: unknown;

  name?: unknown;

  description?: unknown;

  rush?: unknown;

  characters?: unknown;
}

interface SkillRecord {
  id: string;

  name: string;

  description: string;

  characters: string[];

  format: "speed" | "rush";
}

export interface DlmCharacter {
  name: string;

  thumbnailImage: string | null;
}

function toCharacters(
  value: unknown
): DlmCharacter[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const characters = new Map<
    string,
    DlmCharacter
  >();

  for (const entry of value) {
    if (
      !entry ||
      typeof entry !== "object"
    ) {
      continue;
    }

    const character = (
      entry as { character?: unknown }
    ).character;

    if (
      !character ||
      typeof character !== "object"
    ) {
      continue;
    }

    const name = (
      character as { name?: unknown }
    ).name;

    if (
      typeof name !== "string" ||
      !name.trim()
    ) {
      continue;
    }

    const thumbnailImage = (
      character as {
        thumbnailImage?: unknown;
      }
    ).thumbnailImage;

    const cleanName = name.trim();

    const slug = getCharacterSlug(cleanName);

    if (characters.has(slug)) {
      continue;
    }

    characters.set(slug, {
      name: cleanName,

      thumbnailImage:
        typeof thumbnailImage ===
          "string" &&
        thumbnailImage.trim()
          ? thumbnailImage.trim()
          : null,
    });
  }

  return [...characters.values()];
}

function sleep(ms: number) {
  return new Promise((resolve) =>
    setTimeout(resolve, ms)
  );
}

async function fetchPage(
  page: number,
  log: SyncLog,
  attempt = 1
): Promise<DlmSkill[]> {
  const params = new URLSearchParams({
    page: String(page),

    limit: String(PAGE_SIZE),

    fields: REQUEST_FIELDS,
  });

  let response: Response;

  try {
    response = await fetch(
      `${API_URL}?${params.toString()}`,
      {
        headers: {
          accept: "application/json",

          "user-agent":
            "card-meta-skills-sync/1.0",
        },
      }
    );
  } catch (error) {
    if (attempt < 4) {
      log(
        `   Reintentando página ${page} (${attempt}/3): ${String(
          error
        )}`
      );

      await sleep(500 * attempt);

      return fetchPage(
        page,
        log,
        attempt + 1
      );
    }

    throw error;
  }

  if (!response.ok) {
    if (response.status >= 500 && attempt < 4) {
      log(
        `   Reintentando página ${page} (${attempt}/3): HTTP ${response.status}`
      );

      await sleep(500 * attempt);

      return fetchPage(
        page,
        log,
        attempt + 1
      );
    }

    throw new Error(
      `DLM skills página ${page}: HTTP ${response.status}`
    );
  }

  const payload: unknown =
    await response.json();

  if (!Array.isArray(payload)) {
    throw new Error(
      `DLM skills página ${page}: respuesta no válida.`
    );
  }

  return payload as DlmSkill[];
}

function toSkillRecord(
  skill: DlmSkill
): SkillRecord | null {
  const id =
    typeof skill._id === "string"
      ? skill._id.trim()
      : "";

  const name =
    typeof skill.name === "string"
      ? skill.name.trim()
      : "";

  if (!id || !name) {
    return null;
  }

  return {
    id,

    name,

    description:
      typeof skill.description === "string"
        ? skill.description.trim()
        : "",

    characters: toCharacters(
      skill.characters
    ).map((character) => character.name),

    format: skill.rush === true ? "rush" : "speed",
  };
}

async function loadSkills(log: SyncLog): Promise<{
  skills: SkillRecord[];

  characters: DlmCharacter[];
}> {
  const records = new Map<string, SkillRecord>();

  const characters = new Map<
    string,
    DlmCharacter
  >();

  for (
    let page = 1;
    page <= MAX_PAGES;
    page += 1
  ) {
    const rows = await fetchPage(page, log);

    if (rows.length === 0) {
      break;
    }

    for (const row of rows) {
      const record = toSkillRecord(row);

      if (record) {
        records.set(record.id, record);
      }

      for (const character of toCharacters(
        row.characters
      )) {
        const slug = getCharacterSlug(
          character.name
        );

        if (!characters.has(slug)) {
          characters.set(slug, character);
        }
      }
    }

    if (rows.length < PAGE_SIZE) {
      break;
    }
  }

  return {
    skills: [...records.values()],

    characters: [...characters.values()],
  };
}

function isSameSkill(
  a: SkillRecord,
  b: SkillRecord
) {
  return (
    a.name === b.name &&
    a.description === b.description &&
    a.format === b.format &&
    a.characters.length ===
      b.characters.length &&
    a.characters.every(
      (character, index) =>
        character === b.characters[index]
    )
  );
}

export async function syncSkills(
  options: SyncSkillsOptions = {}
): Promise<SyncSkillsResult> {
  const log = resolveSyncLog(options.log);

  const dryRun = options.dryRun === true;

  log("✨ Sincronizando Skills y efectos…");

  const {
    skills,
    characters,
  } = await loadSkills(log);

  log(
    `📚 Skills recibidas de Duel Links Meta: ${skills.length} · 👤 Personajes: ${characters.length}`
  );

  const existingRows =
    await prisma.skillMeta.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        characters: true,
        format: true,
      },
    });

  const existing = new Map<
    string,
    SkillRecord
  >(
    existingRows.map((row) => [
      row.id,
      {
        id: row.id,
        name: row.name,
        description: row.description,
        characters: row.characters,
        format:
          row.format === "rush"
            ? "rush"
            : "speed",
      },
    ])
  );

  const created: SkillRecord[] = [];

  const updated: SkillRecord[] = [];

  let unchanged = 0;

  for (const skill of skills) {
    const current = existing.get(skill.id);

    if (!current) {
      created.push(skill);

      continue;
    }

    if (isSameSkill(current, skill)) {
      unchanged += 1;

      continue;
    }

    updated.push(skill);
  }

  log(
    `➕ Nuevas: ${created.length} · ✏️  Actualizadas: ${updated.length} · ♻️  Sin cambios: ${unchanged}`
  );

  const result: SyncSkillsResult = {
    skills: skills.length,

    characters: characters.length,

    created: created.length,

    updated: updated.length,

    unchanged,
  };

  if (dryRun) {
    log(
      "🔍 Modo dry-run: no se escribe nada. Usa sin --dry-run para aplicar."
    );

    return result;
  }

  if (options.syncCharacterImages) {
    await options.syncCharacterImages(characters);
  } else {
    log(
      "🖼️  Retratos: se omiten en este entorno (sistema de archivos de solo lectura)."
    );
  }

  const writes = [...created, ...updated];

  for (
    let index = 0;
    index < writes.length;
    index += WRITE_BATCH_SIZE
  ) {
    const batch = writes.slice(
      index,
      index + WRITE_BATCH_SIZE
    );

    await Promise.all(
      batch.map((skill) => {
        const data: Prisma.SkillMetaCreateInput = {
          id: skill.id,

          name: skill.name,

          description: skill.description,

          characters: skill.characters,

          format: skill.format,
        };

        return prisma.skillMeta.upsert({
          where: {
            id: skill.id,
          },

          create: data,

          update: {
            name: skill.name,

            description: skill.description,

            characters: skill.characters,

            format: skill.format,
          },
        });
      })
    );

    log(
      `   Guardadas ${Math.min(
        index + WRITE_BATCH_SIZE,
        writes.length
      )}/${writes.length}`
    );
  }

  log(
    `✅ SkillMeta sincronizado: ${created.length} insertadas, ${updated.length} actualizadas, ${unchanged} sin cambios.`
  );

  return result;
}
