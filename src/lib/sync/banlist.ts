import {
  normalizeBanlistStatus,
  type BanlistStatus,
} from "../banlist";

import { prisma } from "../prisma";

import {
  resolveSyncLog,
  type SyncLog,
} from "./logger";

/**
 * Sincroniza la banlist de Duel Links (Speed Duel) desde
 * la API de Duel Links Meta.
 *
 * La API expone el estado real únicamente al filtrar por
 * `banStatus`, así que se hace una consulta por cada valor
 * oficial: Forbidden, Limited 1, Limited 2 y Limited 3.
 */

const API_BASE =
  "https://www.duellinksmeta.com/api/v1/cards";

const PAGE_SIZE = 1000;

const MAX_PAGES = 10;

const WRITE_BATCH_SIZE = 50;

const STATUS_QUERIES: {
  query: string;
  status: BanlistStatus;
}[] = [
  { query: "Forbidden", status: "forbidden" },
  { query: "Limited 1", status: "limited1" },
  { query: "Limited 2", status: "limited2" },
  { query: "Limited 3", status: "limited3" },
];

const STATUS_PRIORITY: Record<
  BanlistStatus,
  number
> = {
  forbidden: 4,
  limited1: 3,
  limited2: 2,
  limited3: 1,
};

export interface SyncBanlistOptions {
  dryRun?: boolean;

  log?: SyncLog;
}

export interface SyncBanlistResult {
  cards: number;

  matchesByKonamiId: number;

  matchesByName: number;

  updates: number;

  totals: Record<BanlistStatus, number>;
}

interface DlmBanlistCard {
  name?: unknown;

  konamiID?: unknown;

  rush?: boolean;
}

export interface BanlistIndex {
  speedByKonamiId: Map<string, BanlistStatus>;

  speedByName: Map<string, BanlistStatus>;

  rushByKonamiId: Map<string, BanlistStatus>;

  rushByName: Map<string, BanlistStatus>;
}

function createBanlistIndex(): BanlistIndex {
  return {
    speedByKonamiId: new Map(),

    speedByName: new Map(),

    rushByKonamiId: new Map(),

    rushByName: new Map(),
  };
}

function keepHigherPriority(
  current: BanlistStatus | undefined,
  next: BanlistStatus
): BanlistStatus {
  if (!current) {
    return next;
  }

  return STATUS_PRIORITY[next] >
    STATUS_PRIORITY[current]
    ? next
    : current;
}

function addToMap(
  map: Map<string, BanlistStatus>,
  key: string,
  status: BanlistStatus
) {
  map.set(key, keepHigherPriority(map.get(key), status));
}

export function addBanlistRow(
  index: BanlistIndex,
  row: DlmBanlistCard,
  status: BanlistStatus
) {
  const isRush = Boolean(row.rush);

  const byKonamiId = isRush
    ? index.rushByKonamiId
    : index.speedByKonamiId;

  const byName = isRush
    ? index.rushByName
    : index.speedByName;

  const konamiId = getKonamiId(row.konamiID);

  if (konamiId) {
    addToMap(byKonamiId, konamiId, status);
  }

  const name =
    typeof row.name === "string"
      ? row.name
      : "";

  const normalized = normalizeName(name);

  if (normalized) {
    addToMap(byName, normalized, status);
  }
}

export function resolveBanlistStatus(
  index: BanlistIndex,
  card: {
    format: string;
    name: string;
    ygoproId: number | null;
  }
): BanlistStatus | null {
  const isRush = card.format === "rush";

  const byKonamiId = isRush
    ? index.rushByKonamiId
    : index.speedByKonamiId;

  const byName = isRush
    ? index.rushByName
    : index.speedByName;

  return (
    (card.ygoproId !== null
      ? byKonamiId.get(String(card.ygoproId))
      : undefined) ??
    byName.get(normalizeName(card.name)) ??
    null
  );
}

