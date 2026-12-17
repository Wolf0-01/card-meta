import type { AuthUser } from "@/lib/auth/currentUser";

import { canManageGuides } from "@/lib/auth/roles";

import {
  normalizeDuelFormat,
  type DuelFormat,
} from "@/lib/duelFormat";

import { prisma } from "@/lib/prisma";

import {
  normalizeAchievement,
  normalizePlacement,
  type DeckAchievement,
  type DeckPlacement,
} from "@/lib/decks/achievements";

const RECENT_WINDOW_DAYS = 7;

const RECENT_USER_LIMIT = 10;

const RECENT_DECK_LIMIT = 12;

const RECENT_COMMENT_LIMIT = 10;

export type CommunityActivityRole =
  | "USER"
  | "EDITOR"
  | "ADMIN";

export interface CommunityActivityMetrics {
  users: {
    total: number;
    new7d: number;
  };

  publicDecks: {
    total: number;
    new7d: number;
    pendingVerification: number;
  };

  comments: {
    total: number;
    new7d: number;
  };
}

export interface CommunityActivityUser {
  id: string;

  username: string;

  /**
   * Dirección completa solo para ADMIN. Para EDITOR se
   * devuelve enmascarada para no exponer datos personales.
   */
  email: string;

  role: CommunityActivityRole;

  hasDiscord: boolean;

  createdAt: string;

  deckCount: number;
}

export interface CommunityActivityDeck {
  id: string;

  slug: string;

  identifier: string;

  name: string;

  format: DuelFormat;

  isPublic: boolean;

  verified: boolean;

  achievement: DeckAchievement;

  placement: DeckPlacement | null;

  tier: string | null;

  createdAt: string;

  authorUsername: string | null;

  archetypeName: string | null;
}

export interface CommunityActivityCommentTarget {
  type: "deck" | "tournament" | "news";

  label: string;

  href: string;
}

export interface CommunityActivityComment {
  id: string;

  content: string;

  createdAt: string;

  authorUsername: string;

  target: CommunityActivityCommentTarget | null;
}

export interface CommunityActivityData {
  metrics: CommunityActivityMetrics;

  recentUsers: CommunityActivityUser[];

  recentDecks: CommunityActivityDeck[];

  recentComments: CommunityActivityComment[];
}

/**
 * Enmascara la parte local del correo conservando el dominio.
 * Los ADMIN reciben el valor completo desde la consulta.
 */
function maskEmail(email: string): string {
  const [local, domain] = email.split("@");

  if (!local || !domain) {
    return "•••";
  }

  const visible = local.slice(0, 1);

  const hidden = "•".repeat(
    Math.max(2, Math.min(6, local.length - 1))
  );

  return `${visible}${hidden}@${domain}`;
}

function commentTarget(
  deck: {
    name: string;
    slug: string;
    identifier: string;
  } | null,
  tournament: {
    name: string;
    slug: string;
  } | null,
  news: {
    title: string;
    slug: string;
  } | null
): CommunityActivityCommentTarget | null {
  if (deck) {
    return {
      type: "deck",

      label: `Deck · ${deck.name}`,

      href: `/decks/${deck.slug}/${deck.identifier}`,
    };
  }

  if (tournament) {
    return {
      type: "tournament",

      label: `Tournament · ${tournament.name}`,

      href: `/tournaments/${tournament.slug}`,
    };
  }

  if (news) {
    return {
      type: "news",

      label: `News · ${news.title}`,

      href: `/news/${news.slug}`,
    };
  }

  return null;
}

/**
 * Consulta agregada para la consola de administración.
 * Solo ADMIN y EDITOR pueden invocarla; las rutas de API
 * vuelven a validar el rol en cada mutación.
 */
