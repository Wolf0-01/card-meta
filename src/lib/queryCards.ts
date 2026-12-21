import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

import { mapPrismaCardPreview } from "@/lib/mappers/cardMapper";

import type {
  CardSearchResultData,
} from "@/types/CardPreviewData";

export interface QueryOptions {
  search?: string;

  slug?: string;

  /** Formato del catálogo. Por defecto, Speed Duel. */
  format?: string;

  type?: string;
  attribute?: string;
  monsterType?: string;

  level?: number;
  minLevel?: number;
  maxLevel?: number;

  /** Nivel, Rango o Link exacto (selector unificado). */
  levelOrLink?: number;

  /** Subtipo de monstruo, Mágica o Trampa. */
  subtype?: string;

  /** Estado de banlist: unlimited, forbidden o limited1-3. */
  banlist?: string;

  scale?: number;

  linkMarkers?: Prisma.InputJsonValue;

  attack?: number;
  defense?: number;

  minAttack?: number;
  maxAttack?: number;

  minDefense?: number;
  maxDefense?: number;

  rarity?: string;
  archetype?: string;

  random?: boolean;

  /**
   * Expande cada arte alternativo como un resultado propio.
   * Se usa en el buscador global para que el total y la
   * paginación incluyan todas las ilustraciones.
   */
  includeAltArts?: boolean;

  /**
   * Incluye cartas Speed que nunca se lanzaron en Duel Links
   * (catálogo base de YGOPRODeck). Por defecto se ocultan.
   */
  includeUnreleased?: boolean;

  sort?: string;
  direction?: "asc" | "desc";

  limit?: number;
  page?: number;
}

interface Pagination {
  pageSize: number;
  currentPage: number;
  skip: number;
}

function getPagination(
  page = 1,
  limit = 50
): Pagination {
  const pageSize = limit;

  const currentPage = Math.max(page, 1);

  return {
    pageSize,
    currentPage,
    skip: (currentPage - 1) * pageSize,
  };
}

function getOrderBy(
  random: boolean,
  sort = "popularity",
  direction: "asc" | "desc" = "desc"
):
  | Prisma.CardOrderByWithRelationInput
  | Prisma.CardOrderByWithRelationInput[]
  | undefined {
  if (random) {
    return undefined;
  }

  switch (sort) {
    case "attack":
      return [{ attack: direction }, { name: "asc" }];
    case "defense":
      return [{ defense: direction }, { name: "asc" }];
    case "level":
      return [{ level: direction }, { name: "asc" }];
    case "rarity":
      return [{ rarity: direction }, { name: "asc" }];
    case "newest":
      return [{ createdAt: "desc" }, { name: "asc" }];
    case "name":
      return { name: direction };
    default:
      return [
        { deckCards: { _count: direction } },
        { name: "asc" },
      ];
  }
}


const MONSTER_SUBTYPE_TYPES: Record<
  string,
  string
> = {
  fusion: "Fusion",
  synchro: "Synchro",
  xyz: "Xyz",
  link: "Link",
  ritual: "Ritual",
  tuner: "Tuner",
};

const SPELL_TRAP_SUBTYPE_RACES: Record<
  string,
  string
> = {
  "quick-play": "Quick-Play",
  continuous: "Continuous",
  counter: "Counter",
};

const BANLIST_FILTER_STATUSES = new Set([
  "forbidden",
  "limited1",
  "limited2",
  "limited3",
]);

