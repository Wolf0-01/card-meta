import type { Character, Prisma } from "@prisma/client";

import { prisma } from "../prisma";

import { slugifyCharacterName } from "../characters/slug";

import {
  normalizeCharacterWorld,
  type CharacterWorld,
} from "../characters/worlds";

import { getLocalCharacterImage } from "../skills/characterImage";

import { getSkillNameKey } from "../skills/slug";

import {
  resolveSyncLog,
  type SyncLog,
} from "./logger";

/**
 * Sincroniza las fichas de personajes desde Duel Links Meta.
 *
 * El endpoint de personajes no incluye las recompensas: DLM
 * las expone en el campo `obtain` de cada carta. Por eso se
 * descarga también el catálogo de cartas (solo nombre, formato
 * y obtención) y se cruza con `Card` por nombre + formato.
 *
 * La sincronización es idempotente por `slug`/`id`. Cuando DLM
 * no devuelve un dato (misiones, recompensas o Skills), se
 * conserva el valor válido que ya exista en la base de datos.
 */

const CHARACTERS_API_URL =
  "https://www.duellinksmeta.com/api/v1/characters";

const CARDS_API_URL =
  "https://www.duellinksmeta.com/api/v1/cards";

const DLM_IMAGE_BASE_URL =
  "https://s3.duellinksmeta.com";

const CHARACTER_PAGE_SIZE = 500;

const CARD_PAGE_SIZE = 1000;

const MAX_CHARACTER_PAGES = 5;

const MAX_CARD_PAGES = 25;

const CARD_FETCH_CONCURRENCY = 5;

const WRITE_BATCH_SIZE = 25;

const CHARACTER_FIELDS =
  "name,thumbnailImage,worlds,parsedMarkdownInformation,markdownInformation,npc";

const CARD_FIELDS = "name,obtain,rush";

export interface SyncCharactersOptions {
  dryRun?: boolean;

  log?: SyncLog;
}

export interface SyncCharactersResult {
  created: number;

  updated: number;

  unchanged: number;

  total: number;

  databaseTotal: number;
}

interface DlmWorld {
  shortName?: unknown;

  name?: unknown;
}

interface DlmCharacter {
  _id?: unknown;

  name?: unknown;

  thumbnailImage?: unknown;

  worlds?: unknown;

  parsedMarkdownInformation?: unknown;

  markdownInformation?: unknown;

  npc?: unknown;
}

interface DlmCard {
  name?: unknown;

  rush?: unknown;

  obtain?: unknown;
}

interface DlmObtainEntry {
  type?: unknown;

  subSource?: unknown;

  source?: unknown;
}

interface HtmlNode {
  type?: unknown;

  name?: unknown;

  attrs?: unknown;

  children?: unknown;

  content?: unknown;
}

interface ParsedMarkdownInformation {
  htmlTree?: unknown;

  customComponents?: unknown;
}

interface RewardBuckets {
  drop: Set<string>;

  levelUp: Set<string>;
}

type RewardIndex = Map<string, RewardBuckets>;

interface SkillIndexEntry {
  exclusive: string[];

  generic: string[];
}

type CardFormat = "speed" | "rush";

interface SkillIndex {
  byCharacter: Map<string, SkillIndexEntry>;

  archiveByFormat: Record<CardFormat, string[]>;
}

interface CharacterData {
  slug: string;

  name: string;

  world: string;

  portrait: string | null;

  unlockMissions: string[];

  dropRewardCardIds: number[];

  levelUpRewardCardIds: number[];

  exclusiveSkills: string[];

  genericSkills: string[];
}

interface CharacterUpdateOp {
  id: string;

  create: CharacterData;

  update: Prisma.CharacterUpdateInput;
}

const EMPTY_SKILLS: SkillIndexEntry = {
  exclusive: [],

  generic: [],
};

function sleep(ms: number) {
  return new Promise((resolve) =>
    setTimeout(resolve, ms)
  );
}

function cleanName(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim()
    : "";
}

