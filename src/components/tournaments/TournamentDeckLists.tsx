import Link from "next/link";

import { Trophy } from "lucide-react";

import { DuelLinksSkillIcon } from "@/components/ui/DuelLinksIcons";

import DeckExtraDeck from "@/components/decks/DeckExtraDeck";

import DeckMainDeck from "@/components/decks/DeckMainDeck";

import SkillLink from "@/components/skills/SkillLink";

import TournamentDeckActions from "@/components/tournaments/TournamentDeckActions";

import { prisma } from "@/lib/prisma";

import { getSkillMetaByNames } from "@/lib/skills/meta";

import { getSkillNameKey } from "@/lib/skills/slug";

import type {
  TournamentDeckEntry,
  TournamentPlacement,
} from "@/lib/tournaments";

import { formatStandingRank } from "@/lib/tournaments/rankings";

import type { MetaDeck } from "@/types/meta";

import type { SkillMetaSummary } from "@/types/skill";

interface TournamentDeckListsProps {
  decks: TournamentDeckEntry[];
}

interface DeckPanelProps {
  deck: MetaDeck;

  skillMeta: SkillMetaSummary | null;

  /**
   * `true` cuando el puesto tiene varios mazos y cada lista se
   * muestra como una columna independiente.
   */
  framed: boolean;

  deckIndex: number;
}

function formatTournamentPlace(
  placement: TournamentPlacement
): string {
  const label = placement.placeLabel?.trim();

  if (label) {
    return label;
  }

  return formatStandingRank(
    placement.rank ?? placement.place
  );
}

function getDeckLabel(deck: MetaDeck): string {
  return (
    deck.archetype?.name?.trim() ||
    deck.archetypeName?.trim() ||
    deck.name?.trim() ||
    "Deck"
  );
}

function DeckPanel({
  deck,
  skillMeta,
  framed,
  deckIndex,
}: DeckPanelProps) {
  const totalMain = deck.mainCards ?? 0;

  const skill = deck.skill?.trim() || null;

  return (
    <div
      className={
        framed
          ? `
            flex
            flex-col
            rounded-xl
            border
            border-slate-800
            bg-[#070D1F]/50
            p-3
          `
          : "space-y-3"
      }
    >
      {framed && (
        <div
          className="
            mb-2
            flex
            items-center
            justify-between
            gap-2
            border-b
            border-slate-800
            pb-2
          "
        >
          <span
            className="
              text-[8px]
              font-black
              uppercase
              tracking-[0.16em]
              text-sky-300
            "
          >
            Deck {deckIndex + 1}
          </span>

          <span
            className="
              truncate
              text-[9px]
              font-bold
              uppercase
              tracking-[0.08em]
              text-slate-400
            "
            title={getDeckLabel(deck)}
          >
            {getDeckLabel(deck)}
          </span>
        </div>
      )}

      {framed ? (
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex min-w-0 items-center gap-1.5">
            <DuelLinksSkillIcon className="h-4 w-4 shrink-0" />

            {skill ? (
              <SkillLink
                name={skill}
                meta={skillMeta}
                className="
                  truncate
                  text-[11px]
                  font-bold
                  tracking-wide
                  text-sky-300
                "
              />
            ) : (
              <span
                className="
                  text-[11px]
                  font-bold
                  tracking-wide
                  text-slate-400
                "
              >
                No Skill
              </span>
            )}
          </div>

          <span
            className="
              shrink-0
              text-[10px]
              font-bold
              tabular-nums
              text-slate-300
            "
          >
            {totalMain} cards
          </span>
        </div>
      ) : (
        <div
          className="
            grid
            grid-cols-[1fr_auto_1fr]
            items-center
            gap-2
            pt-0.5
          "
        >
          <span aria-hidden />

          <div
            className="
              inline-flex
              items-center
              justify-center
              gap-1.5
              text-center
            "
          >
            <DuelLinksSkillIcon className="h-4 w-4 shrink-0" />

            {skill ? (
              <SkillLink
                name={skill}
                meta={skillMeta}
                className="
                  text-xs
                  font-bold
                  tracking-wide
                  text-sky-300
                "
              />
            ) : (
              <span
                className="
                  text-xs
                  font-bold
                  tracking-wide
                  text-slate-400
                "
              >
                No Skill
              </span>
            )}
          </div>

          <span
            className="
              text-right
              text-[11px]
              font-bold
              tabular-nums
              text-slate-300
            "
          >
            {totalMain} cards
          </span>
        </div>
      )}

      <div className={framed ? "flex-1 py-1" : "py-1"}>
        <DeckMainDeck deck={deck} />

        <DeckExtraDeck deck={deck} />
      </div>

      <footer className={framed ? "mt-auto pt-3" : ""}>
        <TournamentDeckActions deck={deck} />
      </footer>
    </div>
  );
}

/**
 * Sección Top Deck Lists del detalle de un torneo.
 * Agrupa todos los mazos de un mismo puesto bajo un único
 * encabezado "1st Place – Jugador". Los torneos Multi-Deck /
 * Conquest muestran sus listas en columnas paralelas.
 */
