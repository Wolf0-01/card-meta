import "dotenv/config";

import { prisma } from "../src/lib/prisma";

import { syncBanlist } from "../src/lib/sync/banlist";

async function main() {
  await syncBanlist({
    dryRun: process.argv.includes("--dry-run"),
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
