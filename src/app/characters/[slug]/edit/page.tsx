import type { Metadata } from "next";

import {
  notFound,
  redirect,
} from "next/navigation";

import CharacterEditor from "@/components/characters/CharacterEditor";

import { getCurrentUser } from "@/lib/auth/currentUser";

import { canManageGuides } from "@/lib/auth/roles";

import {
  getAvailableCharacterPortraits,
  getCharacterSkillOptions,
} from "@/lib/characters/queries";

import { getCharacterForEditorBySlug } from "@/lib/characters/service";

export const metadata: Metadata = {
  title: "Edit character | Card Meta",

  description:
    "Edit a character profile, its unlock missions, Skills and reward cards.",
};

interface EditCharacterPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function EditCharacterPage({
  params,
}: EditCharacterPageProps) {
  const user = await getCurrentUser();

  const { slug } = await params;

  if (!user) {
    redirect(
      `/login?next=/characters/${slug}/edit`
    );
  }

  if (!canManageGuides(user)) {
    redirect("/characters");
  }

  const [
    character,
    portraitOptions,
    skillOptions,
  ] = await Promise.all([
    getCharacterForEditorBySlug(slug),

    getAvailableCharacterPortraits(),

    getCharacterSkillOptions(),
  ]);

  if (!character) {
    notFound();
  }

  return (
    <CharacterEditor
      mode="edit"
      initialCharacter={character}
      portraitOptions={portraitOptions}
      skillOptions={skillOptions}
    />
  );
}
