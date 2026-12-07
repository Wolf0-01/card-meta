import { NextResponse } from "next/server";

import { getSimulatorBoxes } from "@/lib/simulator/boxes";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const boxes = await getSimulatorBoxes();

    return NextResponse.json({
      boxes,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "The box catalog could not be loaded",
      },
      {
        status: 500,
      }
    );
  }
}
