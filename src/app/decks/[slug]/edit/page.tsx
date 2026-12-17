import type { Metadata } from "next";
import Link from "next/link";
import {
  notFound,
  redirect,
} from "next/navigation";

import { Lock, Plus } from "lucide-react";

import DeckBuilderWorkspace, {
  type EditableDeckData,
} from "@/components/deck-builder/compact/DeckBuilderWorkspace";

import { getCurrentUser } from "@/lib/auth/currentUser";

import { canManageGuides } from "@/lib/auth/roles";

import {
  DECK_LOCKED_MESSAGE,
  isDeckLockedForUser,
} from "@/lib/decks/locking";

import { getDeckForViewer } from "@/lib/decks/service";

import type { DraftCard } from "@/types/deck-draft";

export const metadata: Metadata = {
  title: "Edit deck | Card Meta",

  description:
    "Edit the cards, strategy and visibility of your Duel Links deck.",
};

interface EditDeckPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function EditDeckPage({
  params,
}: EditDeckPageProps) {
  const user = await getCurrentUser();

  const { slug: deckId } = await params;

  if (!user) {
    redirect(
      `/login?next=/decks/${deckId}/edit`
    );
  }

  const deck = await getDeckForViewer(
    deckId,
    user.id
  ).catch(() => null);

  if (
    !deck ||
    deck.authorId !== user.id
  ) {
    notFound();
  }

  const locked = await isDeckLockedForUser(
    deck.id,
    user.role
  );

  if (locked) {
    return (
      <main className="min-h-screen px-3 py-10">
        <section
          className="
            mx-auto
            flex
            max-w-xl
            flex-col
            items-center
            gap-3
            rounded-2xl
            border
            border-slate-700/70
            bg-[#0B132B]
            p-6
            text-center
          "
        >
          <span
            className="
              inline-flex
              items-center
              gap-1.5
              rounded-full
              border
              border-amber-500/40
              bg-amber-500/10
              px-2.5
              py-1
              text-[10px]
              font-black
              uppercase
              tracking-[0.14em]
              text-amber-200
            "
          >
            <Lock className="h-3 w-3" />
            Locked · Linked to Tournament
          </span>

          <h1 className="text-lg font-black text-white">
            This deck is locked
          </h1>

          <p className="max-w-sm text-xs leading-5 text-slate-400">
            {DECK_LOCKED_MESSAGE}
          </p>

          <Link
            href="/decks/new"
            className="mt-1 inline-flex items-center gap-1.5 rounded border border-sky-300/25 bg-gradient-to-b from-[#3B628C] to-[#2D4D70] px-3 py-2 text-xs font-black uppercase tracking-[0.1em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-300/45 hover:from-[#4773A3] hover:to-[#355A82]"
          >
            <Plus className="h-3.5 w-3.5" />
            Create New Deck
          </Link>
        </section>
      </main>
    );
  }

  const cards: DraftCard[] =
    deck.cards.map((deckCard) => ({
      id: deckCard.cardId,

      quantity: deckCard.quantity,

      zone: deckCard.zone,

      card: deckCard.card,
    }));

  const initialDeck: EditableDeckData = {
    id: deck.id,

    name: deck.name,

    description: deck.description ?? "",

    skill: deck.skill ?? "",

    archetype:
      deck.archetype?.name ?? "",

    format:
      deck.format === "rush"
        ? "rush"
        : "speed",

    isPublic: deck.isPublic,

    noLimits: deck.noLimits,

    achievement: deck.achievement,

    placement: deck.placement,

    playerName: deck.playerName,

    notes: deck.notes,

    proofUrl: deck.proofUrl,

    verified: deck.verified,

    cards,
  };

  return (
    <DeckBuilderWorkspace
      initialDeck={initialDeck}
      isStaff={canManageGuides(user)}
    />
  );
}
