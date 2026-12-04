import { NextResponse } from "next/server";

import { CharacterError } from "./errors";

export function characterErrorResponse(
  error: unknown
) {
  if (error instanceof CharacterError) {
    return NextResponse.json(
      {
        error: error.message,

        code: error.code,

        issues: error.issues,
      },
      {
        status: error.status,
      }
    );
  }

  console.error(
    "CHARACTER API ERROR:",
    error
  );

  return NextResponse.json(
    {
      error: "Internal server error",
    },
    {
      status: 500,
    }
  );
}

export function invalidJsonResponse() {
  return NextResponse.json(
    {
      error:
        "The request body is not valid JSON",
    },
    {
      status: 400,
    }
  );
}