/**
 * Algunos `CardLink` de DLM traen el nombre con el id pegado
 * (`"Red-Eyes Black Dragon>60c2…"`). Se elimina ese sufijo
 * para no guardar identificadores internos en las misiones.
 */
function cleanComponentName(value: unknown): string {
  return cleanName(value).replace(
    />[0-9a-f]{24}$/i,
    ""
  );
}

/**
 * Clave tolerante a mayúsculas, tildes y comillas para cruzar
 * nombres de DLM con los guardados en PostgreSQL.
 */
function getNameKey(value: string): string {
  return getSkillNameKey(value)
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function formatForWorld(
  world: CharacterWorld
): CardFormat {
  return world === "SEVENS" ||
    world === "GO RUSH!!"
    ? "rush"
    : "speed";
}

function rewardKey(
  format: CardFormat,
  characterName: string
): string {
  return `${format}\u0000${getNameKey(
    characterName
  )}`;
}

function cardKey(
  format: CardFormat,
  cardName: string
): string {
  return `${format}\u0000${getNameKey(cardName)}`;
}

function toNode(value: unknown): HtmlNode | null {
  return value && typeof value === "object"
    ? (value as HtmlNode)
    : null;
}

function toAbsoluteDlmImageUrl(
  value: string
): string {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return `${DLM_IMAGE_BASE_URL}${
    trimmed.startsWith("/") ? "" : "/"
  }${trimmed}`;
}

function resolvePortrait(
  name: string,
  thumbnailImage: string
): string | null {
  const local = getLocalCharacterImage(name);

  if (local) {
    return local;
  }

  return (
    toAbsoluteDlmImageUrl(thumbnailImage) ||
    null
  );
}

function pickWorld(
  value: unknown
): CharacterWorld | null {
  if (!Array.isArray(value)) {
    return null;
  }

  for (const entry of value) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const world = entry as DlmWorld;

    const normalized =
      normalizeCharacterWorld(
        cleanName(world.shortName)
      ) ??
      normalizeCharacterWorld(
        cleanName(world.name)
      );

    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function getComponentNames(
  value: unknown
): Map<string, string> {
  const names = new Map<string, string>();

  if (!value || typeof value !== "object") {
    return names;
  }

  for (const [id, component] of Object.entries(
    value
  )) {
    if (
      !component ||
      typeof component !== "object"
    ) {
      continue;
    }

    const props = (
      component as { props?: unknown }
    ).props;

    if (!props || typeof props !== "object") {
      continue;
    }

    const name = cleanComponentName(
      (props as { name?: unknown }).name
    );

    if (name) {
      names.set(id, name);
    }
  }

  return names;
}

function getNodeText(
  node: HtmlNode,
  components: Map<string, string>
): string {
  if (node.type === "text") {
    return typeof node.content === "string"
      ? node.content
      : "";
  }

  if (
    node.type === "tag" &&
    node.name === "component"
  ) {
    const attrs =
      node.attrs &&
      typeof node.attrs === "object"
        ? (node.attrs as { id?: unknown })
        : null;

    const id =
      typeof attrs?.id === "string"
        ? attrs.id
        : typeof attrs?.id === "number"
          ? String(attrs.id)
          : "";

    return id ? components.get(id) ?? "" : "";
  }

  if (Array.isArray(node.children)) {
    return node.children
      .map((child) => {
        const childNode = toNode(child);

        return childNode
          ? getNodeText(childNode, components)
          : "";
      })
      .join("");
  }

  return "";
}

function cleanMissionText(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .trim();
}

function flattenNodes(
  value: unknown,
  result: HtmlNode[] = []
): HtmlNode[] {
  if (Array.isArray(value)) {
    for (const child of value) {
      flattenNodes(child, result);
    }

    return result;
  }

  const node = toNode(value);

  if (!node) {
    return result;
  }

  result.push(node);

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      flattenNodes(child, result);
    }
  }

  return result;
}

