import {
  mkdir,
  writeFile,
} from "node:fs/promises";

import path from "node:path";

import {
  CHARACTERS_DIR,
  getCharacterImage,
  getCharacterSlug,
} from "../skills/characterImage";

import {
  resolveSyncLog,
  type SyncLog,
} from "./logger";

import type { DlmCharacter } from "./skills";

/**
 * Descarga los retratos de personajes en `public/characters`.
 *
 * Vive fuera de `src/lib/sync/skills.ts` a propósito: es una
 * operación de escritura en disco que solo tiene sentido al
 * ejecutar el script por CLI y que no debe entrar en el bundle
 * del API route (en Vercel el sistema de archivos es de solo
 * lectura).
 */

const CHARACTER_IMAGE_BASE_URL =
  "https://s3.duellinksmeta.com";

const CHARACTER_IMAGE_CONCURRENCY = 8;

function toAbsoluteCharacterImageUrl(
  value: string
): string {
  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  return `${CHARACTER_IMAGE_BASE_URL}${
    value.startsWith("/") ? "" : "/"
  }${value}`;
}

function getCharacterImageExtension(
  url: string
): ".png" | ".webp" {
  try {
    const { pathname } = new URL(url);

    return path.extname(pathname).toLowerCase() ===
      ".webp"
      ? ".webp"
      : ".png";
  } catch {
    return ".png";
  }
}

export async function downloadCharacterImages(
  characters: DlmCharacter[],
  log?: SyncLog
) {
  const writeLog = resolveSyncLog(log);

  let downloaded = 0;

  let skipped = 0;

  let failed = 0;

  const queue = [...characters];

  async function processCharacter(
    character: DlmCharacter
  ) {
    if (!character.thumbnailImage) {
      failed += 1;

      return;
    }

    if (getCharacterImage(character.name)) {
      skipped += 1;

      return;
    }

    const imageUrl =
      toAbsoluteCharacterImageUrl(
        character.thumbnailImage
      );

    const extension =
      getCharacterImageExtension(imageUrl);

    const slug = getCharacterSlug(
      character.name
    );

    const filePath = path.join(
      CHARACTERS_DIR,
      `${slug}${extension}`
    );

    try {
      const response = await fetch(imageUrl, {
        headers: {
          accept: "image/*",

          "user-agent":
            "card-meta-skills-sync/1.0",
        },
      });

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}`
        );
      }

      const bytes = Buffer.from(
        await response.arrayBuffer()
      );

      if (bytes.length === 0) {
        throw new Error("archivo vacío");
      }

      await mkdir(CHARACTERS_DIR, {
        recursive: true,
      });

      await writeFile(filePath, bytes);

      downloaded += 1;
    } catch (error) {
      failed += 1;

      writeLog(
        `   ⚠️  Retrato de ${character.name}: ${String(
          error
        )}`
      );
    }
  }

  async function worker() {
    while (queue.length > 0) {
      const character = queue.shift();

      if (character) {
        await processCharacter(character);
      }
    }
  }

  await Promise.all(
    Array.from(
      {
        length: Math.min(
          CHARACTER_IMAGE_CONCURRENCY,
          Math.max(queue.length, 1)
        ),
      },
      () => worker()
    )
  );

  writeLog(
    `🖼️  Retratos: ${downloaded} descargados · ${skipped} ya existían · ${failed} fallidos`
  );
}
