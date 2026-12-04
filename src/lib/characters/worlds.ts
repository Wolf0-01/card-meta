/**
 * Mundos oficiales de Yu-Gi-Oh! Duel Links soportados por
 * la ficha de personajes. El valor se persiste tal cual en
 * `Character.world`.
 */
export const CHARACTER_WORLDS = [
  "DM",
  "DSOD",
  "GX",
  "5D's",
  "ZEXAL",
  "ARC-V",
  "VRAINS",
  "SEVENS",
  "GO RUSH!!",
] as const;

export type CharacterWorld =
  (typeof CHARACTER_WORLDS)[number];

export const CHARACTER_WORLD_LABELS: Record<
  CharacterWorld,
  string
> = {
  DM: "DM",

  DSOD: "DSOD",

  GX: "GX",

  "5D's": "5D's",

  ZEXAL: "ZEXAL",

  "ARC-V": "ARC-V",

  VRAINS: "VRAINS",

  SEVENS: "SEVENS",

  "GO RUSH!!": "GO RUSH!!",
};

export function isCharacterWorld(
  value: string
): value is CharacterWorld {
  return (
    CHARACTER_WORLDS as readonly string[]
  ).includes(value);
}

/**
 * Normaliza alias habituales ("5DS", "go rush") al valor
 * canónico usado por el filtro y por la base de datos.
 */
export function normalizeCharacterWorld(
  value: string
): CharacterWorld | null {
  const normalized = value.trim();

  if (isCharacterWorld(normalized)) {
    return normalized;
  }

  const key = normalized
    .toLowerCase()
    .replace(/\s+/g, " ");

  if (key === "5ds" || key === "5d") {
    return "5D's";
  }

  if (key === "go rush" || key === "go rush!!") {
    return "GO RUSH!!";
  }

  return (
    CHARACTER_WORLDS.find(
      (world) => world.toLowerCase() === key
    ) ?? null
  );
}