/**
 * Extrae la lista que sigue al encabezado "Unlock Missions"
 * del árbol HTML de DLM. Los componentes `CharacterLink` y
 * `CardLink` se sustituyen por su nombre para no guardar
 * etiquetas rotas en la base de datos.
 */
function extractUnlockMissions(
  value: unknown
): string[] {
  const parsed =
    value && typeof value === "object"
      ? (value as ParsedMarkdownInformation)
      : null;

  const tree = Array.isArray(parsed?.htmlTree)
    ? parsed.htmlTree
    : [];

  const components = getComponentNames(
    parsed?.customComponents
  );

  const nodes = flattenNodes(tree);

  let headingIndex = -1;

  for (let index = 0; index < nodes.length; index += 1) {
    const text = cleanMissionText(
      getNodeText(nodes[index], components)
    ).toLowerCase();

    if (/^unlock missions\b/.test(text)) {
      headingIndex = index;

      break;
    }
  }

  if (headingIndex === -1) {
    return [];
  }

  let listNode: HtmlNode | null = null;

  for (
    let index = headingIndex + 1;
    index < nodes.length;
    index += 1
  ) {
    const node = nodes[index];

    if (
      node.type === "tag" &&
      node.name === "ul"
    ) {
      listNode = node;

      break;
    }
  }

  if (!listNode) {
    return [];
  }

  const missions: string[] = [];

  const seen = new Set<string>();

  const children = Array.isArray(
    listNode.children
  )
    ? listNode.children
    : [];

  for (const child of children) {
    const node = toNode(child);

    if (
      !node ||
      node.type !== "tag" ||
      node.name !== "li"
    ) {
      continue;
    }

    const mission = cleanMissionText(
      getNodeText(node, components)
    );

    if (!mission) {
      continue;
    }

    const key = mission.toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    missions.push(mission);
  }

  return missions;
}

function classifyReward(
  subSource: string
): "drop" | "levelUp" | null {
  const value = subSource
    .trim()
    .toLowerCase();

  if (
    value === "drop" ||
    value === "drops" ||
    value === "duel reward" ||
    value === "duel rewards"
  ) {
    return "drop";
  }

  if (/^level[\s-]+\d+$/.test(value)) {
    return "levelUp";
  }

  return null;
}

function getRewardBucket(
  index: RewardIndex,
  format: CardFormat,
  characterName: string
): RewardBuckets {
  const key = rewardKey(format, characterName);

  let bucket = index.get(key);

  if (!bucket) {
    bucket = {
      drop: new Set<string>(),

      levelUp: new Set<string>(),
    };

    index.set(key, bucket);
  }

  return bucket;
}

function indexCardRewards(
  index: RewardIndex,
  card: DlmCard
): void {
  const cardName = cleanName(card.name);

  if (!cardName) {
    return;
  }

  const format: CardFormat =
    card.rush === true ? "rush" : "speed";

  const obtain = Array.isArray(card.obtain)
    ? card.obtain
    : [];

  for (const rawEntry of obtain) {
    if (
      !rawEntry ||
      typeof rawEntry !== "object"
    ) {
      continue;
    }

    const entry = rawEntry as DlmObtainEntry;

    if (entry.type !== "characters") {
      continue;
    }

    const source =
      entry.source &&
      typeof entry.source === "object"
        ? (entry.source as { name?: unknown })
        : null;

    const characterName = cleanName(source?.name);

    if (!characterName) {
      continue;
    }

    const kind = classifyReward(
      cleanName(entry.subSource)
    );

    if (!kind) {
      continue;
    }

    getRewardBucket(
      index,
      format,
      characterName
    )[kind].add(cardName);
  }
}

