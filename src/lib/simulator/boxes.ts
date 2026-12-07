import { prisma } from "@/lib/prisma";

import {
  normalizeRarity,
  type CardRarity,
} from "@/components/cards/cardRarity";

import { normalizeBanlistStatus } from "@/lib/banlist";

import {
  normalizeDuelFormat,
  type DuelFormat,
} from "@/lib/duelFormat";

import { slugifySetName } from "@/lib/setSlug";

import {
  SIMULATOR_BOX_TYPES,
  SIMULATOR_RARITY_ORDER,
  type SimulatorBoxCard,
  type SimulatorBoxDetails,
  type SimulatorBoxSummary,
  type SimulatorBoxType,
} from "./types";

const CACHE_TTL_MS = 60_000;

interface BoxRow {
  name: string;

  type: string | null;

  format: string;

  cardCount: number;

  copies: number;
}

interface ObtainEntry {
  name: string;

  type: string | null;

  amount: number | null;
}

interface SetMetaRow {
  slug: string;

  bannerUrl: string | null;

  releasedAt: Date | null;
}

let boxesCache: {
  data: SimulatorBoxSummary[];
  expiresAt: number;
} | null = null;

const boxDetailsCache = new Map<
  string,
  {
    data: SimulatorBoxDetails;
    expiresAt: number;
  }
>();

/**
 * Copias de reserva cuando una entrada de `obtain` no trae
 * `amount`. Los datos reales de DLM casi siempre incluyen el
 * número exacto de copias; este mapa mantiene el simulador
 * funcional con filas antiguas.
 */
const FALLBACK_COPIES: Record<
  SimulatorBoxType,
  Record<CardRarity, number>
> = {
  "Main Box": {
    UR: 1,
    SR: 2,
    R: 6,
    N: 8,
  },

  "Mini Box": {
    UR: 1,
    SR: 1,
    R: 4,
    N: 6,
  },

  "Selection Box": {
    UR: 1,
    SR: 1,
    R: 3,
    N: 6,
  },

  "Deck Build Box": {
    UR: 1,
    SR: 1,
    R: 3,
    N: 6,
  },
};

export function isSimulatorBoxType(
  value: unknown
): value is SimulatorBoxType {
  return (
    typeof value === "string" &&
    (SIMULATOR_BOX_TYPES as readonly string[]).includes(
      value
    )
  );
}

function fallbackCopies(
  type: SimulatorBoxType,
  rarity: CardRarity
): number {
  return FALLBACK_COPIES[type][rarity];
}

function parseObtain(
  value: unknown
): ObtainEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const entries: ObtainEntry[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const record = item as Record<
      string,
      unknown
    >;

    const name =
      typeof record.name === "string"
        ? record.name.trim()
        : "";

    if (!name) {
      continue;
    }

    const type =
      typeof record.type === "string"
        ? record.type.trim() || null
        : null;

    const amount =
      typeof record.amount === "number" &&
      Number.isFinite(record.amount)
        ? Math.floor(record.amount)
        : null;

    entries.push({
      name,
      type,
      amount,
    });
  }

  return entries;
}

/**
 * Ajusta las copias para que el total sea siempre múltiplo
 * de 3. DLM publica cajas con 743/744 copias, de modo que
 * añadimos la diferencia a las cartas N (o a la rareza más
 * baja disponible) en lugar de descartar cartas.
 */
function balanceBoxCopies(
  cards: SimulatorBoxCard[]
): number {
  if (cards.length === 0) {
    return 0;
  }

  let total = cards.reduce(
    (sum, card) => sum + card.copies,
    0
  );

  if (total < 3) {
    let missing = 3 - total;

    while (missing > 0) {
      for (const card of cards) {
        if (missing === 0) {
          break;
        }

        card.copies += 1;
        total += 1;
        missing -= 1;
      }
    }
  }

  const remainder = total % 3;

  if (remainder === 0) {
    return total;
  }

  let pending = 3 - remainder;

  const rarityFallbacks: CardRarity[] = [
    "N",
    "R",
    "SR",
    "UR",
  ];

  let candidates: SimulatorBoxCard[] = [];

  for (const rarity of rarityFallbacks) {
    candidates = cards.filter(
      (card) => card.rarity === rarity
    );

    if (candidates.length > 0) {
      break;
    }
  }

  if (candidates.length === 0) {
    candidates = cards;
  }

  let index = 0;

  while (pending > 0) {
    candidates[index % candidates.length].copies += 1;

    total += 1;
    pending -= 1;
    index += 1;
  }

  return total;
}

