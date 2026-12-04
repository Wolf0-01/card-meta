"use client";

import Link from "next/link";

import { useRouter } from "next/navigation";

import { useState } from "react";

import {
  ArrowLeft,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Loader2,
  Plus,
  Save,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";

import GuideCardPicker from "@/components/guides/editor/GuideCardPicker";

import type {
  CharacterEditorData,
} from "@/lib/characters/editor";

import { CHARACTER_WORLDS } from "@/lib/characters/worlds";

import type { GuideEditorCard } from "@/lib/guides/editor";

import CharacterPortrait from "./CharacterPortrait";

const labelClass = `
  block
  text-[9px]
  font-black
  uppercase
  tracking-[0.16em]
  text-slate-400
`;

const inputClass = `
  mt-1
  h-9
  w-full
  rounded-lg
  border
  border-slate-700/70
  bg-[#070D1F]
  px-2.5
  text-xs
  text-slate-200
  placeholder:text-slate-500
  outline-none
  transition-colors
  focus:border-blue-400/70
  focus:ring-1
  focus:ring-blue-400/30
`;

const textareaClass = `
  mt-1
  w-full
  rounded-lg
  border
  border-slate-700/70
  bg-[#070D1F]
  px-2.5
  py-2
  text-xs
  leading-6
  text-slate-200
  placeholder:text-slate-500
  outline-none
  transition-colors
  focus:border-blue-400/70
  focus:ring-1
  focus:ring-blue-400/30
`;

interface CharacterApiResponse {
  character?: {
    id: string;

    slug: string;

    name: string;
  };

  error?: string;

  issues?: {
    path: string;

    message: string;
  }[];
}

interface CharacterEditorProps {
  mode: "create" | "edit";

  initialCharacter?: CharacterEditorData;

  portraitOptions: string[];

  skillOptions: string[];
}

interface SkillListEditorProps {
  title: string;

  description: string;

  values: string[];

  onChange: (values: string[]) => void;
}

function splitLines(value: string): string[] {
  return value
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^[-*]\s*/, "")
    )
    .filter(Boolean);
}