async function fetchJsonArray(
  url: string,
  label: string,
  log: SyncLog,
  attempt = 1
): Promise<unknown[]> {
  let response: Response;

  try {
    response = await fetch(url, {
      headers: {
        accept: "application/json",

        "user-agent":
          "card-meta-characters-sync/1.0",
      },
    });
  } catch (error) {
    if (attempt < 4) {
      log(
        `   Reintentando ${label} (${attempt}/3): ${String(
          error
        )}`
      );

      await sleep(500 * attempt);

      return fetchJsonArray(
        url,
        label,
        log,
        attempt + 1
      );
    }

    throw error;
  }

  if (!response.ok) {
    if (
      (response.status >= 500 ||
        response.status === 429) &&
      attempt < 4
    ) {
      log(
        `   Reintentando ${label} (${attempt}/3): HTTP ${response.status}`
      );

      await sleep(500 * attempt);

      return fetchJsonArray(
        url,
        label,
        log,
        attempt + 1
      );
    }

    throw new Error(
      `${label}: HTTP ${response.status}`
    );
  }

  const payload: unknown =
    await response.json();

  if (!Array.isArray(payload)) {
    throw new Error(
      `${label}: respuesta no válida.`
    );
  }

  return payload;
}

async function fetchCharacterPage(
  page: number,
  log: SyncLog
): Promise<DlmCharacter[]> {
  const params = new URLSearchParams({
    page: String(page),

    limit: String(CHARACTER_PAGE_SIZE),

    fields: CHARACTER_FIELDS,
  });

  const rows = await fetchJsonArray(
    `${CHARACTERS_API_URL}?${params.toString()}`,
    `DLM characters página ${page}`,
    log
  );

  return rows as DlmCharacter[];
}

async function fetchCardPage(
  page: number,
  log: SyncLog
): Promise<DlmCard[]> {
  const params = new URLSearchParams({
    sort: "name",

    page: String(page),

    limit: String(CARD_PAGE_SIZE),

    fields: CARD_FIELDS,
  });

  const rows = await fetchJsonArray(
    `${CARDS_API_URL}?${params.toString()}`,
    `DLM cards página ${page}`,
    log
  );

  return rows as DlmCard[];
}

async function loadDlmCharacters(
  log: SyncLog
): Promise<DlmCharacter[]> {
  const characters = new Map<
    string,
    DlmCharacter
  >();

  for (
    let page = 1;
    page <= MAX_CHARACTER_PAGES;
    page += 1
  ) {
    const rows = await fetchCharacterPage(
      page,
      log
    );

    for (const row of rows) {
      const name = cleanName(row.name);

      if (!name) {
        continue;
      }

      const key = getNameKey(name);

      if (!characters.has(key)) {
        characters.set(key, row);
      }
    }

    if (rows.length < CHARACTER_PAGE_SIZE) {
      break;
    }
  }

  return [...characters.values()];
}

async function loadRewardIndex(
  log: SyncLog
): Promise<{
  index: RewardIndex;

  cards: number;
}> {
  const index: RewardIndex = new Map();

  let cards = 0;

  let page = 1;

  let done = false;

  while (!done && page <= MAX_CARD_PAGES) {
    const batchPages: number[] = [];

    for (
      let offset = 0;
      offset < CARD_FETCH_CONCURRENCY &&
      page + offset <= MAX_CARD_PAGES;
      offset += 1
    ) {
      batchPages.push(page + offset);
    }

    const batch = await Promise.all(
      batchPages.map((batchPage) =>
        fetchCardPage(batchPage, log)
      )
    );

    for (const rows of batch) {
      cards += rows.length;

      for (const row of rows) {
        indexCardRewards(index, row);
      }

      if (rows.length < CARD_PAGE_SIZE) {
        done = true;

        break;
      }
    }

    page += CARD_FETCH_CONCURRENCY;

    log(`   Cartas DLM leídas: ${cards}`);
  }

  return {
    index,

    cards,
  };
}

