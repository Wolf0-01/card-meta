import { NextResponse } from "next/server";

import { getSimulatorBoxByName } from "@/lib/simulator/boxes";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

interface BoxRouteContext {
  params: Promise<{
    boxName: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: BoxRouteContext
) {
  const { boxName } = await params;

  try {
    const box = await getSimulatorBoxByName(
      boxName
    );

    if (!box) {
      return NextResponse.json(
        {
          error: "Box not found",
        },
        {
          status: 404,
        }
      );
    }

    return NextResponse.json({
      box,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "The box could not be loaded",
      },
      {
        status: 500,
      }
    );
  }
}