function buildWhere(
  options: QueryOptions
): Prisma.CardWhereInput {
  const {
    search,
    slug,
    format,
    type,
    attribute,
    monsterType,

    level,
    minLevel,
    maxLevel,

    levelOrLink,
    subtype,
    banlist,

    scale,
    linkMarkers,

    attack,
    defense,

    minAttack,
    maxAttack,

    minDefense,
    maxDefense,

    rarity,
    archetype,
    includeUnreleased,
  } = options;

  const where: Prisma.CardWhereInput = {};

  function addAnd(
    condition: Prisma.CardWhereInput
  ) {
    const current = where.AND;

    where.AND = Array.isArray(current)
      ? [...current, condition]
      : current
        ? [current, condition]
        : [condition];
  }

  if (search) {
    /*
     * Duel Links Meta busca el término tanto en el nombre
     * como en el texto de la carta. Replicarlo es clave
     * para que "dark magician" devuelva todo el arquetipo
     * y no solo las cartas que llevan el nombre exacto.
     */
    addAnd({
      OR: [
        {
          name: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          description: {
            contains: search,
            mode: "insensitive",
          },
        },
      ],
    });
  }

  if (slug) {
    where.slug = slug;
  }

  where.format =
    format?.trim().toLowerCase() === "rush"
      ? "rush"
      : "speed";

  /*
   * Las cartas base de YGOPRODeck que nunca se lanzaron en
   * Duel Links solo aparecen si se piden explícitamente.
   * Rush no se ve afectado porque su catálogo ya es oficial.
   */
  if (
    where.format === "speed" &&
    includeUnreleased !== true
  ) {
    where.isReleased = true;
  }

  if (type) {
    where.type = {
      contains: type,
      mode: "insensitive",
    };
  }

  if (attribute) {
    where.attribute = attribute;
  }

  if (monsterType) {
    where.race = monsterType;
  }

  if (level !== undefined) {
    where.level = level;
  } else if (
    minLevel !== undefined ||
    maxLevel !== undefined
  ) {
    where.level = {
      ...(minLevel !== undefined && {
        gte: minLevel,
      }),
      ...(maxLevel !== undefined && {
        lte: maxLevel,
      }),
    };
  }

  if (levelOrLink !== undefined) {
    addAnd({
      OR: [
        { level: levelOrLink },
        { linkRating: levelOrLink },
      ],
    });
  }

  if (subtype) {
    const key = subtype
      .trim()
      .toLowerCase();

    const monsterType =
      MONSTER_SUBTYPE_TYPES[key];

    if (monsterType) {
      addAnd({
        type: {
          contains: monsterType,
          mode: "insensitive",
        },
      });
    }

    const race =
      SPELL_TRAP_SUBTYPE_RACES[key];

    if (race) {
      addAnd({ race });
    }
  }

  if (banlist) {
    const key = banlist
      .trim()
      .toLowerCase();

    if (key === "unlimited") {
      addAnd({ banlistStatus: null });
    } else if (
      BANLIST_FILTER_STATUSES.has(key)
    ) {
      addAnd({ banlistStatus: key });
    }
  }

  if (scale !== undefined) {
    where.scale = scale;
  }

  if (linkMarkers) {
    where.linkMarkers = {
      array_contains: linkMarkers,
    };
  }

  if (attack !== undefined) {
    where.attack = attack;
  } else if (
    minAttack !== undefined ||
    maxAttack !== undefined
  ) {
    where.attack = {
      ...(minAttack !== undefined && {
        gte: minAttack,
      }),
      ...(maxAttack !== undefined && {
        lte: maxAttack,
      }),
    };
  }

  if (defense !== undefined) {
    where.defense = defense;
  } else if (
    minDefense !== undefined ||
    maxDefense !== undefined
  ) {
    where.defense = {
      ...(minDefense !== undefined && {
        gte: minDefense,
      }),
      ...(maxDefense !== undefined && {
        lte: maxDefense,
      }),
    };
  }

  if (rarity) {
    if (rarity.toUpperCase() === "N") {
      /*
       * Las cartas sin rareza oficial se muestran
       * como "N" en la interfaz. El filtro debe
       * incluirlas para que coincida con la vista.
       */
      where.OR = [
        { rarity: "N" },
        { rarity: null },
      ];
    } else {
      where.rarity = rarity;
    }
  }

  if (archetype) {
    where.archetype = {
      contains: archetype,
      mode: "insensitive",
    };
  }

  return where;
}

const cardSelect =
  Prisma.validator<Prisma.CardSelect>()({
    id: true,
    ygoproId: true,

    name: true,
    slug: true,

    format: true,

    obtain: true,

    type: true,
    race: true,
    attribute: true,

    rarity: true,

    isReleased: true,

    banlistStatus: true,

    attack: true,
    defense: true,

    level: true,
    scale: true,

    frameType: true,

    linkRating: true,
    linkMarkers: true,

    archetype: true,

    image: true,
    description: true,

    altArts: {
      select: {
        id: true,
        image: true,
        isDefault: true,
      },

      orderBy: [
        { isDefault: "desc" },
        { createdAt: "asc" },
      ],
    },

    createdAt: true,
    updatedAt: true,
  });

/**
 * Máximo de coincidencias que se ordenan en memoria para
 * priorizar los nombres exactos y los que empiezan por la
 * búsqueda. Por encima de este umbral se usa el orden de
 * la base de datos para no cargar demasiadas filas.
 */
const SEARCH_PRIORITY_MAX = 500;

function getSearchRank(
  name: string,
  search: string
): number {
  const normalizedName = name
    .trim()
    .toLowerCase();

  const needle = search
    .trim()
    .toLowerCase();

  if (!needle) {
    return 2;
  }

  if (normalizedName === needle) {
    return 0;
  }

  if (normalizedName.startsWith(needle)) {
    return 1;
  }

  return 2;
}

function shuffleCards<T>(
  cards: T[],
  limit: number
): T[] {
  const shuffled = [...cards];

  for (
    let i = shuffled.length - 1;
    i > 0;
    i--
  ) {
    const j = Math.floor(
      Math.random() * (i + 1)
    );

    [shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ];
  }

  return shuffled.slice(0, limit);
}

/**
 * Versión del buscador que trata cada ilustración como un
 * resultado independiente:
 *
 * - Arte base de la carta.
 * - Cada fila de `CardAltArt` con `isDefault = false`.
 *
 * El total y las páginas se calculan sobre esas filas, de
 * modo que el contador coincide con el número de imágenes
 * que el usuario puede explorar.
 */
