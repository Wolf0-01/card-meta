import { Prisma } from "@prisma/client";

import {
  normalizeBanlistStatus,
  type BanlistStatus,
} from "../banlist";

import {
  slugifyCardName,
  uniqueCardSlug,
} from "../cardSlug";

import { prisma } from "../prisma";

import {
  resolveSyncLog,
  type SyncLog,
} from "./logger";

/**
 * Sincroniza el catálogo completo de Duel Links Meta con
 * PostgreSQL:
 *
 * - Actualiza las cartas Speed con los datos reales de Speed
 *   Duel (rareza, banlist, descripción, obtención, tipo…).
 * - Restaura como Speed las cartas compartidas que quedaron
 *   marcadas como Rush por error.
 * - Inserta las cartas oficiales que falten en Speed y Rush.
 *
 * La API mezcla Speed y Rush en el listado principal;
 * `?rush=false` está roto (solo devuelve 3 filas), así que se
 * pagina todo y se separa por la bandera `rush`.
 *
 * También incluye la restauración de artes alternativos de
 * Speed, que antes vivía en `scripts/syncSpeedAltArts.ts`.
 */

const API_BASE =
  "https://www.duellinksmeta.com/api/v1/cards";

const IMAGE_BASE =
  "https://s3.duellinksmeta.com/cards";

const CATALOG_PAGE_SIZE = 1000;

const CATALOG_MAX_PAGES = 40;

/**
 * Modo web (`/api/admin/sync`): solo se consultan las cartas
 * publicadas en los últimos meses. La API acepta `sort=-release`,
 * así que la primera página ya contiene los lanzamientos más
 * recientes y no hace falta recorrer el catálogo histórico.
 */
const QUICK_RELEASE_WINDOW_DAYS = 365;

const QUICK_PAGE_SIZE = 1000;

const QUICK_MAX_PAGES = 2;

/**
 * Las cartas anunciadas todavía no tienen datos de obtención,
 * así que no entran en la ventana reciente de `release`. Se
 * consultan aparte para que el modo rápido también las importe.
 */
const UNRELEASED_PAGE_SIZE = 1000;

const UNRELEASED_MAX_PAGES = 8;

const WRITE_BATCH_SIZE = 25;

const WRITE_CONCURRENCY = 3;

const ALT_ART_PAGE_SIZE = 100;

const ALT_ART_DEFAULT_TARGETS = [
  "Cyber Dragon",
  "Dark Magician Girl",
  "Super Polymerization",
];

export type SyncDlmCatalogMode =
  | "quick"
  | "full";

export interface SyncDlmCatalogOptions {
  /**
   * "quick" (panel web) actualiza solo las cartas recientes y
   * está pensado para completarse en pocos segundos.
   * "full" (CLI) recorre todo el catálogo histórico.
   */
  mode?: SyncDlmCatalogMode;

  dryRun?: boolean;

  log?: SyncLog;
}

export interface SyncDlmCatalogResult {
  mode: SyncDlmCatalogMode;

  speed: number;

  rush: number;

  updates: number;

  creates: number;

  unchanged: number;

  skippedConflicts: number;

  altArts: number;

  unreleased: number;
}

export interface SyncSpeedAltArtsOptions {
  dryRun?: boolean;

  all?: boolean;

  targets?: string[];

  log?: SyncLog;
}

export interface SyncSpeedAltArtsResult {
  updatedCards: number;

  upsertedArts: number;

  skipped: number;
}

interface DlmCard {
  _id?: unknown;

  konamiID?: unknown;

  name?: unknown;

  type?: unknown;

  monsterType?: unknown;

  race?: unknown;

  attribute?: unknown;

  level?: unknown;

  atk?: unknown;

  def?: unknown;

  description?: unknown;

  obtain?: unknown;

  rarity?: unknown;

  banStatus?: unknown;

  alternateArt?: unknown;

  rush?: unknown;

  release?: unknown;

  scale?: unknown;

  linkRating?: unknown;

  linkArrows?: unknown;
}

interface NormalizedCard {
  dlmId: string;

  name: string;

  nameKey: string;

  konamiId: number | null;

  type: string;

  frameType: string;

  attribute: string | null;

  level: number | null;

  attack: number | null;

  defense: number | null;

  rarity: string | null;

  banlistStatus: string | null;

  description: string | null;

  race: string | null;

  obtain: Prisma.InputJsonValue;

  image: string;

  scale: number | null;

  linkRating: number | null;

  linkMarkers:
    | Prisma.InputJsonValue
    | typeof Prisma.DbNull;

  alternateArt: boolean;

  releasedAt: Date | null;

  isReleased: boolean;
}

interface ExistingCard {
  id: number;

  name: string;

  slug: string;

  format: string;

  ygoproId: number | null;

  rarity: string | null;

  banlistStatus: string | null;

  description: string | null;

  obtain: Prisma.JsonValue;

  type: string;

  frameType: string | null;

  attribute: string | null;

  level: number | null;

  attack: number | null;

  defense: number | null;

  race: string | null;

  scale: number | null;

  linkRating: number | null;

  linkMarkers: Prisma.JsonValue;

  image: string | null;

  releasedAt: Date | null;

  isReleased: boolean;
}

interface DlmAltArtCard {
  _id?: unknown;
  konamiID?: unknown;
  name?: unknown;
  alternateArt?: unknown;
  rush?: unknown;
  release?: unknown;
  rarity?: unknown;
  type?: unknown;
}

interface SpeedEntry {
  dlmId: string;
  konamiId: string | null;
  name: string;
  nameKey: string;
  alternateArt: boolean;
  release: string | null;
  rarity: string | null;
  type: string | null;
}

function normalizeName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function toStringOrNull(
  value: unknown
): string | null {
  if (typeof value === "number") {
    return Number.isFinite(value)
      ? String(value)
      : null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    return trimmed.length > 0
      ? trimmed
      : null;
  }

  return null;
}

function toNumberOrNull(
  value: unknown
): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value)
      ? value
      : null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    if (!trimmed) {
      return null;
    }

    const parsed = Number(trimmed);

    return Number.isFinite(parsed)
      ? parsed
      : null;
  }

  return null;
}

function toKonamiId(
  value: unknown
): number | null {
  const parsed = toNumberOrNull(value);

  return parsed !== null &&
    Number.isSafeInteger(parsed) &&
    parsed > 0
    ? parsed
    : null;
}