export async function getCommunityActivity(
  viewer: AuthUser
): Promise<CommunityActivityData> {
  if (!canManageGuides(viewer)) {
    throw new Error(
      "Only editors and admins can read community activity"
    );
  }

  const since = new Date(
    Date.now() -
      RECENT_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );

  const canSeeEmail = viewer.role === "ADMIN";

  const [
    userTotal,
    userNew,
    publicDeckTotal,
    publicDeckNew,
    pendingVerification,
    commentTotal,
    commentNew,
    recentUsers,
    recentDecks,
    recentComments,
  ] = await Promise.all([
    prisma.user.count(),

    prisma.user.count({
      where: {
        createdAt: {
          gte: since,
        },
      },
    }),

    prisma.deck.count({
      where: {
        isPublic: true,
      },
    }),

    prisma.deck.count({
      where: {
        isPublic: true,

        createdAt: {
          gte: since,
        },
      },
    }),

    prisma.deck.count({
      where: {
        isPublic: true,

        verified: false,
      },
    }),

    prisma.comment.count(),

    prisma.comment.count({
      where: {
        createdAt: {
          gte: since,
        },
      },
    }),

    prisma.user.findMany({
      orderBy: {
        createdAt: "desc",
      },

      take: RECENT_USER_LIMIT,

      select: {
        id: true,

        username: true,

        email: true,

        role: true,

        discordId: true,

        createdAt: true,

        _count: {
          select: {
            decks: true,
          },
        },
      },
    }),

    prisma.deck.findMany({
      orderBy: {
        createdAt: "desc",
      },

      take: RECENT_DECK_LIMIT,

      select: {
        id: true,

        slug: true,

        identifier: true,

        name: true,

        format: true,

        isPublic: true,

        verified: true,

        achievement: true,

        placement: true,

        tier: true,

        createdAt: true,

        author: {
          select: {
            username: true,
          },
        },

        archetype: {
          select: {
            name: true,
          },
        },
      },
    }),

    prisma.comment.findMany({
      orderBy: {
        createdAt: "desc",
      },

      take: RECENT_COMMENT_LIMIT,

      select: {
        id: true,

        content: true,

        createdAt: true,

        user: {
          select: {
            username: true,
          },
        },

        deck: {
          select: {
            name: true,
            slug: true,
            identifier: true,
          },
        },

        tournament: {
          select: {
            name: true,
            slug: true,
          },
        },

        news: {
          select: {
            title: true,
            slug: true,
          },
        },
      },
    }),
  ]);

  return {
    metrics: {
      users: {
        total: userTotal,
        new7d: userNew,
      },

      publicDecks: {
        total: publicDeckTotal,
        new7d: publicDeckNew,
        pendingVerification,
      },

      comments: {
        total: commentTotal,
        new7d: commentNew,
      },
    },

    recentUsers: recentUsers.map((user) => ({
      id: user.id,

      username: user.username,

      email: canSeeEmail
        ? user.email
        : maskEmail(user.email),

      role: user.role,

      hasDiscord: user.discordId !== null,

      createdAt: user.createdAt.toISOString(),

      deckCount: user._count.decks,
    })),

    recentDecks: recentDecks.map((deck) => ({
      id: deck.id,

      slug: deck.slug,

      identifier: deck.identifier,

      name: deck.name,

      format: normalizeDuelFormat(deck.format),

      isPublic: deck.isPublic,

      verified: deck.verified,

      achievement: normalizeAchievement(
        deck.achievement
      ),

      placement: normalizePlacement(
        deck.placement
      ),

      tier: deck.tier?.trim() || null,

      createdAt: deck.createdAt.toISOString(),

      authorUsername:
        deck.author?.username ?? null,

      archetypeName:
        deck.archetype?.name ?? null,
    })),

    recentComments: recentComments.map(
      (comment) => ({
        id: comment.id,

        content: comment.content,

        createdAt:
          comment.createdAt.toISOString(),

        authorUsername:
          comment.user.username,

        target: commentTarget(
          comment.deck,
          comment.tournament,
          comment.news
        ),
      })
    ),
  };
}
