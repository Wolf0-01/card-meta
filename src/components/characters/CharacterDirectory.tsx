"use client";

import Link from "next/link";

import {
  ArrowLeft,
  Plus,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";

import { useMemo, useState } from "react";

import type { CharacterListItem } from "@/lib/characters/queries";

import {
  CHARACTER_WORLDS,
} from "@/lib/characters/worlds";

import CharacterPortrait from "./CharacterPortrait";

interface CharacterDirectoryProps {
  characters: CharacterListItem[];

  canManage: boolean;
}

const ALL_WORLDS = "All";

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function CharacterDirectory({
  characters,
  canManage,
}: CharacterDirectoryProps) {
  const [search, setSearch] = useState("");

  const [world, setWorld] = useState(
    ALL_WORLDS
  );

  const worldCounts = useMemo(() => {
    const counts = new Map<string, number>();

    for (const character of characters) {
      counts.set(
        character.world,
        (counts.get(character.world) ?? 0) + 1
      );
    }

    return counts;
  }, [characters]);

  const filtered = useMemo(() => {
    const term = normalize(search);

    return characters.filter((character) => {
      if (
        world !== ALL_WORLDS &&
        character.world !== world
      ) {
        return false;
      }

      if (!term) {
        return true;
      }

      return normalize(character.name).includes(
        term
      );
    });
  }, [characters, search, world]);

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
          space-y-6
        "
      >
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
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
            Home
          </Link>

          {canManage && (
            <Link
              href="/characters/new"
              className="
                inline-flex
                h-8
                items-center
                gap-1.5
                rounded-lg
                border
                border-blue-500/40
                bg-blue-500/10
                px-3
                text-[9px]
                font-black
                uppercase
                tracking-[0.14em]
                text-blue-200
                transition-colors
                hover:border-blue-400
                hover:bg-blue-500/20
                hover:text-white
              "
            >
              <Plus className="h-3 w-3" />
              New Character
            </Link>
          )}
        </div>

        <header className="space-y-3 text-center">
          <p
            className="
              text-[9px]
              font-black
              uppercase
              tracking-[0.3em]
              text-blue-300
            "
          >
            Character Encyclopedia
          </p>

          <h1
            className="
              text-3xl
              font-black
              uppercase
              tracking-[0.16em]
              text-white
              sm:text-5xl
            "
          >
            Characters
          </h1>

          <p
            className="
              mx-auto
              max-w-2xl
              text-[11px]
              leading-relaxed
              text-slate-400
              sm:text-xs
            "
          >
            Browse every Duel Links character, their
            unlock missions, exclusive Skills and
            reward cards.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span
              className="
                inline-flex
                items-center
                gap-1.5
                rounded-md
                border
                border-slate-700/70
                bg-[#0B132B]
                px-2
                py-1
                text-[9px]
                font-bold
                uppercase
                tracking-[0.12em]
                text-slate-400
              "
            >
              <UserRound className="h-3 w-3 text-blue-300" />
              {characters.length} characters
            </span>

            <span
              className="
                inline-flex
                items-center
                gap-1.5
                rounded-md
                border
                border-slate-700/70
                bg-[#0B132B]
                px-2
                py-1
                text-[9px]
                font-bold
                uppercase
                tracking-[0.12em]
                text-slate-400
              "
            >
              <Sparkles className="h-3 w-3 text-amber-300" />
              {worldCounts.size} worlds
            </span>
          </div>
        </header>

        <section className="space-y-3">
          <div className="relative">
            <Search
              aria-hidden
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                h-4
                w-4
                -translate-y-1/2
                text-slate-500
              "
            />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search characters by name..."
              aria-label="Search characters by name"
              className="
                h-10
                w-full
                rounded-lg
                border
                border-slate-700/70
                bg-[#0B132B]
                pl-9
                pr-3
                text-xs
                text-slate-200
                placeholder:text-slate-500
                outline-none
                transition-colors
                focus:border-blue-400/70
                focus:ring-1
                focus:ring-blue-400/30
              "
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[ALL_WORLDS, ...CHARACTER_WORLDS].map(
              (item) => {
                const active = world === item;

                const count =
                  item === ALL_WORLDS
                    ? characters.length
                    : worldCounts.get(item) ?? 0;

                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setWorld(item)}
                    aria-pressed={active}
                    className={`
                      inline-flex
                      h-7
                      items-center
                      gap-1.5
                      rounded-md
                      border
                      px-2
                      text-[9px]
                      font-black
                      uppercase
                      tracking-[0.1em]
                      transition-colors
                      ${
                        active
                          ? "border-blue-400/70 bg-blue-500/20 text-white"
                          : "border-slate-700/70 bg-[#0B132B] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                      }
                    `}
                  >
                    {item}

                    <span
                      className={`
                        rounded
                        px-1
                        py-0.5
                        text-[8px]
                        tabular-nums
                        ${
                          active
                            ? "bg-blue-400/20 text-blue-100"
                            : "bg-slate-800 text-slate-500"
                        }
                      `}
                    >
                      {count}
                    </span>
                  </button>
                );
              }
            )}
          </div>
        </section>

        {filtered.length === 0 ? (
          <div
            className="
              rounded-xl
              border
              border-dashed
              border-slate-700/70
              bg-[#0B132B]/60
              px-4
              py-10
              text-center
            "
          >
            <p className="text-sm font-black text-slate-300">
              No characters match your filters
            </p>

            <p className="mt-1 text-[11px] text-slate-500">
              Try a different name or select
              another world.
            </p>
          </div>
        ) : (
          <div
            className="
              grid
              grid-cols-2
              gap-2.5
              sm:grid-cols-3
              md:grid-cols-4
              lg:grid-cols-5
              xl:grid-cols-6
            "
          >
            {filtered.map((character) => (
              <Link
                key={character.id}
                href={`/characters/${character.slug}`}
                className="
                  group
                  overflow-hidden
                  rounded-xl
                  border
                  border-slate-700/60
                  bg-[#0B132B]
                  ring-1
                  ring-inset
                  ring-white/5
                  transition-all
                  duration-150
                  hover:-translate-y-0.5
                  hover:border-blue-400/70
                  hover:shadow-[0_0_24px_rgba(59,130,246,0.22)]
                "
              >
                <div className="relative aspect-square overflow-hidden bg-slate-900">
                  <CharacterPortrait
                    src={character.portrait}
                    name={character.name}
                    sizes="(max-width: 640px) 45vw, 180px"
                    className="
                      transition-transform
                      duration-200
                      group-hover:scale-[1.04]
                    "
                  />

                  <span
                    aria-hidden
                    className="
                      absolute
                      inset-x-0
                      bottom-0
                      h-16
                      bg-gradient-to-t
                      from-[#070D1F]
                      via-[#070D1F]/50
                      to-transparent
                    "
                  />

                  <span
                    className="
                      absolute
                      left-1.5
                      top-1.5
                      rounded
                      border
                      border-sky-400/30
                      bg-slate-950/75
                      px-1.5
                      py-0.5
                      text-[8px]
                      font-black
                      uppercase
                      tracking-[0.1em]
                      text-sky-200
                      backdrop-blur-sm
                    "
                  >
                    {character.world}
                  </span>
                </div>

                <div className="space-y-1 px-2.5 py-2">
                  <h2
                    className="
                      truncate
                      text-[11px]
                      font-black
                      uppercase
                      tracking-[0.08em]
                      text-slate-100
                      transition-colors
                      group-hover:text-white
                    "
                    title={character.name}
                  >
                    {character.name}
                  </h2>

                  <p
                    className="
                      flex
                      flex-wrap
                      items-center
                      gap-x-1.5
                      gap-y-0.5
                      text-[8px]
                      font-bold
                      uppercase
                      tracking-[0.08em]
                      text-slate-500
                    "
                  >
                    <span>
                      {character.exclusiveSkillCount +
                        character.genericSkillCount}{" "}
                      skills
                    </span>

                    <span aria-hidden>·</span>

                    <span>
                      {character.dropRewardCount +
                        character.levelUpRewardCount}{" "}
                      rewards
                    </span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