async function loadSimulatorBoxes(): Promise<
  SimulatorBoxSummary[]
> {
  if (
    boxesCache &&
    boxesCache.expiresAt > Date.now()
  ) {
    return boxesCache.data;
  }

  const [rows, metas] = await Promise.all([
    prisma.$queryRaw<BoxRow[]>`
      SELECT
        elem->>'name' AS name,
        MAX(elem->>'type') AS type,
        MAX(c.format) AS format,
        COUNT(DISTINCT c.id)::int AS "cardCount",
        SUM(
          CASE
            WHEN elem->>'amount' ~ '^[0-9]+$'
              THEN (elem->>'amount')::int
            ELSE 1
          END
        )::int AS copies
      FROM "Card" AS c
      CROSS JOIN LATERAL jsonb_array_elements(c."obtain") AS elem
      WHERE c."obtain" IS NOT NULL
        AND jsonb_typeof(c."obtain") = 'array'
        AND elem->>'type' IN (
          'Main Box',
          'Mini Box',
          'Selection Box',
          'Deck Build Box'
        )
      GROUP BY elem->>'name'
      ORDER BY elem->>'name' ASC
    `,

    prisma.setMeta.findMany({
      select: {
        slug: true,
        bannerUrl: true,
        releasedAt: true,
      },
    }),
  ]);

  const metaBySlug = new Map<
    string,
    SetMetaRow
  >(
    metas.map((meta) => [
      meta.slug,
      {
        slug: meta.slug,
        bannerUrl: meta.bannerUrl,
        releasedAt: meta.releasedAt,
      },
    ])
  );

  const boxes = rows.map((row) => {
    const type = isSimulatorBoxType(row.type)
      ? row.type
      : "Main Box";

    const slug = slugifySetName(row.name);

    const meta = metaBySlug.get(slug);

    const cardCount = Math.max(
      Number(row.cardCount) || 0,
      1
    );

    const rawCopies = Math.max(
      Number(row.copies) || 0,
      cardCount
    );

    const packs = Math.max(
      1,
      Math.ceil(rawCopies / 3)
    );

    return {
      name: row.name,

      slug,

      type,

      format: normalizeDuelFormat(
        row.format
      ) as DuelFormat,

      cardCount,

      copies: packs * 3,

      packs,

      releasedAt:
        meta?.releasedAt?.toISOString() ??
        null,

      bannerUrl: meta?.bannerUrl ?? null,
    } satisfies SimulatorBoxSummary;
  });

  boxes.sort((a, b) => {
    if (a.releasedAt && b.releasedAt) {
      const byDate = b.releasedAt.localeCompare(
        a.releasedAt
      );

      if (byDate !== 0) {
        return byDate;
      }
    } else if (a.releasedAt) {
      return -1;
    } else if (b.releasedAt) {
      return 1;
    }

    return a.name.localeCompare(b.name, "en");
  });

  boxesCache = {
    data: boxes,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };

  return boxes;
}

/**
 * Catálogo de cajas reales extraído del JSON `obtain` de
 * Prisma. Los metadatos de SetMeta aportan banner y fecha
 * de lanzamiento para ordenar de más reciente a más antigua.
 */
export async function getSimulatorBoxes(): Promise<
  SimulatorBoxSummary[]
> {
  return loadSimulatorBoxes();
}

interface BoxCardRow {
  id: number;

  name: string;

  slug: string;

  image: string | null;

  rarity: string | null;

  banlistStatus: unknown;

