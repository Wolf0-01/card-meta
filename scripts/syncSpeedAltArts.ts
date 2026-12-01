import "dotenv/config";

import { prisma } from "../src/lib/prisma";

import { syncSpeedAltArts } from "../src/lib/sync/cards";

async function main() {
  const args = process.argv.slice(2);

  await syncSpeedAltArts({
    dryRun: args.includes("--dry-run"),

    all: args.includes("--all"),

    targets: args.filter(
      (arg) => !arg.startsWith("--")
    ),
  });
}

main()
  .catch((error) => {
    console.error(error);

    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