function buildImageUrl(dlmId: string): string {
  return `${IMAGE_BASE}/${dlmId}_w420.webp`;
}

function sleep(ms: number) {
  return new Promise((resolve) =>
    setTimeout(resolve, ms)
  );
}

async function fetchCatalogPage(
  url: string,
  log: SyncLog,
  attempt = 1
): Promise<DlmCard[]> {
  let response: Response;

  try {
    response = await fetch(url, {
      headers: {
        accept: "application/json",

        "user-agent":
          "card-meta-catalog-sync/1.0",
      },
    });
  } catch (error) {
    if (attempt < 5) {
      log(
        `   Reintentando (${attempt}/4): ${String(
          error
        )}`
      );

      await sleep(500 * attempt);

      return fetchCatalogPage(
        url,
        log,
        attempt + 1
      );
    }

    throw error;
  }

  if (!response.ok) {
    /*
     * La API responde 404 al pedir una página posterior a la
     * última. Se trata como fin de paginación para que el
     * catálogo completo no se aborte antes de escribir.
     */
    if (response.status === 404) {
      return [];
    }

    if (response.status >= 500 && attempt < 5) {
      log(
        `   Reintentando (${attempt}/4): HTTP ${response.status}`
      );

      await sleep(500 * attempt);

      return fetchCatalogPage(
        url,
        log,
        attempt + 1
      );
    }

    throw new Error(
      `DLM ${url}: HTTP ${response.status}`
    );
  }

  const payload = (await response.json()) as unknown;

  if (!Array.isArray(payload)) {
    throw new Error(
      `DLM ${url}: respuesta no válida.`
    );
  }

  return payload as DlmCard[];
}

function mapCardType(
  type: string | null,
  monsterTypes: string[]
): {
  type: string;

  frameType: string;
} {
  const normalizedType =
    type?.toLowerCase() ?? "";

  if (normalizedType === "spell") {
    return {
      type: "Spell Card",

      frameType: "Spell",
    };
  }

  if (normalizedType === "trap") {
    return {
      type: "Trap Card",

      frameType: "Trap",
    };
  }

  if (normalizedType === "skill") {
    return {
      type: "Skill",

      frameType: "Skill",
    };
  }

  const tags = new Set(
    monsterTypes.map((value) =>
      value.toLowerCase()
    )
  );

  const frames: {
    tag: string;

    type: string;

    frameType: string;
  }[] = [
    {
      tag: "fusion",

      type: "Fusion Monster",

      frameType: "Fusion",
    },

    {
      tag: "ritual",

      type: "Ritual Monster",

      frameType: "Ritual",
    },

    {
      tag: "synchro",

      type: "Synchro Monster",

      frameType: "Synchro",
    },

    {
      tag: "xyz",

      type: "Xyz Monster",

      frameType: "Xyz",
    },

    {
      tag: "link",

      type: "Link Monster",

      frameType: "Link",
    },

    {
      tag: "pendulum",

      type: "Pendulum Monster",

      frameType: "Pendulum",
    },

    {
      tag: "maximum",

      type: "Maximum Monster",

      frameType: "Maximum",
    },
  ];

  for (const frame of frames) {
    if (tags.has(frame.tag)) {
      return {
        type: frame.type,

        frameType: frame.frameType,
      };
    }
  }

  if (tags.has("normal")) {
    return {
      type: "Normal Monster",

      frameType: "Normal",
    };
  }

  return {
    type: "Effect Monster",

    frameType: "Effect",
  };
}

const OBTAIN_CATEGORIES = new Set([
  "characters",
  "sets",
  "otherSources",
]);

function mapObtain(
  value: unknown
): Prisma.InputJsonValue {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set<string>();

  const entries: Prisma.InputJsonValue[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const record = item as Record<
      string,
      unknown
    >;

    const source = record.source;

    if (!source || typeof source !== "object") {
      continue;
    }

    const sourceRecord = source as Record<
      string,
      unknown
    >;

    const name = toStringOrNull(
      sourceRecord.name
    );

    if (!name) {
      continue;
    }

    /*
     * `source.type` identifica la fuente real (Main Box,
     * Structure Deck EX, Selection Box…). El `type` de la
     * entrada solo indica la categoría (characters, sets,
     * otherSources), así que se guardan ambos por separado.
     */
    const sourceType = toStringOrNull(
      sourceRecord.type
    );

    const rawCategory =
      toStringOrNull(record.type);

    const category =
      rawCategory &&
      OBTAIN_CATEGORIES.has(rawCategory)
        ? rawCategory
        : null;

    const type =
      sourceType &&
      sourceType !== category
        ? sourceType
        : null;

    const subSource =
      toStringOrNull(record.subSource);

    const amount =
      typeof record.amount === "number" &&
      Number.isFinite(record.amount)
        ? record.amount
        : null;

    const key = [
      name,
      type ?? "",
      category ?? "",
      subSource ?? "",
      amount ?? "",
    ].join("::");

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    entries.push({
      name,

      type,

      category,

      subSource,

      amount,
    });
  }

  return entries as Prisma.InputJsonValue;
}

function mapLinkMarkers(
  value: unknown
):
  | Prisma.InputJsonValue
  | typeof Prisma.DbNull {
  if (!Array.isArray(value)) {
    return Prisma.DbNull;
  }

  const markers = value.filter(
    (item): item is string =>
      typeof item === "string" &&
      item.trim().length > 0
  );

  return markers.length > 0
    ? (markers as Prisma.InputJsonValue)
    : Prisma.DbNull;
}

function normalizeCard(
  card: DlmCard
): NormalizedCard | null {
  const name = toStringOrNull(card.name);

  const dlmId = toStringOrNull(card._id);

  if (!name || !dlmId) {
    return null;
  }

  const monsterTypes = Array.isArray(
    card.monsterType
  )
    ? card.monsterType.filter(
        (value): value is string =>
          typeof value === "string"
      )
    : [];

  const mappedType = mapCardType(
    toStringOrNull(card.type),
    monsterTypes
  );

  return {
    dlmId,

    name,

    nameKey: normalizeName(name),

    konamiId: toKonamiId(card.konamiID),

    type: mappedType.type,

    frameType: mappedType.frameType,

    attribute: toStringOrNull(card.attribute),

    level: toNumberOrNull(card.level),

    attack: toNumberOrNull(card.atk),

    defense: toNumberOrNull(card.def),

    rarity: toStringOrNull(card.rarity),

    banlistStatus: normalizeBanlistStatus(
      card.banStatus
    ),

    description: toStringOrNull(
      card.description
    ),

    race: toStringOrNull(card.race),

    obtain: mapObtain(card.obtain),

    image: buildImageUrl(dlmId),

    scale: toNumberOrNull(card.scale),

    linkRating: toNumberOrNull(
      card.linkRating
    ),

    linkMarkers: mapLinkMarkers(
      card.linkArrows
    ),

    alternateArt: card.alternateArt === true,

    releasedAt: parseReleaseDate(
      card.release
    ),

    isReleased: isRowReleased(card),
  };
}