  format: string;

  obtain: unknown;
}

/**
 * Devuelve todas las cartas de una caja con sus copias
 * reales. Las rarezas se normalizan a UR/SR/R/N para que la
 * cuadrícula y el motor compartan el mismo contrato.
 */
export async function getSimulatorBoxByName(
  boxName: string
): Promise<SimulatorBoxDetails | null> {
  const trimmed = boxName.trim();

  if (!trimmed) {
    return null;
  }

  const cacheKey = trimmed.toLowerCase();

  const cached = boxDetailsCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const summaries = await getSimulatorBoxes();

  const summary =
    summaries.find(
      (box) =>
        box.name.toLowerCase() ===
        cacheKey
    ) ?? null;

  const queryName = summary?.name ?? trimmed;

  const rows = await prisma.card.findMany({
    where: {
      obtain: {
        array_contains: [
          {
            name: queryName,
          },
        ],
      },
    },

    select: {
      id: true,
      name: true,
      slug: true,
      image: true,
      rarity: true,
      banlistStatus: true,
      format: true,
      obtain: true,
    },

    orderBy: {
      name: "asc",
    },
  });

  if (rows.length === 0) {
    return null;
  }

  const cardsById = new Map<
    number,
    SimulatorBoxCard
  >();

  let resolvedType: SimulatorBoxType =
    summary?.type ?? "Main Box";

  let resolvedFormat: DuelFormat =
    summary?.format ?? "speed";

  let foundBoxEntry = false;

  for (const row of rows as BoxCardRow[]) {
    const entries = parseObtain(row.obtain);

    const entry = entries.find(
      (item) =>
        item.name === queryName &&
        isSimulatorBoxType(item.type)
    );

    if (!entry || !isSimulatorBoxType(entry.type)) {
      continue;
    }

    foundBoxEntry = true;

    resolvedType = entry.type;

    resolvedFormat = normalizeDuelFormat(
      row.format
    );

    const rarity = normalizeRarity(row.rarity);

    const copies =
      entry.amount && entry.amount > 0
        ? entry.amount
        : fallbackCopies(
            entry.type,
            rarity
          );

    const existing = cardsById.get(row.id);

    if (existing) {
      existing.copies = Math.max(
        existing.copies,
        copies
      );

      continue;
    }

    cardsById.set(row.id, {
      id: row.id,
      name: row.name,
      slug: row.slug,
      image: row.image,
      rarity,
      banlistStatus: normalizeBanlistStatus(
        row.banlistStatus
      ),
      copies,
    });
  }

  if (!foundBoxEntry || cardsById.size === 0) {
    return null;
  }

  const cards = [...cardsById.values()].sort(
    (a, b) => {
      const rarityDiff =
        SIMULATOR_RARITY_ORDER.indexOf(a.rarity) -
        SIMULATOR_RARITY_ORDER.indexOf(b.rarity);

      if (rarityDiff !== 0) {
        return rarityDiff;
      }

      return a.name.localeCompare(b.name, "en");
    }
  );

  const totalCopies = balanceBoxCopies(cards);

  const packs = Math.max(1, totalCopies / 3);

  const rarityCounts: Record<CardRarity, number> =
    {
      UR: 0,
      SR: 0,
      R: 0,
      N: 0,
    };

  for (const card of cards) {
    rarityCounts[card.rarity] += 1;
  }

  const details: SimulatorBoxDetails = {
    name: summary?.name ?? queryName,

    slug:
      summary?.slug ?? slugifySetName(queryName),

    type: resolvedType,

    format: resolvedFormat,

    cardCount: cards.length,

    copies: totalCopies,

    packs,

    releasedAt: summary?.releasedAt ?? null,

    bannerUrl: summary?.bannerUrl ?? null,

    cards,

    rarityCounts,
  };

  boxDetailsCache.set(cacheKey, {
    data: details,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return details;
}

export type {
  SimulatorBoxCard,
  SimulatorBoxDetails,
  SimulatorBoxSummary,
  SimulatorBoxType,
};