export default async function TournamentDeckLists({
  decks,
}: TournamentDeckListsProps) {
  if (decks.length === 0) {
    return null;
  }

  const totalLists = decks.reduce(
    (total, entry) => total + entry.decks.length,
    0
  );

  const playerNames = Array.from(
    new Set(
      decks
        .map(({ placement }) => placement.player?.trim())
        .filter((name): name is string => Boolean(name))
    )
  );

  const [skillMetaByName, matchedUsers] = await Promise.all([
    getSkillMetaByNames(
      decks.flatMap(({ decks: placementDecks }) =>
        placementDecks.flatMap((deck) =>
          deck.skill?.trim()
            ? [deck.skill.trim()]
            : []
        )
      )
    ),
    playerNames.length > 0
      ? prisma.user.findMany({
          where: {
            OR: playerNames.flatMap((name) => [
              { username: { equals: name, mode: "insensitive" } },
              { displayName: { equals: name, mode: "insensitive" } },
            ]),
          },
          select: {
            username: true,
            displayName: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const usernameByPlayerKey = new Map<string, string>();
  for (const user of matchedUsers) {
    if (!user.username) continue;
    usernameByPlayerKey.set(user.username.toLowerCase(), user.username);
    if (user.displayName?.trim()) {
      usernameByPlayerKey.set(
        user.displayName.trim().toLowerCase(),
        user.username
      );
    }
  }

  return (
    <section
      aria-label="Top Deck Lists"
      className="space-y-4"
    >
      <div
        className="
          flex
          flex-wrap
          items-center
          gap-2
          border-b
          border-slate-800
          pb-2
        "
      >
        <Trophy className="h-4 w-4 text-amber-300" />

        <h2
          className="
            text-[11px]
            font-black
            uppercase
            tracking-[0.2em]
            text-slate-200
          "
        >
          Top Deck Lists
        </h2>

        <span
          className="
            ml-auto
            text-[9px]
            font-black
            tabular-nums
            text-slate-500
          "
        >
          {totalLists}{" "}
          {totalLists === 1 ? "list" : "lists"}
        </span>
      </div>

      <div
        className="
          space-y-8
          divide-y
          divide-slate-800
        "
      >
        {decks.map(({ placement, decks: placementDecks }) => {
          const rawPlayer =
            placement.player?.trim() || "Duelist";

          const matchedUsername =
            usernameByPlayerKey.get(
              rawPlayer.toLowerCase()
            ) ??
            (placementDecks[0]?.author?.username &&
            !placementDecks[0]?.playerName?.trim()
              ? placementDecks[0].author.username
              : null);

          const placeLabel =
            formatTournamentPlace(placement);

          const isMultiDeck =
            placementDecks.length > 1;

          return (
            <article
              key={`${placement.place}-${placement.player}`}
              className={`
                space-y-3
                pt-6
                first:pt-1
                ${isMultiDeck ? "" : "max-w-lg"}
              `}
            >
              <header className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5 text-lg font-black tracking-tight sm:text-xl">
                  <span className="text-slate-100">
                    {placeLabel}
                  </span>
                  <span className="text-slate-400">–</span>
                  {matchedUsername ? (
                    <Link
                      href={`/user/${matchedUsername}`}
                      className="text-[#1D7BFF] transition-colors hover:text-sky-400 hover:underline"
                    >
                      {rawPlayer}
                    </Link>
                  ) : (
                    <span className="text-white">
                      {rawPlayer}
                    </span>
                  )}

                  {isMultiDeck && (
                    <span
                      className="
                        rounded
                        border
                        border-sky-500/30
                        bg-sky-500/10
                        px-1.5
                        py-0.5
                        text-[8px]
                        font-black
                        uppercase
                        tracking-[0.12em]
                        text-sky-200
                      "
                    >
                      {placementDecks.length} decks
                    </span>
                  )}
                </div>
              </header>

              {isMultiDeck ? (
                <div
                  className="
                    grid
                    grid-cols-1
                    gap-4
                    md:grid-cols-2
                    xl:grid-cols-3
                  "
                >
                  {placementDecks.map((deck, deckIndex) => {
                    const skill =
                      deck.skill?.trim() || null;

                    const skillMeta = skill
                      ? skillMetaByName.get(
                          getSkillNameKey(skill)
                        ) ?? null
                      : null;

                    return (
                      <DeckPanel
                        key={`${placement.place}-${placement.player}-${deck.id}`}
                        deck={deck}
                        skillMeta={skillMeta}
                        framed
                        deckIndex={deckIndex}
                      />
                    );
                  })}
                </div>
              ) : (
                placementDecks.map((deck) => {
                  const skill =
                    deck.skill?.trim() || null;

                  const skillMeta = skill
                    ? skillMetaByName.get(
                        getSkillNameKey(skill)
                      ) ?? null
                    : null;

                  return (
                    <DeckPanel
                      key={`${placement.place}-${placement.player}-${deck.id}`}
                      deck={deck}
                      skillMeta={skillMeta}
                      framed={false}
                      deckIndex={0}
                    />
                  );
                })
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
