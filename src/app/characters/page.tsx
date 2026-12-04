import type { Metadata } from "next";

import CharacterDirectory from "@/components/characters/CharacterDirectory";

import { getCurrentUser } from "@/lib/auth/currentUser";

import { canManageGuides } from "@/lib/auth/roles";

import { getCharacters } from "@/lib/characters/queries";

export const metadata: Metadata = {
  title: "Characters | Card Meta",

  description:
    "Yu-Gi-Oh! Duel Links character encyclopedia: unlock missions, exclusive Skills and reward cards.",
};

export default async function CharactersPage() {
  const [characters, user] = await Promise.all([
    getCharacters(),

    getCurrentUser(),
  ]);

  return (
    <CharacterDirectory
      characters={characters}
      canManage={canManageGuides(user)}
    />
  );
}