async function loadSkillIndex(): Promise<SkillIndex> {
  const rows = await prisma.skillMeta.findMany({
    select: {
      name: true,

      characters: true,

      format: true,
    },
  });

  const byCharacter = new Map<
    string,
    SkillIndexEntry
  >();

  const archiveByFormat: Record<
    CardFormat,
    string[]
  > = {
    speed: [],

    rush: [],
  };

  const archiveKeys: Record<
    CardFormat,
    Set<string>
  > = {
    speed: new Set<string>(),

    rush: new Set<string>(),
  };

  for (const row of rows) {
    const format: CardFormat =
      row.format === "rush" ? "rush" : "speed";

    const characters = Array.isArray(
      row.characters
    )
      ? row.characters
      : [];

    const names = new Map<string, string>();

    for (const rawName of characters) {
      const name = cleanName(rawName);

      if (!name) {
        continue;
      }

      names.set(getNameKey(name), name);
    }

    /*
     * Las Archive Skills son globales para todo el formato:
     * o no listan personajes (`characters.length === 0`) o
     * llevan "(Archive Skill)" en el nombre aunque DLM las
     * asocie a un único personaje.
     */
    const isArchive =
      characters.length === 0 ||
      /\(archive skill\)/i.test(row.name);

    if (isArchive) {
      const key = getNameKey(row.name);

      if (!archiveKeys[format].has(key)) {
        archiveKeys[format].add(key);

        archiveByFormat[format].push(row.name);
      }
    }

    if (names.size === 0) {
      continue;
    }

    const isExclusive = names.size === 1;

    for (const key of names.keys()) {
      let entry = byCharacter.get(key);

      if (!entry) {
        entry = {
          exclusive: [],

          generic: [],
        };

        byCharacter.set(key, entry);
      }

      const list = isExclusive
        ? entry.exclusive
        : entry.generic;

      if (
        !list.some(
          (skill) =>
            getNameKey(skill) ===
            getNameKey(row.name)
        )
      ) {
        list.push(row.name);
      }
    }
  }

  for (const entry of byCharacter.values()) {
    entry.exclusive = sortedUniqueNames(
      entry.exclusive
    );

    entry.generic = sortedUniqueNames(
      entry.generic
    );
  }

  archiveByFormat.speed = sortedUniqueNames(
    archiveByFormat.speed
  );

  archiveByFormat.rush = sortedUniqueNames(
    archiveByFormat.rush
  );

  return {
    byCharacter,

    archiveByFormat,
  };
}

function buildCardIdIndex(
  cards: readonly {
    id: number;
    name: string;
    format: string;
  }[]
): Map<string, number> {
  const index = new Map<string, number>();

  for (const card of cards) {
    const format: CardFormat =
      card.format === "rush" ? "rush" : "speed";

    const key = cardKey(format, card.name);

    if (!index.has(key)) {
      index.set(key, card.id);
    }
  }

  return index;
}

function resolveCardIds(
  names: readonly string[],
  format: CardFormat,
  cardIds: Map<string, number>,
  missing: Set<string>
): number[] {
  const ids: number[] = [];

  const seen = new Set<number>();

  for (const name of names) {
    const id = cardIds.get(
      cardKey(format, name)
    );

    if (id === undefined) {
      missing.add(`${format}: ${name}`);

      continue;
    }

    if (seen.has(id)) {
      continue;
    }

    seen.add(id);

    ids.push(id);
  }

  return ids;
}

function sortedNames(
  names: Iterable<string> | undefined
): string[] {
  return [...(names ?? [])].sort((a, b) =>
    a.localeCompare(b, "en")
  );
}

function sortedUniqueNames(
  names: Iterable<string>
): string[] {
  const unique = new Map<string, string>();

  for (const value of names) {
    const name = cleanName(value);

    if (!name) {
      continue;
    }

    const key = getNameKey(name);

    if (!unique.has(key)) {
      unique.set(key, name);
    }
  }

  return [...unique.values()].sort((a, b) =>
    a.localeCompare(b, "en")
  );
}

function uniqueSlug(
  root: string,
  usedSlugs: Set<string>
): string {
  let candidate = root;

  let suffix = 2;

  while (usedSlugs.has(candidate)) {
    candidate = `${root}-${suffix}`;

    suffix += 1;
  }

  return candidate;
}

