import type { Metadata } from "next";

import { redirect } from "next/navigation";

import CharacterEditor from "@/components/characters/CharacterEditor";

import { getCurrentUser } from "@/lib/auth/currentUser";

import { canManageGuides } from "@/lib/auth/roles";

import {
  getAvailableCharacterPortraits,
  getCharacterSkillOptions,
} from "@/lib/characters/queries";

export const metadata: Metadata = {
  title: "New character | Card Meta",

  description:
    "Add a new Duel Links character with unlock missions, Skills and reward cards.",
};

export default async function NewCharacterPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect(
      "/login?next=/characters/new"
    );
  }

  if (!canManageGuides(user)) {
    redirect("/characters");
  }

  const [portraitOptions, skillOptions] =
    await Promise.all([
      getAvailableCharacterPortraits(),

      getCharacterSkillOptions(),
    ]);

  return (
    <CharacterEditor
      mode="create"
      portraitOptions={portraitOptions}
      skillOptions={skillOptions}
    />
  );
}
