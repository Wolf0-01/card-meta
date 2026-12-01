import "dotenv/config";

import { prisma } from "../src/lib/prisma";

import { syncDlmCatalog } from "../src/lib/sync/cards";

async function main() {
  await syncDlmCatalog({
    mode: "full",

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