async function queryCardArtworks(
  where: Prisma.CardWhereInput,
  orderBy: Prisma.CardOrderByWithRelationInput | Prisma.CardOrderByWithRelationInput[] | undefined,
  searchTerm: string,
  currentPage: number,
  pageSize: number
) {
  const matching = await prisma.card.findMany({
    where,
    orderBy,
    select: {
      id: true,
      name: true,
      image: true,
      altArts: {
        where: {
          isDefault: false,
        },
        orderBy: {
          createdAt: "asc",
        },
        select: {
          id: true,
          image: true,
        },
      },
    },
  });

  const ranked = matching
    .map((card) => ({
      card,
      rank: getSearchRank(
        card.name,
        searchTerm
      ),
    }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ card }) => card);

  const artworks = ranked.flatMap((card) => {
    const base = {
      cardId: card.id,
      artId: null as string | null,
      image: card.image,
    };

    const alternates = card.altArts
      .filter(
        (art) =>
          art.image &&
          art.image !== card.image
      )
      .map((art) => ({
        cardId: card.id,
        artId: art.id,
        image: art.image,
      }));

    return [base, ...alternates];
  });

  const total = artworks.length;

  const pages = Math.max(
    Math.ceil(total / pageSize),
    1
  );

  const page = Math.min(
    currentPage,
    pages
  );

  const start = (page - 1) * pageSize;

  const pageRows = artworks.slice(
    start,
    start + pageSize
  );

  const cardIds = [
    ...new Set(
      pageRows.map((row) => row.cardId)
    ),
  ];

  const cards =
    cardIds.length > 0
      ? await prisma.card.findMany({
          where: {
            id: {
              in: cardIds,
            },
          },

          select: cardSelect,
        })
      : [];

  const cardsById = new Map(
    cards.map((card) => [card.id, card])
  );

  const results: CardSearchResultData[] =
    pageRows.flatMap((row) => {
      const card = cardsById.get(row.cardId);

      if (!card) {
        return [];
      }

      return [
        {
          ...mapPrismaCardPreview(card),

          image: row.image,

          altArtId: row.artId,
        },
      ];
    });

  return {
    cards: results,

    total,

    page,

    pageSize,

    pages,
  };
}

export async function queryCards(
  options: QueryOptions
) {
  const {
    random = false,
    limit = 50,
    page = 1,
    sort = "popularity",
    direction = "asc",
  } = options;

  const {
    pageSize,
    currentPage,
    skip,
  } = getPagination(page, limit);

  const where = buildWhere(options);

  const orderBy = getOrderBy(
    random,
    sort,
    direction
  );

  const searchTerm = options.search?.trim() ?? "";

  /*
   * Buscador global: cada arte alternativo es un resultado
   * más. Se pagina sobre la lista expandida de imágenes.
   */
  if (
    !random &&
    options.includeAltArts === true &&
    searchTerm.length > 0
  ) {
    return queryCardArtworks(
      where,
      orderBy,
      searchTerm,
      currentPage,
      pageSize
    );
  }

  const total = await prisma.card.count({
    where,
  });

  /*
   * Las coincidencias exactas y las que empiezan por el
   * término se muestran primero, conservando el orden
   * elegido dentro de cada grupo. Se pagina en memoria
   * para que el orden sea consistente entre páginas.
   */
  if (
    !random &&
    searchTerm.length > 0 &&
    total > 0 &&
    total <= SEARCH_PRIORITY_MAX
  ) {
    /*
     * Primero se calcula el orden en memoria usando solo
     * id + nombre. Después se cargan únicamente las cartas
     * de la página visible (con sus artes alternativos),
     * evitando traer cientos de variantes de imagen.
     */
    const matching =
      await prisma.card.findMany({
        where,
        take: SEARCH_PRIORITY_MAX,
        orderBy,
        select: {
          id: true,
          name: true,
        },
      });

    const pageIds = matching
      .map((card) => ({
        id: card.id,
        rank: getSearchRank(
          card.name,
          searchTerm
        ),
      }))
      .sort((a, b) => a.rank - b.rank)
      .slice(skip, skip + pageSize)
      .map(({ id }) => id);

    const rows =
      pageIds.length > 0
        ? await prisma.card.findMany({
            where: {
              id: {
                in: pageIds,
              },
            },

            select: cardSelect,
          })
        : [];

    const rowsById = new Map(
      rows.map((row) => [row.id, row])
    );

    const pageCards = pageIds.flatMap((id) => {
      const row = rowsById.get(id);

      return row ? [row] : [];
    });

    return {
      cards: pageCards.map(mapPrismaCardPreview),

      total,

      page: currentPage,

      pageSize,

      pages: Math.ceil(total / pageSize),
    };
  }

  const cards = await prisma.card.findMany({
    where,
    skip: random ? undefined : skip,
    take: pageSize,
    orderBy,
    select: cardSelect,
  });

  let finalCards =
    cards.map(mapPrismaCardPreview);

  if (random) {
    finalCards = shuffleCards(
      finalCards,
      limit
    );
  }

  return {
    cards: finalCards,

    total: random
      ? finalCards.length
      : total,

    page: currentPage,

    pageSize,

    pages: Math.ceil(total / pageSize),
  };
}