function scoreCard(card: DlmCard): number {
  let score = 0;

  if (card.alternateArt !== true) {
    score += 100;
  }

  /*
   * Una fila realmente lanzada debe ganar a una fila base
   * anunciada del mismo nombre, incluso si la base no trae
   * rareza ni datos de obtención.
   */
  if (isRowReleased(card)) {
    score += 50;
  }

  if (toStringOrNull(card.rarity)) {
    score += 20;
  }

  if (toStringOrNull(card.description)) {
    score += 10;
  }

  if (toKonamiId(card.konamiID) !== null) {
    score += 5;
  }

  if (toStringOrNull(card._id)) {
    score += 2;
  }

  return score;
}

const BANLIST_STATUS_PRIORITY: Record<
  BanlistStatus,
  number
> = {
  forbidden: 4,
  limited1: 3,
  limited2: 2,
  limited3: 1,
};

export function selectRepresentatives(
  cards: DlmCard[]
): NormalizedCard[] {
  const byName = new Map<
    string,
    DlmCard
  >();

  const releaseByKey = new Map<
    string,
    number
  >();

  const banlistByKey = new Map<
    string,
    BanlistStatus
  >();

  const releasedByKey = new Map<
    string,
    boolean
  >();

  const releasedRarityByKey = new Map<
    string,
    string
  >();

  for (const card of cards) {
    const name = toStringOrNull(card.name);

    if (!name) {
      continue;
    }

    const key = normalizeName(name);

    if (!key) {
      continue;
    }

    if (isRowReleased(card)) {
      releasedByKey.set(key, true);

      const rarity = toStringOrNull(
        card.rarity
      );

      if (
        rarity &&
        (!releasedRarityByKey.has(key) ||
          card.alternateArt !== true)
      ) {
        releasedRarityByKey.set(key, rarity);
      }
    }

    const banlistStatus = normalizeBanlistStatus(
      card.banStatus
    );

    if (banlistStatus) {
      const currentBanlistStatus =
        banlistByKey.get(key);

      if (
        !currentBanlistStatus ||
        BANLIST_STATUS_PRIORITY[banlistStatus] >
          BANLIST_STATUS_PRIORITY[
            currentBanlistStatus
          ]
      ) {
        banlistByKey.set(key, banlistStatus);
      }
    }

    const release = getReleaseTime(
      card.release
    );

    if (release !== null) {
      const currentRelease =
        releaseByKey.get(key);

      if (
        currentRelease === undefined ||
        release < currentRelease
      ) {
        releaseByKey.set(key, release);
      }
    }

    const current = byName.get(key);

    if (
      !current ||
      scoreCard(card) > scoreCard(current)
    ) {
      byName.set(key, card);
    }
  }

  return [...byName.entries()].flatMap(
    ([key, card]) => {
      const normalized = normalizeCard(card);

      if (!normalized) {
        return [];
      }

      normalized.isReleased =
        releasedByKey.get(key) === true;

      if (!normalized.rarity) {
        const fallbackRarity =
          releasedRarityByKey.get(key);

        if (fallbackRarity) {
          normalized.rarity = fallbackRarity;
        }
      }

      /*
       * La fila representativa puede no traer banStatus aunque
       * una de sus variantes alternateArt sí lo tenga. En ese
       * caso se propaga la limitación de la variante.
       */
      if (!normalized.banlistStatus) {
        const fallbackBanlistStatus =
          banlistByKey.get(key);

        if (fallbackBanlistStatus) {
          normalized.banlistStatus =
            fallbackBanlistStatus;
        }
      }

      /*
       * La fecha de la fila representativa puede faltar, pero
       * otra variante (por ejemplo un arte alternativo) sí
       * conserva la fecha original. Se usa la más antigua.
       */
      const release = releaseByKey.get(key);

      if (release !== undefined) {
        normalized.releasedAt = new Date(
          release
        );
      }

      return [normalized];
    }
  );
}

/**
 * Una fila de DLM pertenece a una carta realmente lanzada
 * cuando no es Rush y conserva al menos uno de los datos
 * oficiales de lanzamiento. Las filas del catálogo base de
 * YGOPRODeck no cumplen esta condición.
 */
function isReleasedSpeedRow(
  card: DlmCard
): boolean {
  if (card.rush === true) {
    return false;
  }

  return (
    Boolean(toStringOrNull(card.release)) ||
    Boolean(toStringOrNull(card.rarity)) ||
    (Array.isArray(card.obtain) &&
      card.obtain.length > 0)
  );
}

/**
 * Las filas Rush que devuelve su propio endpoint ya están
 * lanzadas; en Speed se exige algún dato oficial.
 */
function isRowReleased(card: DlmCard): boolean {
  return (
    card.rush === true ||
    isReleasedSpeedRow(card)
  );
}

function toSpeedEntry(
  row: DlmCard
): SpeedEntry | null {
  const dlmId = getString(row._id);

  const name = getString(row.name);

  if (!dlmId || !name) {
    return null;
  }

  const nameKey = normalizeName(name);

  if (!nameKey) {
    return null;
  }

  return {
    dlmId,

    konamiId: getString(row.konamiID),

    name,

    nameKey,

    alternateArt:
      row.alternateArt === true,

    release: getString(row.release),

    rarity: getString(row.rarity),

    type: getString(row.type),
  };
}

/**
 * Agrupa todas las filas Speed de un nombre real (incluidos
 * sus artes alternativos) para poder sincronizar `CardAltArt`
 * dentro del mismo proceso que el catálogo.
 */
