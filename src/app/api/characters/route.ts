import { NextResponse } from "next/server";

import { revalidatePath } from "next/cache";

import {
  forbidden,
  requireUser,
  unauthorized,
} from "@/lib/auth/requireUser";

import { canManageGuides } from "@/lib/auth/roles";

import {
  characterErrorResponse,
  invalidJsonResponse,
} from "@/lib/characters/response";

import { getCharacters } from "@/lib/characters/queries";

import { createCharacter } from "@/lib/characters/service";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const characters = await getCharacters();

    return NextResponse.json({
      characters,
    });
  } catch (error) {
    return characterErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const user = await requireUser();

  if (!user) {
    return unauthorized();
  }

  if (!canManageGuides(user)) {
    return forbidden(
      "You need the EDITOR or ADMIN role to manage characters"
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return invalidJsonResponse();
  }

  try {
    const character = await createCharacter(body);

    revalidatePath("/characters");

    revalidatePath(
      `/characters/${character.slug}`
    );

    return NextResponse.json(
      {
        character,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    return characterErrorResponse(error);
  }
}
