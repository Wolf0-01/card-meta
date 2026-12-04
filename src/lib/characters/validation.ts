import { z } from "zod";

import {
  CharacterError,
  type CharacterIssue,
} from "./errors";

import { CHARACTER_WORLDS } from "./worlds";

/**
 * Acepta URLs públicas http(s) y rutas locales servidas
 * desde /public, por ejemplo `/characters/akira-zaizen.webp`.
 */
function isAcceptedPortraitUrl(
  value: string
): boolean {
  if (value.startsWith("/")) {
    return (
      !value.startsWith("//") &&
      !/\s/.test(value)
    );
  }

  try {
    const url = new URL(value);

    return (
      url.protocol === "http:" ||
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
}

const portraitSchema = z
  .union([
    z
      .string()
      .trim()
      .max(
        600,
        "The portrait URL is too long"
      ),

    z.null(),
  ])
  .optional()
  .refine(
    (value) =>
      value == null ||
      value === "" ||
      isAcceptedPortraitUrl(value),
    "The portrait must be a valid URL or a local path"
  );

const skillNameSchema = z
  .string()
  .trim()
  .min(1, "Skill names cannot be empty")
  .max(
    200,
    "A Skill name cannot exceed 200 characters"
  );

const cardIdSchema = z
  .number()
  .int("Card IDs must be whole numbers")
  .positive("Card IDs must be positive");

const characterFields = {
  name: z
    .string()
    .trim()
    .min(2, "The name needs at least 2 characters")
    .max(
      120,
      "The name cannot exceed 120 characters"
    ),

  world: z.enum(
    CHARACTER_WORLDS,
    "Choose a valid Duel Links world"
  ),

  portrait: portraitSchema,

  unlockMissions: z
    .array(
      z
        .string()
        .trim()
        .min(
          1,
          "Unlock missions cannot be empty"
        )
        .max(
          600,
          "An unlock mission cannot exceed 600 characters"
        )
    )
    .max(
      80,
      "A character cannot have more than 80 unlock missions"
    )
    .optional(),

  dropRewardCardIds: z
    .array(cardIdSchema)
    .max(
      300,
      "A character cannot have more than 300 drop rewards"
    )
    .optional(),

  levelUpRewardCardIds: z
    .array(cardIdSchema)
    .max(
      300,
      "A character cannot have more than 300 level-up rewards"
    )
    .optional(),

  exclusiveSkills: z
    .array(skillNameSchema)
    .max(
      100,
      "A character cannot have more than 100 exclusive Skills"
    )
    .optional(),

  genericSkills: z
    .array(skillNameSchema)
    .max(
      100,
      "A character cannot have more than 100 generic Skills"
    )
    .optional(),
} as const;

export const characterCreateSchema =
  z.object(characterFields);

export const characterUpdateSchema = z
  .object(characterFields)
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "There are no changes to save"
  );

export type CharacterCreateInput = z.infer<
  typeof characterCreateSchema
>;

export type CharacterUpdateInput = z.infer<
  typeof characterUpdateSchema
>;

function toIssues(
  error: z.ZodError
): CharacterIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join(".") || "body",

    message: issue.message,
  }));
}

export function parseCharacterCreate(
  body: unknown
): CharacterCreateInput {
  const parsed =
    characterCreateSchema.safeParse(body);

  if (!parsed.success) {
    throw new CharacterError(
      "VALIDATION",
      "Check the character data",
      toIssues(parsed.error)
    );
  }

  return parsed.data;
}

export function parseCharacterUpdate(
  body: unknown
): CharacterUpdateInput {
  const parsed =
    characterUpdateSchema.safeParse(body);

  if (!parsed.success) {
    throw new CharacterError(
      "VALIDATION",
      "Check the character data",
      toIssues(parsed.error)
    );
  }

  return parsed.data;
}