function sameStringArray(
  a: readonly string[],
  b: readonly string[]
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (value, index) => value === b[index]
    )
  );
}

function sameNumberArray(
  a: readonly number[],
  b: readonly number[]
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (value, index) => value === b[index]
    )
  );
}

function buildUpdateData(
  existing: Character,
  data: CharacterData
): Prisma.CharacterUpdateInput {
  const update: Prisma.CharacterUpdateInput = {};

  if (existing.name !== data.name) {
    update.name = data.name;
  }

  if (existing.world !== data.world) {
    update.world = data.world;
  }

  if (
    data.portrait &&
    existing.portrait !== data.portrait
  ) {
    update.portrait = data.portrait;
  }

  if (
    data.unlockMissions.length > 0 &&
    !sameStringArray(
      existing.unlockMissions,
      data.unlockMissions
    )
  ) {
    update.unlockMissions = data.unlockMissions;
  }

  if (
    data.dropRewardCardIds.length > 0 &&
    !sameNumberArray(
      existing.dropRewardCardIds,
      data.dropRewardCardIds
    )
  ) {
    update.dropRewardCardIds =
      data.dropRewardCardIds;
  }

  if (
    data.levelUpRewardCardIds.length > 0 &&
    !sameNumberArray(
      existing.levelUpRewardCardIds,
      data.levelUpRewardCardIds
    )
  ) {
    update.levelUpRewardCardIds =
      data.levelUpRewardCardIds;
  }

  if (
    data.exclusiveSkills.length > 0 &&
    !sameStringArray(
      existing.exclusiveSkills,
      data.exclusiveSkills
    )
  ) {
    update.exclusiveSkills =
      data.exclusiveSkills;
  }

  if (
    data.genericSkills.length > 0 &&
    !sameStringArray(
      existing.genericSkills,
      data.genericSkills
    )
  ) {
    update.genericSkills =
      data.genericSkills;
  }

  return update;
}

