import { NextResponse } from "next/server";

import { revalidatePath } from "next/cache";

import {
  forbidden,
  requireUser,
  unauthorized,
} from "@/lib/auth/requireUser";

import { isAdmin } from "@/lib/auth/roles";

import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

interface UserRoleRouteContext {
  params: Promise<{
    id: string;
  }>;
}

interface UserRoleBody {
  role?: unknown;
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
 * Promueve o degrada entre USER y EDITOR. Reservado
 * exclusivamente a ADMIN. Las cuentas ADMIN no se modifican
 * desde este endpoint y un admin no puede quitarse el rol a
 * sí mismo por accidente.
 */
export async function PATCH(
  request: Request,
  { params }: UserRoleRouteContext
) {
  const user = await requireUser();

  if (!user) {
    return unauthorized();
  }

  if (!isAdmin(user)) {
    return forbidden(
      "Only administrators can change user roles"
    );
  }

  const { id } = await params;

  let body: UserRoleBody;

  try {
    body = (await request.json()) as UserRoleBody;
  } catch {
    return invalid(
      "The request body is not valid JSON"
    );
  }

  if (
    body.role !== "USER" &&
    body.role !== "EDITOR"
  ) {
    return invalid(
      "Role must be USER or EDITOR",
      422
    );
  }

  if (id === user.id) {
    return forbidden(
      "You cannot change your own role from this panel"
    );
  }

  const target = await prisma.user.findUnique({
    where: {
      id,
    },

    select: {
      id: true,
      username: true,
      role: true,
    },
  });

  if (!target) {
    return invalid("User not found", 404);
  }

  if (target.role === "ADMIN") {
    return forbidden(
      "Admin accounts cannot be changed from this panel"
    );
  }

  const updated = await prisma.user.update({
    where: {
      id,
    },

    data: {
      role: body.role,
    },

    select: {
      id: true,
      username: true,
      role: true,
    },
  });

  revalidatePath("/admin");

  revalidatePath(`/user/${updated.username}`);

  return NextResponse.json({
    user: updated,
  });
}