function buildReleasedSpeedEntries(
  rows: DlmCard[]
): Map<string, SpeedEntry[]> {
  const groups = new Map<
    string,
    { rows: DlmCard[]; entries: SpeedEntry[] }
  >();

  /*
   * Las filas del listado normal y las de `alternateArt=true`
   * pueden solaparse; cada `_id` se procesa una sola vez.
   */
  const seenDlmIds = new Set<string>();

  for (const row of rows) {
    if (row.rush === true) {
      continue;
    }

    const entry = toSpeedEntry(row);

    if (!entry) {
      continue;
    }

    if (seenDlmIds.has(entry.dlmId)) {
      continue;
    }

    seenDlmIds.add(entry.dlmId);

    const group = groups.get(entry.nameKey);

    if (group) {
      group.rows.push(row);
      group.entries.push(entry);
    } else {
      groups.set(entry.nameKey, {
        rows: [row],
        entries: [entry],
      });
    }
  }

  const released = new Map<
    string,
    SpeedEntry[]
  >();

  for (const [key, group] of groups) {
    /*
     * Una carta con artes alternativos oficiales es real
     * aunque su fila base no entre en la ventana reciente.
     */
    if (
      group.rows.some(
        (row) =>
          row.alternateArt === true ||
          isReleasedSpeedRow(row)
      )
    ) {
      released.set(key, group.entries);
    }
  }

  return released;
}

async function loadCatalog(
  log: SyncLog
) {
  const speedRows: DlmCard[] = [];

  const rushRows: DlmCard[] = [];

  for (
    let page = 1;
    page <= CATALOG_MAX_PAGES;
    page += 1
  ) {
    const rows = await fetchCatalogPage(
      `${API_BASE}?sort=name&page=${page}&limit=${CATALOG_PAGE_SIZE}`,
      log
    );

    if (rows.length === 0) {
      break;
    }

    speedRows.push(...rows);

    log(
      `   listado completo página ${page}: ${rows.length} filas`
    );

    if (rows.length < CATALOG_PAGE_SIZE) {
      break;
    }
  }

  for (
    let page = 1;
    page <= CATALOG_MAX_PAGES;
    page += 1
  ) {
    const rows = await fetchCatalogPage(
      `${API_BASE}?rush=true&sort=name&page=${page}&limit=${CATALOG_PAGE_SIZE}`,
      log
    );

    if (rows.length === 0) {
      break;
    }

    rushRows.push(...rows);

    log(
      `   Rush página ${page}: ${rows.length} filas`
    );

    if (rows.length < CATALOG_PAGE_SIZE) {
      break;
    }
  }

  const speedOnlyRows = speedRows.filter(
    (row) => row.rush !== true
  );

  return {
    speed: selectRepresentatives(speedOnlyRows),

    rush: selectRepresentatives(rushRows),

    speedRows: speedOnlyRows,
  };
}

