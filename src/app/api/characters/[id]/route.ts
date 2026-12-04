import { NextResponse } from "next/server";

import { revalidatePath } from "next/cache";

import {
  forbidden,
  requireUser,
  unauthorized,
} from "@/lib/auth/requireUser";

import { canManageGuides } from "@/lib/auth/roles";

import { prisma } from "@/lib/prisma";

import {
  characterErrorResponse,
  invalidJsonResponse,
} from "@/lib/characters/response";

import {
  deleteCharacter,
  updateCharacter,
} from "@/lib/characters/service";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

interface CharacterRouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: CharacterRouteContext
) {
  const { id } = await params;

  try {
    const character =
      await prisma.character.findUnique({
        where: {
          id,
        },
      });

    if (!character) {
      return NextResponse.json(
        {
          error: "The character does not exist",
        },
        {
          status: 404,
        }
      );
    }

    return NextResponse.json({
      character,
    });
  } catch (error) {
    return characterErrorResponse(error);
  }
}

export async function PUT(
  request: Request,
  { params }: CharacterRouteContext
) {
  const user = await requireUser();

  if (!user) {
    return unauthorized();
  }

  if (!canManageGuides(user)) {
    return forbidden(
      "You need the EDITOR or ADMIN role to manage characters"
    );
  }

  const { id } = await params;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return invalidJsonResponse();
  }

  try {
    const character = await updateCharacter(
      id,
      body
    );

    revalidatePath("/characters");

    revalidatePath(
      `/characters/${character.slug}`
    );

    return NextResponse.json({
      character,
    });
  } catch (error) {
    return characterErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: CharacterRouteContext
) {
  const user = await requireUser();

  if (!user) {
    return unauthorized();
  }

  if (!canManageGuides(user)) {
    return forbidden(
      "You need the EDITOR or ADMIN role to manage characters"
    );
  }

  const { id } = await params;

  try {
    const character = await deleteCharacter(id);

    revalidatePath("/characters");

    revalidatePath(
      `/characters/${character.slug}`
    );

    return NextResponse.json({
      character,
    });
  } catch (error) {
    return characterErrorResponse(error);
  }
}
