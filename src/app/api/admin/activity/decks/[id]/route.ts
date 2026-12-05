import { NextResponse } from "next/server";

import { revalidatePath } from "next/cache";

import {
  forbidden,
  requireUser,
  unauthorized,
} from "@/lib/auth/requireUser";

import { canManageGuides } from "@/lib/auth/roles";

import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

interface DeckModerationRouteContext {
  params: Promise<{
    id: string;
  }>;
}

interface DeckModerationBody {
  verified?: unknown;

  isPublic?: unknown;
}

function invalid(
  message: string,
  status = 400
) {
  return NextResponse.json(
    {
      error: message,
    },
    {
      status,
    }
  );
}

/**
 * Alterna `verified` y/o `isPublic` de un mazo desde la
 * consola de actividad. Reservado a ADMIN y EDITOR.
 */
export async function PATCH(
  request: Request,
  { params }: DeckModerationRouteContext
) {
  const user = await requireUser();

  if (!user) {
    return unauthorized();
  }

  if (!canManageGuides(user)) {
    return forbidden(
      "Only editors and admins can moderate decks"
    );
  }

  const { id } = await params;

  let body: DeckModerationBody;

  try {
    body = (await request.json()) as DeckModerationBody;
  } catch {
    return invalid(
      "The request body is not valid JSON"
    );
  }

  if (!body || typeof body !== "object") {
    return invalid("Invalid moderation payload");
  }

  const data: {
    verified?: boolean;
    isPublic?: boolean;
  } = {};

  if (body.verified !== undefined) {
    if (typeof body.verified !== "boolean") {
      return invalid(
        "`verified` must be a boolean"
      );
    }

    data.verified = body.verified;
  }

  if (body.isPublic !== undefined) {
    if (typeof body.isPublic !== "boolean") {
      return invalid(
        "`isPublic` must be a boolean"
      );
    }

    data.isPublic = body.isPublic;
  }

  if (Object.keys(data).length === 0) {
    return invalid(
      "Send at least `verified` or `isPublic`",
      422
    );
  }

  const existing = await prisma.deck.findUnique({
    where: {
      id,
    },

    select: {
      id: true,
      slug: true,
      identifier: true,
    },
  });

  if (!existing) {
    return invalid("Deck not found", 404);
  }

  const deck = await prisma.deck.update({
    where: {
      id,
    },

    data,

    select: {
      id: true,

      slug: true,

      identifier: true,

      verified: true,

      isPublic: true,

      author: {
        select: {
          username: true,
        },
      },
    },
  });

  revalidatePath("/admin");

  revalidatePath("/");

  revalidatePath("/decks");

  revalidatePath(
    `/decks/${deck.slug}/${deck.identifier}`
  );

  if (deck.author?.username) {
    revalidatePath(
      `/user/${deck.author.username}`
    );
  }

  return NextResponse.json({
    deck,
  });
}
