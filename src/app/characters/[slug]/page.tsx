import type { Metadata } from "next";

import Link from "next/link";

import { notFound } from "next/navigation";

import {
  ArrowLeft,
  Gift,
  Globe2,
  ListChecks,
  Sparkles,
  Trophy,
} from "lucide-react";

import CatalogCardTile from "@/components/cards/CatalogCardTile";

import CharacterActions from "@/components/characters/CharacterActions";

import CharacterPortrait from "@/components/characters/CharacterPortrait";

import SkillLink from "@/components/skills/SkillLink";

import { getCurrentUser } from "@/lib/auth/currentUser";

import { canManageGuides } from "@/lib/auth/roles";

import { getCharacterBySlug } from "@/lib/characters/queries";

import { getSkillMetaByNames } from "@/lib/skills/meta";

import { getSkillNameKey } from "@/lib/skills/slug";

import type { CardPreviewData } from "@/types/CardPreviewData";

import type { SkillMetaSummary } from "@/types/skill";

interface CharacterPageProps {
  params: Promise<{
    slug: string;
  }>;
}

function RewardGrid({
  cards,
  emptyLabel,
}: {
  cards: CardPreviewData[];
  emptyLabel: string;
}) {
  if (cards.length === 0) {
    return (
      <p
        className="
          rounded-lg
          border
          border-dashed
          border-slate-700/70
          bg-[#070D1F]/60
          px-3
          py-6
          text-center
          text-[10px]
          text-slate-500
        "
      >
        {emptyLabel}
      </p>
    );
  }

  return (
    <div
      className="
        grid
        grid-cols-3
        gap-2
        sm:grid-cols-4
      "
    >
      {cards.map((card) => (
        <div key={card.id}>
          <CatalogCardTile
            card={card}
            prefetch={false}
          />

          <p
            className="
              mt-1
              truncate
              text-[9px]
              font-bold
              text-slate-400
            "
            title={card.name}
          >
            {card.name}
          </p>
        </div>
      ))}
    </div>
  );
}

function SkillList({
  title,
  skills,
  skillMeta,
}: {
  title: string;
  skills: string[];
  skillMeta: Map<string, SkillMetaSummary>;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 border-b border-slate-800 pb-1.5">
        <h3
          className="
            text-[9px]
            font-black
            uppercase
            tracking-[0.16em]
            text-slate-300
          "
        >
          {title}
        </h3>

        <span
          className="
            ml-auto
            rounded
            border
            border-slate-700/70
            bg-[#070D1F]
            px-1.5
            py-0.5
            text-[8px]
            font-black
            tabular-nums
            text-slate-500
          "
        >
          {skills.length}
        </span>
      </div>

      {skills.length > 0 ? (
        <ul className="space-y-1.5">
          {skills.map((skill) => (
            <li
              key={skill}
              className="
                rounded-md
                border
                border-slate-800
                bg-[#070D1F]
                px-2
                py-1.5
              "
            >
              <SkillLink
                name={skill}
                meta={
                  skillMeta.get(
                    getSkillNameKey(skill)
                  ) ?? null
                }
                className="
                  text-[11px]
                  font-bold
                  text-sky-300
                "
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[10px] leading-relaxed text-slate-500">
          No Skills listed.
        </p>
      )}
    </div>
  );
}

export async function generateMetadata({
  params,
}: CharacterPageProps): Promise<Metadata> {
  const { slug } = await params;

  const character = await getCharacterBySlug(slug);

  if (!character) {
    return {
      title: "Character not found | Card Meta",
    };
  }

  return {
    title: `${character.name} | Characters | Card Meta`,

    description: `${character.name} (${character.world}) Duel Links profile: unlock missions, Skills, drop rewards and level-up rewards.`,
  };
}

export default async function CharacterPage({
  params,
}: CharacterPageProps) {
  const { slug } = await params;

  const character = await getCharacterBySlug(slug);

  if (!character) {
    notFound();
  }

  const [user, skillMeta] = await Promise.all([
    getCurrentUser(),

    getSkillMetaByNames([
      ...character.exclusiveSkills,
      ...character.genericSkills,
    ]),
  ]);

  const canManage = canManageGuides(user);

  return (
    <main
      className="
        min-h-screen
        bg-[#070D1F]
        px-3
        py-5
        text-slate-100
        sm:px-6
        sm:py-7
      "
    >
      <div
        className="
          mx-auto
          w-full
          max-w-6xl
          space-y-4
        "
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Link
            href="/characters"
            className="
              inline-flex
              items-center
              gap-1
              text-[9px]
              font-black
              uppercase
              tracking-[0.18em]
              text-slate-500
              transition-colors
              hover:text-blue-300
            "
          >
            <ArrowLeft className="h-3 w-3" />
            Back to Characters
          </Link>

          {canManage && (
            <CharacterActions
              characterId={character.id}
              slug={character.slug}
            />
          )}
        </div>

        <header
          className="
            relative
            overflow-hidden
            rounded-2xl
            border
            border-slate-700/60
            bg-[#0B132B]
            p-5
            text-center
            ring-1
            ring-inset
            ring-white/5
            sm:p-7
          "
        >
          <span
            aria-hidden
            className="
              absolute
              inset-x-0
              top-0
              h-1
              bg-gradient-to-r
              from-sky-400
              via-cyan-400
              to-blue-500
            "
          />

          <p
            className="
              text-[9px]
              font-black
              uppercase
              tracking-[0.28em]
              text-sky-300/80
            "
          >
            Character · {character.world}
          </p>

          <h1
            className="
              mt-1.5
              text-2xl
              font-black
              uppercase
              tracking-[0.14em]
              text-white
              sm:text-4xl
            "
          >
            {character.name}
          </h1>

          <div
            className="
              relative
              mx-auto
              mt-4
              aspect-square
              w-40
              overflow-hidden
              rounded-xl
              border-2
              border-slate-600/80
              bg-slate-900
              shadow-[0_18px_40px_-16px_rgba(0,0,0,0.9)]
              ring-1
              ring-inset
              ring-white/10
              sm:w-52
            "
          >
            <CharacterPortrait
              src={character.portrait}
              name={character.name}
              priority
              sizes="(max-width: 640px) 160px, 208px"
            />
          </div>

          <div
            className="
              mt-4
              flex
              flex-wrap
              items-center
              justify-center
              gap-1.5
            "
          >
            <span
              className="
                inline-flex
                items-center
                gap-1
                rounded-md
                border
                border-sky-400/30
                bg-sky-400/10
                px-2
                py-1
                text-[8px]
                font-black
                uppercase
                tracking-[0.12em]
                text-sky-200
              "
            >
              <Globe2 className="h-3 w-3" />
              {character.world}
            </span>

            <span
              className="
                inline-flex
                items-center
                gap-1
                rounded-md
                border
                border-slate-700/70
                bg-[#070D1F]
                px-2
                py-1
                text-[8px]
                font-bold
                uppercase
                tracking-[0.12em]
                text-slate-400
              "
            >
              <Sparkles className="h-3 w-3 text-amber-300" />
              {character.exclusiveSkills.length +
                character.genericSkills.length}{" "}
              Skills
            </span>

            <span
              className="
                inline-flex
                items-center
                gap-1
                rounded-md
                border
                border-slate-700/70
                bg-[#070D1F]
                px-2
                py-1
                text-[8px]
                font-bold
                uppercase
                tracking-[0.12em]
                text-slate-400
              "
            >
              <Gift className="h-3 w-3 text-emerald-300" />
              {character.dropRewards.length +
                character.levelUpRewards.length}{" "}
              rewards
            </span>
          </div>
        </header>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <section
              className="
                rounded-xl
                border
                border-slate-700/60
                bg-[#0B132B]
                p-4
                ring-1
                ring-inset
                ring-white/5
              "
            >
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <Globe2 className="h-3.5 w-3.5 text-sky-300" />

                <h2
                  className="
                    text-[10px]
                    font-black
                    uppercase
                    tracking-[0.2em]
                    text-slate-200
                  "
                >
                  General Information
                </h2>
              </div>

              <div className="mt-3 space-y-3">
                <p
                  className="
                    text-[11px]
                    font-bold
                    text-slate-300
                  "
                >
                  World:{" "}
                  <span className="text-sky-300">
                    {character.world}
                  </span>
                </p>

                <div>
                  <p
                    className="
                      flex
                      items-center
                      gap-1.5
                      text-[9px]
                      font-black
                      uppercase
                      tracking-[0.14em]
                      text-slate-400
                    "
                  >
                    <ListChecks className="h-3 w-3 text-emerald-300" />
                    Unlock Missions
                  </p>

                  {character.unlockMissions.length >
                  0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {character.unlockMissions.map(
                        (mission, index) => (
                          <li
                            key={`${mission}-${index}`}
                            className="
                              flex
                              items-start
                              gap-2
                              text-[11.5px]
                              leading-5
                              text-slate-300
                            "
                          >
                            <span
                              aria-hidden
                              className="
                                mt-1.5
                                flex
                                h-4
                                w-4
                                shrink-0
                                items-center
                                justify-center
                                rounded
                                border
                                border-emerald-400/30
                                bg-emerald-400/10
                                text-[8px]
                                font-black
                                tabular-nums
                                text-emerald-200
                              "
                            >
                              {index + 1}
                            </span>

                            <span>{mission}</span>
                          </li>
                        )
                      )}
                    </ul>
                  ) : (
                    <p className="mt-2 text-[10px] text-slate-500">
                      No unlock missions listed.
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section
              className="
                rounded-xl
                border
                border-slate-700/60
                bg-[#0B132B]
                p-4
                ring-1
                ring-inset
                ring-white/5
              "
            >
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />

                <h2
                  className="
                    text-[10px]
                    font-black
                    uppercase
                    tracking-[0.2em]
                    text-slate-200
                  "
                >
                  Skills
                </h2>
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <SkillList
                  title="Exclusive"
                  skills={character.exclusiveSkills}
                  skillMeta={skillMeta}
                />

                <SkillList
                  title="Generic"
                  skills={character.genericSkills}
                  skillMeta={skillMeta}
                />
              </div>
            </section>
          </div>

          <div className="space-y-4">
            <section
              className="
                rounded-xl
                border
                border-slate-700/60
                bg-[#0B132B]
                p-4
                ring-1
                ring-inset
                ring-white/5
              "
            >
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <Trophy className="h-3.5 w-3.5 text-emerald-300" />

                <h2
                  className="
                    text-[10px]
                    font-black
                    uppercase
                    tracking-[0.2em]
                    text-slate-200
                  "
                >
                  Drop Rewards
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
                  {character.dropRewards.length}
                </span>
              </div>

              <div className="mt-3">
                <RewardGrid
                  cards={character.dropRewards}
                  emptyLabel="No drop rewards have been added yet."
                />
              </div>
            </section>

            <section
              className="
                rounded-xl
                border
                border-slate-700/60
                bg-[#0B132B]
                p-4
                ring-1
                ring-inset
                ring-white/5
              "
            >
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <Gift className="h-3.5 w-3.5 text-sky-300" />

                <h2
                  className="
                    text-[10px]
                    font-black
                    uppercase
                    tracking-[0.2em]
                    text-slate-200
                  "
                >
                  Level-Up Rewards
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
                  {character.levelUpRewards.length}
                </span>
              </div>

              <div className="mt-3">
                <RewardGrid
                  cards={character.levelUpRewards}
                  emptyLabel="No level-up rewards have been added yet."
                />
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
