import "dotenv/config";

import { prisma } from "../src/lib/prisma";

import { syncSets } from "../src/lib/sync/sets";

interface CliOptions {
  apply: boolean;

  input?: string;

  limit?: number;
}

function readOptionValue(
  argv: string[],
  name: string
): string | undefined {
  const index = argv.indexOf(name);

  if (index < 0) {
    return undefined;
  }

  const value = argv[index + 1];

  if (!value || value.startsWith("--")) {
    throw new Error(
      `${name} requiere un valor.`
    );
  }

  return value;
}

function parseArgs(argv: string[]): CliOptions {
  const input = readOptionValue(
    argv,
    "--input"
  );

  const limitRaw = readOptionValue(
    argv,
    "--limit"
  );

  const limit =
    limitRaw === undefined
      ? undefined
      : Number(limitRaw);

  if (
    limit !== undefined &&
    (!Number.isInteger(limit) || limit <= 0)
  ) {
    throw new Error(
      "--limit requiere un entero positivo."
    );
  }

  return {
    apply: argv.includes("--apply"),

    input,

    limit,
  };
}

async function main() {
  const options = parseArgs(
    process.argv.slice(2)
  );

  await syncSets(options);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(
      "❌ Error sincronizando SetMeta:",
      error
    );

    await prisma.$disconnect();

    process.exit(1);
  });
