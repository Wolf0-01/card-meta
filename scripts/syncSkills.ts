import "dotenv/config";

import { prisma } from "../src/lib/prisma";

import { downloadCharacterImages } from "../src/lib/sync/characterImages";

import { syncSkills } from "../src/lib/sync/skills";

async function main() {
  await syncSkills({
    dryRun: process.argv.includes("--dry-run"),

    syncCharacterImages: (characters) =>
      downloadCharacterImages(characters),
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
