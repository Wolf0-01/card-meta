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

interface CommentModerationRouteContext {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Elimina un comentario inapropiado. Reservado a ADMIN y
 * EDITOR, igual que la moderación existente de comentarios.
 */
export async function DELETE(
  _request: Request,
  { params }: CommentModerationRouteContext
) {
  const user = await requireUser();

  if (!user) {
    return unauthorized();
  }

  if (!canManageGuides(user)) {
    return forbidden(
      "Only editors and admins can delete comments"
    );
  }

  const { id } = await params;

  const existing = await prisma.comment.findUnique({
    where: {
      id,
    },

    select: {
      id: true,
    },
  });

  if (!existing) {
    return NextResponse.json(
      {
        error: "Comment not found",
      },
      {
        status: 404,
      }
    );
  }

  await prisma.comment.delete({
    where: {
      id,
    },
  });

  revalidatePath("/admin");

  return NextResponse.json({
    ok: true,
  });
}