export async function syncCharactersFromDlm(
  options: SyncCharactersOptions = {}
): Promise<SyncCharactersResult> {
  const log = resolveSyncLog(options.log);

  const dryRun = options.dryRun === true;

  log(
    "✨ Sincronizando personajes desde Duel Links Meta…"
  );

  const [
    characters,
    rewardData,
    skillIndex,
    existingRows,
    dbCards,
  ] = await Promise.all([
    loadDlmCharacters(log),

    loadRewardIndex(log),

    loadSkillIndex(),

    prisma.character.findMany(),

    prisma.card.findMany({
      select: {
        id: true,

        name: true,

        format: true,
      },
    }),
  ]);

  log(
    `👤 Personajes DLM: ${characters.length} · 🃏 Cartas leídas: ${rewardData.cards} · 🎯 Skills indexadas: ${skillIndex.byCharacter.size} · 🗂️ Archive: ${skillIndex.archiveByFormat.speed.length} speed / ${skillIndex.archiveByFormat.rush.length} rush`
  );

  const cardIds = buildCardIdIndex(dbCards);

  const byName = new Map<string, Character>();

  const bySlug = new Map<string, Character>();

  for (const row of existingRows) {
    byName.set(getNameKey(row.name), row);

    bySlug.set(row.slug, row);
  }

  const usedSlugs = new Set(
    existingRows.map((row) => row.slug)
  );

  const missingRewards = new Set<string>();

  const creates: CharacterData[] = [];

  const updates: CharacterUpdateOp[] = [];

  let unchanged = 0;

  let skipped = 0;

  for (const row of characters) {
    const name = cleanName(row.name);

    if (!name) {
      skipped += 1;

      continue;
    }

    const world = pickWorld(row.worlds);

    if (!world) {
      log(
        `   ⚠️  ${name}: mundo no reconocido, se omite.`
      );

      skipped += 1;

      continue;
    }

    const format = formatForWorld(world);

    const rewards = rewardData.index.get(
      rewardKey(format, name)
    );

    const dropRewardCardIds = resolveCardIds(
      sortedNames(rewards?.drop),
      format,
      cardIds,
      missingRewards
    );

    const levelUpRewardCardIds =
      resolveCardIds(
        sortedNames(rewards?.levelUp),
        format,
        cardIds,
        missingRewards
      );

    const unlockMissions =
      extractUnlockMissions(
        row.parsedMarkdownInformation
      );

    const skills =
      skillIndex.byCharacter.get(
        getNameKey(name)
      ) ?? EMPTY_SKILLS;

    const exclusiveSkills =
      sortedUniqueNames(skills.exclusive);

    const genericSkills = sortedUniqueNames([
      ...skills.generic,

      ...skillIndex.archiveByFormat[format],
    ]);

    const portrait = resolvePortrait(
      name,
      cleanName(row.thumbnailImage)
    );

    const slugRoot =
      slugifyCharacterName(name);

    const existing =
      byName.get(getNameKey(name)) ??
      bySlug.get(slugRoot);

    const data: CharacterData = {
      slug:
        existing?.slug ??
        uniqueSlug(slugRoot, usedSlugs),

      name,

      world,

      portrait,

      unlockMissions,

      dropRewardCardIds,

      levelUpRewardCardIds,

      exclusiveSkills,

      genericSkills,
    };

    if (!existing) {
      usedSlugs.add(data.slug);

      creates.push(data);

      continue;
    }

    const update = buildUpdateData(
      existing,
      data
    );

    if (Object.keys(update).length === 0) {
      unchanged += 1;

      continue;
    }

    updates.push({
      id: existing.id,

      create: data,

      update,
    });
  }

  if (missingRewards.size > 0) {
    log(
      `   ⚠️  Recompensas sin carta en el catálogo: ${missingRewards.size}`
    );

    for (const entry of [
      ...missingRewards,
    ].slice(0, 20)) {
      log(`      · ${entry}`);
    }
  }

  log(
    `📊 Nuevos: ${creates.length} · ✏️  Actualizados: ${updates.length} · ♻️  Sin cambios: ${unchanged} · ⚠️  Omitidos: ${skipped}`
  );

  if (dryRun) {
    log(
      "🔍 Modo dry-run: no se escribe nada. Usa sin --dry-run para aplicar."
    );

    return {
      created: creates.length,

      updated: updates.length,

      unchanged,

      total: characters.length,

      databaseTotal: existingRows.length,
    };
  }

  for (
    let index = 0;
    index < creates.length;
    index += WRITE_BATCH_SIZE
  ) {
    const batch = creates.slice(
      index,
      index + WRITE_BATCH_SIZE
    );

    await Promise.all(
      batch.map((data) =>
        prisma.character.upsert({
          where: {
            slug: data.slug,
          },

          create: data,

          update: data,
        })
      )
    );

    log(
      `   Creados ${Math.min(
        index + WRITE_BATCH_SIZE,
        creates.length
      )}/${creates.length}`
    );
  }

  for (
    let index = 0;
    index < updates.length;
    index += WRITE_BATCH_SIZE
  ) {
    const batch = updates.slice(
      index,
      index + WRITE_BATCH_SIZE
    );

    await Promise.all(
      batch.map(({ id, create, update }) =>
        prisma.character.upsert({
          where: {
            id,
          },

          create: {
            ...create,

            id,
          },

          update,
        })
      )
    );

    log(
      `   Actualizados ${Math.min(
        index + WRITE_BATCH_SIZE,
        updates.length
      )}/${updates.length}`
    );
  }

  const databaseTotal =
    await prisma.character.count();

  log(
    `✅ Personajes sincronizados: ${creates.length} insertados, ${updates.length} actualizados, ${unchanged} sin cambios. Total en BD: ${databaseTotal}.`
  );

  return {
    created: creates.length,

    updated: updates.length,

    unchanged,

    total: characters.length,

    databaseTotal,
  };
}