async function loadUnreleasedSpeedRows(
  log: SyncLog
): Promise<DlmCard[]> {
  const rows: DlmCard[] = [];

  for (
    let page = 1;
    page <= UNRELEASED_MAX_PAGES;
    page += 1
  ) {
    const payload = await fetchCatalogPage(
      `${API_BASE}?obtain.0%5B%24exists%5D=false&rush%5B%24ne%5D=true&sort=name&page=${page}&limit=${UNRELEASED_PAGE_SIZE}`,
      log
    );

    if (payload.length === 0) {
      break;
    }

    rows.push(...payload);

    log(
      `   anunciadas sin lanzar página ${page}: ${payload.length} filas`
    );

    if (payload.length < UNRELEASED_PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

function getReleaseTime(
  value: unknown
): number | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const time = Date.parse(value);

  return Number.isNaN(time) ? null : time;
}

function parseReleaseDate(
  value: unknown
): Date | null {
  const time = getReleaseTime(value);

  return time === null
    ? null
    : new Date(time);
}

/**
 * Descarga solo las cartas más recientes. La API ordena por
 * `release` descendente, así que se deja de paginar en cuanto
 * la última fila sale de la ventana reciente.
 */
async function loadRecentRows(
  baseParams: string,
  label: string,
  log: SyncLog
): Promise<DlmCard[]> {
  const cutoff =
    Date.now() -
    QUICK_RELEASE_WINDOW_DAYS *
      24 *
      60 *
      60 *
      1000;

  const rows: DlmCard[] = [];

  for (
    let page = 1;
    page <= QUICK_MAX_PAGES;
    page += 1
  ) {
    const payload = await fetchCatalogPage(
      `${API_BASE}?${baseParams}sort=-release&page=${page}&limit=${QUICK_PAGE_SIZE}`,
      log
    );

    if (payload.length === 0) {
      break;
    }

    rows.push(...payload);

    log(
      `   ${label} reciente página ${page}: ${payload.length} filas`
    );

    if (payload.length < QUICK_PAGE_SIZE) {
      break;
    }

    const oldest = getReleaseTime(
      payload[payload.length - 1]?.release
    );

    if (oldest !== null && oldest < cutoff) {
      break;
    }
  }

  return rows;
}

async function loadQuickCatalog(
  log: SyncLog
) {
  log(
    `⚡ Modo rápido: solo cartas publicadas en los últimos ${QUICK_RELEASE_WINDOW_DAYS} días (Speed + Rush en paralelo).`
  );

  const [speedRows, rushRows, unreleasedRows] =
    await Promise.all([
      loadRecentRows("", "Speed", log),
      loadRecentRows("rush=true&", "Rush", log),
      loadUnreleasedSpeedRows(log),
    ]);

  const speedOnlyRows = [
    ...speedRows,
    ...unreleasedRows,
  ].filter((row) => row.rush !== true);

  return {
    speed: selectRepresentatives(speedOnlyRows),

    rush: selectRepresentatives(rushRows),

    speedRows: speedOnlyRows,
  };
}

/**
 * DLM expone todas las ilustraciones alternativas con
 * `alternateArt=true`. Esta lista es independiente de la fecha
 * de lanzamiento de la carta base, así que permite completar
 * los ALT históricos aunque el modo rápido solo haya leído las
 * novedades recientes.
 */
async function loadOfficialAltArtRows(
  log: SyncLog
): Promise<DlmCard[]> {
  const rows: DlmCard[] = [];

  for (
    let page = 1;
    page <= CATALOG_MAX_PAGES;
    page += 1
  ) {
    const payload = await fetchCatalogPage(
      `${API_BASE}?alternateArt=true&sort=name&page=${page}&limit=${CATALOG_PAGE_SIZE}`,
      log
    );

    if (payload.length === 0) {
      break;
    }

    rows.push(...payload);

    log(
      `   artes alternativos página ${page}: ${payload.length} filas`
    );

    if (payload.length < CATALOG_PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

/**
 * Ejecuta escrituras por bloques con un pequeño grado de
 * concurrencia para no encadenar una transacción por lote.
 */
async function runWriteBatches<T>(
  items: T[],
  run: (batch: T[]) => Promise<unknown>
) {
  for (
    let index = 0;
    index < items.length;
    index += WRITE_BATCH_SIZE * WRITE_CONCURRENCY
  ) {
    const group: Promise<unknown>[] = [];

    for (
      let offset = index;
      offset <
      Math.min(
        index + WRITE_BATCH_SIZE * WRITE_CONCURRENCY,
        items.length
      );
      offset += WRITE_BATCH_SIZE
    ) {
      group.push(
        run(
          items.slice(
            offset,
            offset + WRITE_BATCH_SIZE
          )
        )
      );
    }

    await Promise.all(group);
  }
}

function jsonEqual(
  left: unknown,
  right: unknown
): boolean {
  return (
    JSON.stringify(left ?? null) ===
    JSON.stringify(right ?? null)
  );
}

function desiredFields(
  card: NormalizedCard,
  format: "speed" | "rush",
  ygoproId: number | null
) {
  return {
    format,

    ygoproId,

    rarity: card.rarity,

    banlistStatus: card.banlistStatus,

    description: card.description,

    obtain: card.obtain,

    type: card.type,

    frameType: card.frameType,

    attribute: card.attribute,

    level: card.level,

    attack: card.attack,

    defense: card.defense,

    race: card.race,

    scale: card.scale,

    linkRating: card.linkRating,

    linkMarkers: card.linkMarkers,

    image: card.image,

    releasedAt: card.releasedAt,

    isReleased: card.isReleased,
  };
}

function fieldsChanged(
  existing: ExistingCard,
  desired: ReturnType<typeof desiredFields>
): boolean {
  const keys = Object.keys(
    desired
  ) as (keyof typeof desired)[];

  return keys.some((key) => {
    if (key === "releasedAt") {
      return (
        (existing[key]?.getTime() ?? null) !==
        (desired[key]?.getTime() ?? null)
      );
    }

    if (key === "obtain") {
      return !jsonEqual(
        existing[key],
        desired[key]
      );
    }

    if (key === "linkMarkers") {
      const desiredValue =
        desired[key] === Prisma.DbNull
          ? null
          : desired[key];

      return !jsonEqual(
        existing[key],
        desiredValue
      );
    }

    return existing[key] !== desired[key];
  });
}

function resolveYgoproId(
  existing: ExistingCard | undefined,
  desired: number | null,
  owners: Map<number, number>
): number | null {
  if (desired === null) {
    return existing?.ygoproId ?? null;
  }

  const owner = owners.get(desired);

  if (
    owner !== undefined &&
    owner !== existing?.id
  ) {
    return existing?.ygoproId ?? null;
  }

  return desired;
}

/**
 * Genera un slug único por carta. Cuando una carta compartida
 * ya ocupa el slug base (normalmente la versión Speed), la
 * variante Rush recibe el sufijo `-rush` en lugar de un número
 * arbitrario.
 */
function buildCardSlug(
  name: string,
  format: "speed" | "rush",
  used: Set<string>
): string {
  const base = slugifyCardName(name) || "card";

  if (!used.has(base.toLowerCase())) {
    used.add(base.toLowerCase());

    return base;
  }

  if (format === "rush") {
    return uniqueCardSlug(`${base}-rush`, used);
  }

  return uniqueCardSlug(base, used);
}

export async function syncDlmCatalog(
  options: SyncDlmCatalogOptions = {}
): Promise<SyncDlmCatalogResult> {
  const log = resolveSyncLog(options.log);

  const dryRun = options.dryRun === true;

  const mode: SyncDlmCatalogMode =
    options.mode ?? "full";

  log(
    mode === "quick"
      ? "🃏 Sincronizando novedades del catálogo de Duel Links Meta…"
      : "🃏 Sincronizando catálogo completo de Duel Links Meta…"
  );

  const { speed, rush, speedRows } =
    mode === "quick"
      ? await loadQuickCatalog(log)
      : await loadCatalog(log);

  /*
   * `alternateArt=true` devuelve el catálogo completo de
   * ilustraciones alternativas (Speed + Rush). Así el modo
   * rápido también completa los ALT de cartas antiguas que
   * no entran en la ventana de lanzamientos recientes.
   */
  const officialAltArtRows =
    await loadOfficialAltArtRows(log);

  /*
   * Los `dlmId` del endpoint `alternateArt=true` identifican
   * las ilustraciones que nunca pueden ser el arte base. Sirve
   * tanto para asignar `isDefault` como para reparar cartas
   * cuyo `Card.image` quedó apuntando a un ALT.
   */
  const officialAltArtIds = new Set(
    officialAltArtRows.flatMap((row) => {
      const dlmId = getString(row._id);

      return dlmId ? [dlmId] : [];
    })
  );

  /*
   * Se conservan todas las filas Speed (no solo la
   * representativa) para restaurar los artes alternativos.
   */
  const speedEntriesByName =
    buildReleasedSpeedEntries([
      ...speedRows,
      ...officialAltArtRows,
    ]);

  log("");

  log(
    `📚 DLM: ${speed.length} nombres Speed · ${rush.length} nombres Rush`
  );

  const cards = (await prisma.card.findMany({
    select: {
      id: true,

      name: true,

      slug: true,

      format: true,

      ygoproId: true,

      rarity: true,

      banlistStatus: true,

      description: true,

      obtain: true,

      type: true,

      frameType: true,

      attribute: true,

      level: true,

      attack: true,

      defense: true,

      race: true,

      scale: true,

      linkRating: true,

      linkMarkers: true,

      image: true,

      releasedAt: true,

      isReleased: true,
    },
  })) as ExistingCard[];

  /*
   * Una misma carta puede existir en Speed y en Rush, así que
   * las filas existentes se indexan por (formato + nombre).
   */
  const byNameKeyFormat = new Map<
    string,
    ExistingCard[]
  >();

  for (const card of cards) {
    const key = `${card.format}::${normalizeName(
      card.name
    )}`;

    const list = byNameKeyFormat.get(key);

    if (list) {
      list.push(card);
    } else {
      byNameKeyFormat.set(key, [card]);
    }
  }

  const owners = new Map<number, number>();

  for (const card of cards) {
    if (card.ygoproId !== null) {
      owners.set(card.ygoproId, card.id);
    }
  }

  const usedSlugs = new Set(
    cards.map((card) =>
      card.slug.toLowerCase()
    )
  );

  const usedNameFormat = new Set(
    cards.map(
      (card) =>
        `${card.format}::${normalizeName(
          card.name
        )}`
    )
  );

  const updates: {
    card: ExistingCard;
    data: Prisma.CardUpdateInput;
  }[] = [];

  const creates: Prisma.CardCreateManyInput[] = [];

  let unchanged = 0;

  let skippedConflicts = 0;

  function findExisting(
    card: NormalizedCard,
    format: "speed" | "rush"
  ): ExistingCard | undefined {
    const candidates =
      byNameKeyFormat.get(
        `${format}::${card.nameKey}`
      ) ?? [];

    if (candidates.length === 0) {
      return undefined;
    }

    const exact = candidates.find(
      (candidate) => candidate.name === card.name
    );

    return (
      exact ??
      (candidates.length === 1
        ? candidates[0]
        : undefined)
    );
  }

  function planCard(
    card: NormalizedCard,
    format: "speed" | "rush"
  ) {
    /*
     * Las filas `alternateArt` solo alimentan `CardAltArt`.
     * Nunca deben crear ni modificar la carta base: la imagen,
     * la obtención y el resto de metadatos pertenecen siempre
     * a la fila no alternativa original.
     */
    if (card.alternateArt) {
      unchanged += 1;

      return;
    }

    const existing = findExisting(card, format);

    /*
     * Una carta ya lanzada en la base nunca debe degradarse a
     * "no lanzada" porque DLM devuelva una fila base anunciada.
     */
    if (
      existing?.isReleased &&
      !card.isReleased
    ) {
      unchanged += 1;

      return;
    }

    const ygoproId = resolveYgoproId(
      existing,
      card.konamiId,
      owners
    );

    const desired = desiredFields(
      card,
      format,
      ygoproId
    );

    /*
     * Si DLM no publica fecha para la fila elegida, se
     * conserva la que ya tuviera la carta en la base.
     */
    if (
      desired.releasedAt === null &&
      existing?.releasedAt
    ) {
      desired.releasedAt = existing.releasedAt;
    }

    if (existing) {
      if (fieldsChanged(existing, desired)) {
        updates.push({
          card: existing,

          data: desired,
        });

        if (ygoproId !== null) {
          owners.set(ygoproId, existing.id);
        }
      } else {
        unchanged += 1;
      }

      return;
    }

    const nameFormatKey = `${format}::${card.nameKey}`;

    if (usedNameFormat.has(nameFormatKey)) {
      skippedConflicts += 1;

      return;
    }

    const slug = buildCardSlug(
      card.name,
      format,
      usedSlugs
    );

    creates.push({
      name: card.name,

      slug,

      ...desired,
    });

    usedNameFormat.add(nameFormatKey);

    if (ygoproId !== null) {
      owners.set(ygoproId, -1);
    }
  }

  for (const card of speed) {
    planCard(card, "speed");
  }

  /*
   * Rush se procesa de forma independiente. Las cartas
   * compartidas con Speed ya no se omiten: cada formato
   * conserva su propia fila con su texto e imagen.
   */
  for (const card of rush) {
    planCard(card, "rush");
  }

  /*
   * Solo el modo completo conoce todo el catálogo histórico.
   * En ese modo se ocultan las filas Speed que no existen en
   * DLM; en modo rápido nunca se marcan cartas como no
   * lanzadas para no ocultar histórico por una ventana corta.
   */
  const realSpeedNames =
    mode === "full"
      ? new Set(speedEntriesByName.keys())
      : null;

  const unreleasedIds =
    realSpeedNames === null
      ? []
      : cards
          .filter(
            (card) =>
              card.format === "speed" &&
              card.isReleased &&
              !realSpeedNames.has(
                normalizeName(card.name)
              )
          )
          .map((card) => card.id);

  const existingSpeedNames = new Set(
    cards
      .filter((card) => card.format === "speed")
      .map((card) => normalizeName(card.name))
  );

  const createdSpeedNames = new Set(
    creates
      .filter((card) => card.format === "speed")
      .map((card) =>
        normalizeName(String(card.name))
      )
  );

  const plannedAltArts = [
    ...speedEntriesByName.entries(),
  ].reduce((total, [key, entries]) => {
    if (
      !existingSpeedNames.has(key) &&
      !createdSpeedNames.has(key)
    ) {
      return total;
    }

    return total + entries.length;
  }, 0);

  log(
    `✏️  Actualizaciones: ${updates.length} · Sin cambios: ${unchanged}`
  );

  log(
    `➕ Cartas nuevas: ${creates.length} · Conflictos omitidos: ${skippedConflicts}`
  );

  log(
    `🎨 Artes Speed: ${plannedAltArts} · Speed no lanzadas ocultas: ${unreleasedIds.length}`
  );

  const result: SyncDlmCatalogResult = {
    mode,

    speed: speed.length,

    rush: rush.length,

    updates: updates.length,

    creates: creates.length,

    unchanged,

    skippedConflicts,

    altArts: plannedAltArts,

    unreleased: unreleasedIds.length,
  };

  if (dryRun) {
    log("🔍 Modo dry-run: no se escribió nada.");

    return result;
  }

  log(
    `💾 Aplicando ${updates.length} actualizaciones en lotes de ${WRITE_BATCH_SIZE}...`
  );

  await runWriteBatches(updates, (batch) =>
    prisma.$transaction(
      batch.map(({ card, data }) =>
        prisma.card.update({
          where: {
            id: card.id,
          },

          data,
        })
      )
    )
  );

  if (creates.length > 0) {
    log(
      `💾 Insertando ${creates.length} cartas nuevas en lotes de ${WRITE_BATCH_SIZE}...`
    );

    await runWriteBatches(
      creates,
      (batch) =>
        prisma.card.createMany({
          data: batch,

          skipDuplicates: true,
        })
    );
  }

  if (unreleasedIds.length > 0) {
    log(
      `💾 Ocultando ${unreleasedIds.length} cartas Speed no lanzadas...`
    );

    await runWriteBatches(
      unreleasedIds,
      (batch) =>
        prisma.card.updateMany({
          where: {
            id: {
              in: batch,
            },
          },

          data: {
            isReleased: false,
          },
        })
    );
  }

  if (speedEntriesByName.size > 0) {
    const speedCards =
      await prisma.card.findMany({
        where: {
          format: "speed",
        },

        select: {
          id: true,
          name: true,
        },
      });

    const cardIdByName = new Map(
      speedCards.map((card) => [
        normalizeName(card.name),
        card.id,
      ])
    );

    const baseDlmIdByKey = new Map(
      speed.map((card) => [
        card.nameKey,
        card.dlmId,
      ])
    );

    const altArtRows: {
      cardId: number;
      dlmId: string;
      konamiId: string | null;
      image: string;
      isDefault: boolean;
    }[] = [];

    for (const [
      key,
      entries,
    ] of speedEntriesByName) {
      const cardId = cardIdByName.get(key);

      if (!cardId) {
        continue;
      }

      const baseDlmId =
        baseDlmIdByKey.get(key);

      const ordered = sortEntries(entries);

      /*
       * El arte base debe ser siempre una fila que no venga
       * del endpoint `alternateArt=true`. En modo rápido puede
       * que la única fila reciente sea un ALT: en ese caso no
       * se marca ninguna variante como default y se conserva el
       * default que ya tuviera la BD.
       */
      const base =
        ordered.find(
          (entry) =>
            entry.dlmId === baseDlmId &&
            !officialAltArtIds.has(entry.dlmId)
        ) ??
        ordered.find(
          (entry) =>
            !officialAltArtIds.has(entry.dlmId)
        ) ??
        ordered.find(
          (entry) => !entry.alternateArt
        );

      for (const entry of ordered) {
        altArtRows.push({
          cardId,

          dlmId: entry.dlmId,

          konamiId: entry.konamiId,

          image: buildImageUrl(entry.dlmId),

          isDefault: base
            ? entry.dlmId === base.dlmId
            : false,
        });
      }
    }

    if (altArtRows.length > 0) {
      log(
        `💾 Sincronizando ${altArtRows.length} artes Speed en lotes de ${WRITE_BATCH_SIZE}...`
      );

      await runWriteBatches(
        altArtRows,
        (batch) =>
          prisma.$transaction(
            batch.map((row) =>
              prisma.cardAltArt.upsert({
                where: {
                  dlmId: row.dlmId,
                },

                create: row,

                update: {
                  cardId: row.cardId,
                  konamiId: row.konamiId,
                  image: row.image,
                  isDefault: row.isDefault,
                },
              })
            )
          )
      );

      result.altArts = altArtRows.length;
    } else {
      result.altArts = 0;
    }

    /*
     * Reparación automática: sincronizaciones anteriores podían
     * dejar `Card.image` apuntando a una ilustración ALT. Aquí
     * se busca la fila que no pertenece al endpoint
     * `alternateArt=true` (la base real) y se restaura tanto la
     * imagen como el flag `isDefault`.
     */
    const cardsWithAltArts =
      await prisma.card.findMany({
        where: {
          format: "speed",

          altArts: {
            some: {},
          },
        },

        select: {
          id: true,

          image: true,

          altArts: {
            select: {
              id: true,

              dlmId: true,

              image: true,

              isDefault: true,
            },
          },
        },
      });

    const imageRepairs: {
      id: number;
      image: string;
    }[] = [];

    const defaultRepairs: {
      cardId: number;
      baseArtId: string;
    }[] = [];

    for (const card of cardsWithAltArts) {
      const baseArts = card.altArts.filter(
        (art) =>
          !officialAltArtIds.has(art.dlmId)
      );

      if (baseArts.length === 0) {
        continue;
      }

      const baseArt =
        baseArts.find(
          (art) => art.image === card.image
        ) ??
        baseArts.find((art) => art.isDefault) ??
        baseArts[0];

      const baseImage = buildImageUrl(
        baseArt.dlmId
      );

      if (card.image !== baseImage) {
        imageRepairs.push({
          id: card.id,

          image: baseImage,
        });
      }

      const hasForeignDefault =
        card.altArts.some(
          (art) =>
            art.isDefault &&
            art.id !== baseArt.id
        );

      if (
        !baseArt.isDefault ||
        hasForeignDefault
      ) {
        defaultRepairs.push({
          cardId: card.id,

          baseArtId: baseArt.id,
        });
      }
    }

    if (imageRepairs.length > 0) {
      log(
        `🩹 Restaurando imagen base de ${imageRepairs.length} carta(s)…`
      );

      await runWriteBatches(
        imageRepairs,
        (batch) =>
          prisma.$transaction(
            batch.map((repair) =>
              prisma.card.update({
                where: {
                  id: repair.id,
                },

                data: {
                  image: repair.image,
                },
              })
            )
          )
      );
    }

    if (defaultRepairs.length > 0) {
      log(
        `🩹 Normalizando arte por defecto de ${defaultRepairs.length} carta(s)…`
      );

      await runWriteBatches(
        defaultRepairs,
        (batch) =>
          prisma.$transaction(
            batch.flatMap((repair) => [
              prisma.cardAltArt.updateMany({
                where: {
                  cardId: repair.cardId,
                },

                data: {
                  isDefault: false,
                },
              }),

              prisma.cardAltArt.update({
                where: {
                  id: repair.baseArtId,
                },

                data: {
                  isDefault: true,
                },
              }),
            ])
          )
      );
    }
  }

  const [total, byFormat] = await Promise.all([
    prisma.card.count(),

    prisma.card.groupBy({
      by: ["format"],

      _count: {
        _all: true,
      },
    }),
  ]);

  log("");

  log(
    `✅ Catálogo sincronizado. Total: ${total} cartas`
  );

  for (const row of byFormat) {
    log(`   ${row.format}: ${row._count._all}`);
  }

  return result;
}

function getString(value: unknown): string | null {
  if (typeof value === "number") {
    return Number.isFinite(value)
      ? String(value)
      : null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    return trimmed.length > 0
      ? trimmed
      : null;
  }

  return null;
}

function getNumericId(
  value: string | null
): number | null {
  if (!value || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  return Number.isSafeInteger(parsed)
    ? parsed
    : null;
}

async function fetchAltArtPage(
  page: number
): Promise<DlmAltArtCard[]> {
  const url = `${API_BASE}?sort=name&page=${page}&limit=${ALT_ART_PAGE_SIZE}`;

  const response = await fetch(url, {
    headers: {
      accept: "application/json",

      "user-agent":
        "card-meta-alt-art-sync/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(
      `DLM página ${page}: HTTP ${response.status}`
    );
  }

  const payload = (await response.json()) as unknown;

  if (!Array.isArray(payload)) {
    throw new Error(
      `DLM página ${page}: respuesta no válida.`
    );
  }

  return payload as DlmAltArtCard[];
}

async function loadSpeedCards(
  log: SyncLog
) {
  const byName = new Map<
    string,
    SpeedEntry[]
  >();

  let total = 0;

  for (let page = 1; ; page += 1) {
    const rows = await fetchAltArtPage(page);

    if (rows.length === 0) {
      break;
    }

    total += rows.length;

    for (const row of rows) {
      if (row.rush === true) {
        continue;
      }

      const dlmId = getString(row._id);

      const name = getString(row.name);

      if (!dlmId || !name) {
        continue;
      }

      const nameKey = normalizeName(name);

      if (!nameKey) {
        continue;
      }

      const entry: SpeedEntry = {
        dlmId,
        konamiId: getString(row.konamiID),
        name,
        nameKey,
        alternateArt:
          row.alternateArt === true,
        release: getString(row.release),
        rarity: getString(row.rarity),
        type: getString(row.type),
      };

      const list = byName.get(nameKey);

      if (list) {
        list.push(entry);
      } else {
        byName.set(nameKey, [entry]);
      }
    }

    log(
      `   página ${page}: ${rows.length} filas (Speed acumuladas: ${total})`
    );

    if (rows.length < ALT_ART_PAGE_SIZE) {
      break;
    }
  }

  return { byName, total };
}

function sortEntries(
  entries: SpeedEntry[]
): SpeedEntry[] {
  return [...entries].sort((a, b) => {
    if (a.alternateArt !== b.alternateArt) {
      return a.alternateArt ? 1 : -1;
    }

    const releaseA = a.release ?? "";
    const releaseB = b.release ?? "";

    if (releaseA !== releaseB) {
      return releaseA.localeCompare(releaseB);
    }

    return a.dlmId.localeCompare(b.dlmId);
  });
}

export async function syncSpeedAltArts(
  options: SyncSpeedAltArtsOptions = {}
): Promise<SyncSpeedAltArtsResult> {
  const log = resolveSyncLog(options.log);

  const dryRun = options.dryRun === true;

  const syncAll = options.all === true;

  const targets =
    options.targets && options.targets.length > 0
      ? options.targets
      : ALT_ART_DEFAULT_TARGETS;

  log(
    "🎨 Sincronizando artes Speed desde Duel Links Meta…"
  );

  const { byName, total } =
    await loadSpeedCards(log);

  log("");

  log(
    `📚 Filas DLM leídas: ${total} · nombres Speed únicos: ${byName.size}`
  );

  const namesToSync = syncAll
    ? [...byName.keys()]
    : targets.map(normalizeName);

  if (namesToSync.length === 0) {
    log("⚠️  No hay nombres que sincronizar.");

    return {
      updatedCards: 0,

      upsertedArts: 0,

      skipped: 0,
    };
  }

  const cards = await prisma.card.findMany({
    select: {
      id: true,
      name: true,
      format: true,
      ygoproId: true,
      image: true,
    },
  });

  /*
   * Solo los registros Speed pueden recibir los artes Speed.
   * Si una carta existe también en Rush, nunca debe elegirse
   * esa fila por error.
   */
  const cardByName = new Map<
    string,
    (typeof cards)[number]
  >();

  for (const card of cards) {
    if (card.format !== "speed") {
      continue;
    }

    cardByName.set(
      normalizeName(card.name),
      card
    );
  }

  const ygoproOwners = new Map<
    number,
    { id: number; name: string }
  >();

  for (const card of cards) {
    if (card.ygoproId !== null) {
      ygoproOwners.set(card.ygoproId, {
        id: card.id,
        name: card.name,
      });
    }
  }

  let updatedCards = 0;
  let upsertedArts = 0;
  let skipped = 0;

  for (const nameKey of namesToSync) {
    const entries = byName.get(nameKey);

    if (!entries || entries.length === 0) {
      log(
        `   ⚠️  ${nameKey}: sin resultados Speed en DLM`
      );

      skipped += 1;

      continue;
    }

    const card = cardByName.get(nameKey);

    if (!card) {
      log(
        `   ⚠️  ${nameKey}: no existe en la base de datos`
      );

      skipped += 1;

      continue;
    }

    const ordered = sortEntries(entries);

    /*
     * Solo una fila no alternativa puede ser el arte base.
     * Si el endpoint no trae la fila base, se conserva la que
     * ya tenga la carta y no se toca `Card.image`.
     */
    const base = ordered.find(
      (entry) => !entry.alternateArt
    );

    const baseKonamiId = base
      ? getNumericId(base.konamiId)
      : null;

    const owner =
      baseKonamiId !== null
        ? ygoproOwners.get(baseKonamiId)
        : undefined;

    const ygoproId =
      baseKonamiId !== null &&
      (!owner || owner.id === card.id)
        ? baseKonamiId
        : card.ygoproId;

    log("");

    log(
      `   ${card.name}: ${ordered.length} arte(s) · formato ${card.format} → speed`
    );

    log(
      `      base ${base?.dlmId ?? "sin fila base"} · ygoproId ${card.ygoproId} → ${ygoproId}`
    );

    if (!dryRun) {
      await prisma.card.update({
        where: { id: card.id },

        data: {
          format: "speed",
          ygoproId,
          ...(base
            ? { image: buildImageUrl(base.dlmId) }
            : {}),
        },
      });
    }

    updatedCards += 1;

    for (const entry of ordered) {
      if (!dryRun) {
        await prisma.cardAltArt.upsert({
          where: { dlmId: entry.dlmId },

          create: {
            cardId: card.id,
            dlmId: entry.dlmId,
            konamiId: entry.konamiId,
            image: buildImageUrl(entry.dlmId),
            isDefault: !entry.alternateArt,
          },

          update: {
            cardId: card.id,
            konamiId: entry.konamiId,
            image: buildImageUrl(entry.dlmId),
            isDefault: !entry.alternateArt,
          },
        });
      }

      upsertedArts += 1;
    }
  }

  log("");

  log(
    `✅ Cartas corregidas: ${updatedCards} · artes sincronizados: ${upsertedArts} · omitidas: ${skipped}`
  );

  if (dryRun) {
    log("🔍 Modo dry-run: no se escribió nada.");
  }

  return {
    updatedCards,

    upsertedArts,

    skipped,
  };
}