function SkillListEditor({
  title,
  description,
  values,
  onChange,
}: SkillListEditorProps) {
  function updateValue(
    index: number,
    value: string
  ) {
    onChange(
      values.map((entry, entryIndex) =>
        entryIndex === index
          ? value
          : entry
      )
    );
  }

  function removeValue(index: number) {
    onChange(
      values.filter(
        (_, entryIndex) =>
          entryIndex !== index
      )
    );
  }

  return (
    <div className="space-y-2">
      <div>
        <p className={labelClass}>{title}</p>

        <p className="mt-0.5 text-[9px] leading-relaxed text-slate-500">
          {description}
        </p>
      </div>

      {values.length > 0 && (
        <div className="space-y-1.5">
          {values.map((value, index) => (
            <div
              key={`${title}-${index}`}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                list="character-skill-options"
                value={value}
                onChange={(event) =>
                  updateValue(
                    index,
                    event.target.value
                  )
                }
                placeholder="Start typing a Skill name..."
                aria-label={`${title} ${
                  index + 1
                }`}
                className="
                  h-8
                  min-w-0
                  flex-1
                  rounded-lg
                  border
                  border-slate-700/70
                  bg-[#070D1F]
                  px-2.5
                  text-[11px]
                  text-slate-200
                  placeholder:text-slate-500
                  outline-none
                  transition-colors
                  focus:border-blue-400/70
                  focus:ring-1
                  focus:ring-blue-400/30
                "
              />

              <button
                type="button"
                onClick={() => removeValue(index)}
                aria-label={`Remove ${title} ${
                  index + 1
                }`}
                title="Remove Skill"
                className="
                  flex
                  h-8
                  w-8
                  shrink-0
                  items-center
                  justify-center
                  rounded-lg
                  border
                  border-slate-700/70
                  bg-[#070D1F]
                  text-slate-500
                  transition-colors
                  hover:border-red-500/50
                  hover:text-red-300
                "
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() =>
          onChange([...values, ""])
        }
        className="
          inline-flex
          h-7
          items-center
          gap-1.5
          rounded-md
          border
          border-slate-700/70
          bg-[#0B132B]
          px-2.5
          text-[8px]
          font-black
          uppercase
          tracking-[0.12em]
          text-slate-300
          transition-colors
          hover:border-blue-400/60
          hover:text-white
        "
      >
        <Plus className="h-3 w-3" />
        Add Skill
      </button>
    </div>
  );
}

export default function CharacterEditor({
  mode,
  initialCharacter,
  portraitOptions,
  skillOptions,
}: CharacterEditorProps) {
  const router = useRouter();

  const isEdit = mode === "edit";

  const [name, setName] = useState(
    initialCharacter?.name ?? ""
  );

  const [world, setWorld] = useState(
    initialCharacter?.world ?? "DM"
  );

  const [portrait, setPortrait] = useState(
    initialCharacter?.portrait ?? ""
  );

  const [unlockMissions, setUnlockMissions] =
    useState(
      initialCharacter?.unlockMissions.join(
        "\n"
      ) ?? ""
    );

  const [exclusiveSkills, setExclusiveSkills] =
    useState<string[]>(
      initialCharacter?.exclusiveSkills ?? []
    );

  const [genericSkills, setGenericSkills] =
    useState<string[]>(
      initialCharacter?.genericSkills ?? []
    );

  const [dropRewards, setDropRewards] =
    useState<GuideEditorCard[]>(
      initialCharacter?.dropRewards ?? []
    );

  const [
    levelUpRewards,
    setLevelUpRewards,
  ] = useState<GuideEditorCard[]>(
    initialCharacter?.levelUpRewards ?? []
  );

  const [saving, setSaving] =
    useState(false);

  const [error, setError] = useState<
    string | null
  >(null);

  const backHref =
    isEdit && initialCharacter
      ? `/characters/${initialCharacter.slug}`
      : "/characters";

  async function handleSave() {
    if (saving) {
      return;
    }

    const cleanName = name.trim();

    if (!cleanName) {
      setError("The character name is required.");

      return;
    }

    if (!world) {
      setError("Select a Duel Links world.");

      return;
    }

    const dropRewardCardIds = dropRewards
      .map((card) => card.id)
      .filter(
        (id): id is number =>
          typeof id === "number"
      );

    const levelUpRewardCardIds =
      levelUpRewards
        .map((card) => card.id)
        .filter(
          (id): id is number =>
            typeof id === "number"
        );

    if (
      dropRewardCardIds.length !==
        dropRewards.length ||
      levelUpRewardCardIds.length !==
        levelUpRewards.length
    ) {
      setError(
        "Some selected cards are missing their catalog ID. Remove and add them again."
      );

      return;
    }

    const payload = {
      name: cleanName,

      world,

      portrait: portrait.trim() || null,

      unlockMissions:
        splitLines(unlockMissions),

      dropRewardCardIds,

      levelUpRewardCardIds,

      exclusiveSkills: exclusiveSkills
        .map((skill) => skill.trim())
        .filter(Boolean),

      genericSkills: genericSkills
        .map((skill) => skill.trim())
        .filter(Boolean),
    };

    setSaving(true);

    setError(null);

    try {
      const response = await fetch(
        isEdit && initialCharacter
          ? `/api/characters/${initialCharacter.id}`
          : "/api/characters",
        {
          method: isEdit ? "PUT" : "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify(payload),
        }
      );

      const data = (await response
        .json()
        .catch(() => null)) as
        | CharacterApiResponse
        | null;

      if (!response.ok) {
        const issueText = Array.isArray(
          data?.issues
        )
          ? data.issues
              .map((issue) => issue.message)
              .join(" ")
          : "";

        throw new Error(
          [
            data?.error ??
              "Could not save the character.",
            issueText,
          ]
            .filter(Boolean)
            .join(" ")
        );
      }

      const slug = data?.character?.slug;

      router.push(
        slug
          ? `/characters/${slug}`
          : "/characters"
      );

      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save the character."
      );

      setSaving(false);
    }
  }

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
          max-w-5xl
          space-y-4
        "
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={backHref}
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

            {isEdit
              ? "Back to character"
              : "Back to Characters"}
          </Link>
        </div>

        <header className="space-y-1.5">
          <p
            className="
              text-[9px]
              font-black
              uppercase
              tracking-[0.3em]
              text-blue-300
            "
          >
            {isEdit
              ? "Edit Character"
              : "New Character"}
          </p>

          <h1
            className="
              text-2xl
              font-black
              uppercase
              tracking-[0.14em]
              text-white
              sm:text-4xl
            "
          >
            {isEdit
              ? "Edit character"
              : "New character"}
          </h1>

          <p
            className="
              max-w-2xl
              text-[11px]
              leading-relaxed
              text-slate-400
            "
          >
            Fill in the character profile, its unlock
            missions, Skills and real reward cards from
            the Speed and Rush catalogs.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="
              rounded-lg
              border
              border-red-500/40
              bg-red-500/10
              px-3
              py-2.5
              text-[11px]
              leading-relaxed
              text-red-200
            "
          >
            {error}
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();

            void handleSave();
          }}
          className="space-y-4"
        >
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
            <div className="mb-3 flex items-center gap-2 border-b border-slate-800 pb-2">
              <UserRound className="h-3.5 w-3.5 text-blue-300" />

              <h2
                className="
                  text-[10px]
                  font-black
                  uppercase
                  tracking-[0.2em]
                  text-slate-200
                "
              >
                General information
              </h2>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <label className="space-y-0.5">
                <span className={labelClass}>
                  Character name
                </span>

                <input
                  type="text"
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  placeholder="Akira Zaizen"
                  className={inputClass}
                />
              </label>

              <label className="space-y-0.5">
                <span className={labelClass}>
                  World
                </span>

                <select
                  value={world}
                  onChange={(event) =>
                    setWorld(event.target.value)
                  }
                  className={inputClass}
                >
                  {CHARACTER_WORLDS.map(
                    (worldOption) => (
                      <option
                        key={worldOption}
                        value={worldOption}
                      >
                        {worldOption}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="space-y-0.5 lg:col-span-2">
                <span className={labelClass}>
                  Portrait path or URL
                </span>

                <div className="flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-slate-500" />

                  <input
                    type="text"
                    list="character-portrait-options"
                    value={portrait}
                    onChange={(event) =>
                      setPortrait(
                        event.target.value
                      )
                    }
                    placeholder="/characters/akira-zaizen.webp"
                    className={inputClass}
                  />
                </div>

                <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
                  Leave empty to use the portrait
                  already available in
                  public/characters for this name.
                </p>
              </label>

              <div className="space-y-1">
                <span className={labelClass}>
                  Portrait preview
                </span>

                <div
                  className="
                    relative
                    aspect-square
                    w-32
                    overflow-hidden
                    rounded-xl
                    border
                    border-slate-700/70
                    bg-slate-900
                    ring-1
                    ring-inset
                    ring-white/5
                  "
                >
                  <CharacterPortrait
                    src={portrait.trim() || null}
                    name={name || "?"}
                    sizes="128px"
                  />
                </div>
              </div>
            </div>

            <datalist id="character-portrait-options">
              {portraitOptions.map((option) => (
                <option
                  key={option}
                  value={option}
                />
              ))}
            </datalist>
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
            <div className="mb-3 flex items-center gap-2 border-b border-slate-800 pb-2">
              <ListChecks className="h-3.5 w-3.5 text-emerald-300" />

              <h2
                className="
                  text-[10px]
                  font-black
                  uppercase
                  tracking-[0.2em]
                  text-slate-200
                "
              >
                Unlock missions
              </h2>
            </div>

            <label className="space-y-0.5">
              <span className={labelClass}>
                Missions (one per line, in order)
              </span>

              <textarea
                rows={6}
                value={unlockMissions}
                onChange={(event) =>
                  setUnlockMissions(
                    event.target.value
                  )
                }
                placeholder={
                  "Reach Stage 5 in VRAINS\nSummon a Cyberse monster 3 times\nWin a Duel using a Link Monster"
                }
                className={textareaClass}
              />
            </label>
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
            <div className="mb-3 flex items-center gap-2 border-b border-slate-800 pb-2">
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

            <datalist id="character-skill-options">
              {skillOptions.map((option) => (
                <option
                  key={option}
                  value={option}
                />
              ))}
            </datalist>

            <div className="grid gap-4 lg:grid-cols-2">
              <SkillListEditor
                title="Exclusive Skills"
                description="Skills unlocked only by this character."
                values={exclusiveSkills}
                onChange={setExclusiveSkills}
              />

              <SkillListEditor
                title="Generic Skills"
                description="Shared Skills available to this character."
                values={genericSkills}
                onChange={setGenericSkills}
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
            <div className="mb-3 flex items-center gap-2 border-b border-slate-800 pb-2">
              <Layers className="h-3.5 w-3.5 text-sky-300" />

              <h2
                className="
                  text-[10px]
                  font-black
                  uppercase
                  tracking-[0.2em]
                  text-slate-200
                "
              >
                Reward cards
              </h2>
            </div>

            <div className="space-y-5">
              <GuideCardPicker
                label="Drop Rewards"
                hint="Search the Speed or Rush catalog to add cards dropped by this character."
                searchPlaceholder="Search a drop reward card..."
                selected={dropRewards}
                onChange={setDropRewards}
              />

              <div className="border-t border-slate-800 pt-4">
                <GuideCardPicker
                  label="Level-Up Rewards"
                  hint="Search the Speed or Rush catalog to add cards awarded on level up."
                  searchPlaceholder="Search a level-up reward card..."
                  selected={levelUpRewards}
                  onChange={setLevelUpRewards}
                />
              </div>
            </div>
          </section>

          <div
            className="
              sticky
              bottom-3
              z-10
              flex
              flex-wrap
              items-center
              justify-between
              gap-2
              rounded-xl
              border
              border-slate-700/70
              bg-[#0B132B]/95
              p-2.5
              shadow-[0_16px_40px_-20px_rgba(0,0,0,0.9)]
              backdrop-blur
            "
          >
            <p className="text-[10px] leading-relaxed text-slate-500">
              The slug is generated automatically from the
              character name and kept unique.
            </p>

            <div className="flex items-center gap-2">
              <Link
                href={backHref}
                className="
                  inline-flex
                  h-8
                  items-center
                  rounded-lg
                  border
                  border-slate-700/70
                  bg-[#070D1F]
                  px-3
                  text-[9px]
                  font-black
                  uppercase
                  tracking-[0.14em]
                  text-slate-300
                  transition-colors
                  hover:border-slate-500
                  hover:text-white
                "
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={saving}
                className="
                  inline-flex
                  h-8
                  items-center
                  gap-1.5
                  rounded-lg
                  border
                  border-emerald-500/40
                  bg-emerald-500/15
                  px-3
                  text-[9px]
                  font-black
                  uppercase
                  tracking-[0.14em]
                  text-emerald-200
                  transition-colors
                  hover:border-emerald-400
                  hover:bg-emerald-500/25
                  hover:text-white
                  disabled:cursor-wait
                  disabled:opacity-60
                "
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}

                {saving
                  ? "Saving..."
                  : isEdit
                    ? "Save changes"
                    : "Create character"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