function normalizeName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function getKonamiId(value: unknown): string | null {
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

function sleep(ms: number) {
  return new Promise((resolve) =>
    setTimeout(resolve, ms)
  );
}

async function fetchPage(
  query: string,
  page: number,
  log: SyncLog,
  attempt = 1
): Promise<DlmBanlistCard[]> {
  const url = `${API_BASE}?banStatus=${encodeURIComponent(
    query
  )}&sort=name&page=${page}&limit=${PAGE_SIZE}`;

  let response: Response;

  try {
    response = await fetch(url, {
      headers: {
        accept: "application/json",

        "user-agent":
          "card-meta-banlist-sync/1.0",
      },
    });
  } catch (error) {
    if (attempt < 5) {
      log(
        `   Reintentando ${query} página ${page} (${attempt}/4): ${String(
          error
        )}`
      );

      await sleep(500 * attempt);

      return fetchPage(
        query,
        page,
        log,
        attempt + 1
      );
    }

    throw error;
  }

  if (!response.ok) {
    if (response.status >= 500 && attempt < 5) {
      log(
        `   Reintentando ${query} página ${page} (${attempt}/4): HTTP ${response.status}`
      );

      await sleep(500 * attempt);

      return fetchPage(
        query,
        page,
        log,
        attempt + 1
      );
    }

    throw new Error(
      `DLM ${query} página ${page}: HTTP ${response.status}`
    );
  }

  const payload = (await response.json()) as unknown;

  if (!Array.isArray(payload)) {
    throw new Error(
      `DLM ${query} página ${page}: respuesta no válida.`
    );
  }

  return payload as DlmBanlistCard[];
}

async function loadBanlist(log: SyncLog) {
  const index = createBanlistIndex();

  const totals: Record<BanlistStatus, number> = {
    forbidden: 0,
    limited1: 0,
    limited2: 0,
    limited3: 0,
  };

  for (const { query, status } of STATUS_QUERIES) {
    let fetched = 0;

    for (
      let page = 1;
      page <= MAX_PAGES;
      page += 1
    ) {
      const rows = await fetchPage(
        query,
        page,
        log
      );

      if (rows.length === 0) {
        break;
      }

      fetched += rows.length;

      for (const row of rows) {
        addBanlistRow(index, row, status);
      }

      if (rows.length < PAGE_SIZE) {
        break;
      }
    }

    totals[status] = fetched;

    log(`   ${query}: ${fetched} entradas`);
  }

  return {
    index,
    totals,
  };
}

export async function syncBanlist(
  options: SyncBanlistOptions = {}
): Promise<SyncBanlistResult> {
  const log = resolveSyncLog(options.log);

  const dryRun = options.dryRun === true;

  log("🃏 Sincronizando banlist de Duel Links…");

  const { index, totals } =
    await loadBanlist(log);

  const cards = await prisma.card.findMany({
    select: {
      id: true,

      name: true,

      ygoproId: true,

      format: true,

      banlistStatus: true,
    },
  });

  const updates: {
    id: number;
    from: BanlistStatus | null;
    to: BanlistStatus | null;
  }[] = [];

  for (const card of cards) {
    const desired = resolveBanlistStatus(
      index,
      card
    );

    const current = normalizeBanlistStatus(
      card.banlistStatus
    );

    if (desired !== current) {
      updates.push({
        id: card.id,
        from: current,
        to: desired,
      });
    }
  }

  log("");

  log(`📚 Cartas locales: ${cards.length}`);

  const matchesByKonamiId =
    index.speedByKonamiId.size +
    index.rushByKonamiId.size;

  const matchesByName =
    index.speedByName.size +
    index.rushByName.size;

  log(
    `🎯 Coincidencias en la API: ${matchesByKonamiId} por Konami ID (Speed ${index.speedByKonamiId.size} · Rush ${index.rushByKonamiId.size}), ${matchesByName} por nombre (Speed ${index.speedByName.size} · Rush ${index.rushByName.size})`
  );

  log(
    `✏️  Cambios pendientes: ${updates.length}`
  );

  const result: SyncBanlistResult = {
    cards: cards.length,

    matchesByKonamiId,

    matchesByName,

    updates: updates.length,

    totals,
  };

  if (dryRun) {
    log(
      "🔍 Modo dry-run: no se escribe nada. Usa sin --dry-run para aplicar."
    );

    return result;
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

    await prisma.$transaction(
      batch.map((update) =>
        prisma.card.update({
          where: {
            id: update.id,
          },

          data: {
            banlistStatus: update.to,
          },
        })
      )
    );
  }

  log(
    `✅ Banlist aplicada a ${updates.length} cartas.`
  );

  log(
    `   Forbidden: ${totals.forbidden} · Limited 1: ${totals.limited1} · Limited 2: ${totals.limited2} · Limited 3: ${totals.limited3}`
  );

  return result;
}
