"use client";

import Link from "next/link";

import {
  useRouter,
} from "next/navigation";

import {
  useState,
} from "react";

import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Plus,
  Save,
  Swords,
  Trash2,
  Trophy,
  X,
} from "lucide-react";

import {
  getAchievementLabel,
  normalizeAchievement,
} from "@/lib/decks/achievements";

import type {
  TournamentDeckOption,
  TournamentEditorData,
} from "@/lib/tournaments/editor";

import {
  formatStandingRank,
  isGlobalRankEventText,
  type TournamentRankingMode,
} from "@/lib/tournaments/rankings";

/**
 * Etiqueta compacta del selector de mazos:
 * `<Archetype> — <playerName || author> (<placement || achievement> · <skill>)`.
 */
function formatDeckOptionLabel(
  deck: TournamentDeckOption
): string {
  const archetype =
    deck.archetype?.trim() ||
    deck.name.trim() ||
    "Deck";

  const player =
    deck.playerName?.trim() ||
    deck.author?.trim() ||
    "Anonymous";

  const achievement = normalizeAchievement(
    deck.achievement
  );

  const result =
    deck.placement?.trim() ||
    getAchievementLabel(achievement);

  const skill = deck.skill?.trim();

  const details = skill
    ? `${result} · ${skill}`
    : result;

  return `${archetype} — ${player} (${details})`;
}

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

interface DraftStanding {
  key: string;

  /** Rank original si ya existía (número o etiqueta explícita). */
  rank?: number | string;

  player: string;

  archetype: string;

  /**
   * Mazos del puesto en orden. La cadena vacía representa una
   * fila sin mazo enlazado todavía.
   */
  deckIds: string[];
}

interface TournamentApiResponse {
  tournament?: {
    id: string;

    slug: string;
  };

  error?: string;

  issues?: {
    path: string;

    message: string;
  }[];
}

interface TournamentEditorProps {
  mode: "create" | "edit";

  initialTournament?: TournamentEditorData;

  deckOptions: TournamentDeckOption[];

  bannerOptions: string[];
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function toDraftStandings(
  tournament?: TournamentEditorData
): DraftStanding[] {
  if (
    !tournament ||
    tournament.standings.length === 0
  ) {
    return [
      {
        key: "standing-0",

        player: "",

        archetype: "",

        deckIds: [""],
      },
    ];
  }

  return tournament.standings.map(
    (standing, index) => {
      const deckIds =
        standing.deckIds.length > 0
          ? standing.deckIds
          : standing.deckId
            ? [standing.deckId]
            : [""];

      return {
        key: `standing-${index}`,

        rank: standing.rank ?? undefined,

        player: standing.player,

        archetype: standing.archetype,

        deckIds,
      };
    }
  );
}

export default function TournamentEditor({
  mode,
  initialTournament,
  deckOptions,
  bannerOptions,
}: TournamentEditorProps) {
  const router = useRouter();

  const [name, setName] = useState(
    initialTournament?.name ?? ""
  );

  const [organizer, setOrganizer] = useState(
    initialTournament?.organizer ?? "Community"
  );

  const [format, setFormat] = useState(
    initialTournament?.format ?? "Speed Duel"
  );

  const [playerCount, setPlayerCount] =
    useState(
      String(initialTournament?.playerCount ?? 0)
    );

  const [date, setDate] = useState(
    initialTournament?.date ?? todayIsoDate()
  );

  const [bannerUrl, setBannerUrl] =
    useState(
      initialTournament?.bannerUrl ?? ""
    );

  const [description, setDescription] =
    useState(
      initialTournament?.description ?? ""
    );

  const [rankingMode, setRankingMode] =
    useState<TournamentRankingMode>(
      initialTournament?.rankingMode ?? "standard"
    );

  const nameFormatIsGlobal =
    isGlobalRankEventText(name) ||
    isGlobalRankEventText(format);

  const effectiveRankingMode: TournamentRankingMode =
    nameFormatIsGlobal || rankingMode === "global"
      ? "global"
      : "standard";

  const [standings, setStandings] = useState<
    DraftStanding[]
  >(() => toDraftStandings(initialTournament));

  const [saving, setSaving] =
    useState(false);

  const [error, setError] = useState<
    string | null
  >(null);

  const isEdit = mode === "edit";

  function updateStanding(
    key: string,
    patch: Partial<DraftStanding>
  ) {
    setStandings((current) =>
      current.map((standing) =>
        standing.key === key
          ? {
              ...standing,
              ...patch,
            }
          : standing
      )
    );
  }

  function updateDeckId(
    standingKey: string,
    deckIndex: number,
    deckId: string
  ) {
    setStandings((current) =>
      current.map((standing) =>
        standing.key === standingKey
          ? {
              ...standing,

              deckIds: standing.deckIds.map(
                (currentDeckId, index) =>
                  index === deckIndex
                    ? deckId
                    : currentDeckId
              ),
            }
          : standing
      )
    );
  }

  function addDeck(standingKey: string) {
    setStandings((current) =>
      current.map((standing) =>
        standing.key === standingKey
          ? {
              ...standing,

              deckIds: [...standing.deckIds, ""],
            }
          : standing
      )
    );
  }

  function removeDeck(
    standingKey: string,
    deckIndex: number
  ) {
    setStandings((current) =>
      current.map((standing) => {
        if (standing.key !== standingKey) {
          return standing;
        }

        const nextDeckIds = standing.deckIds.filter(
          (_, index) => index !== deckIndex
        );

        return {
          ...standing,

          deckIds:
            nextDeckIds.length > 0
              ? nextDeckIds
              : [""],
        };
      })
    );
  }

  function moveDeck(
    standingKey: string,
    deckIndex: number,
    direction: -1 | 1
  ) {
    setStandings((current) =>
      current.map((standing) => {
        if (standing.key !== standingKey) {
          return standing;
        }

        const targetIndex = deckIndex + direction;

        if (
          targetIndex < 0 ||
          targetIndex >= standing.deckIds.length
        ) {
          return standing;
        }

        const nextDeckIds = [...standing.deckIds];

        const [moved] = nextDeckIds.splice(
          deckIndex,
          1
        );

        nextDeckIds.splice(targetIndex, 0, moved);

        return {
          ...standing,

          deckIds: nextDeckIds,
        };
      })
    );
  }

  function addStanding() {
    setStandings((current) => [
      ...current,

      {
        key: `standing-${Date.now()}-${current.length}`,

        player: "",

        archetype: "",

        deckIds: [""],
      },
    ]);
  }

  function removeStanding(key: string) {
    setStandings((current) =>
      current.length <= 1
        ? current
        : current.filter(
            (standing) =>
              standing.key !== key
          )
    );
  }

  async function handleSave() {
    if (saving) {
      return;
    }

    const cleanName = name.trim();

    const cleanOrganizer = organizer.trim();

    const cleanFormat = format.trim();

    const parsedPlayerCount = Number(
      playerCount
    );

    if (!cleanName) {
      setError("The name is required.");

      return;
    }

    if (!cleanOrganizer) {
      setError("The organizer is required.");

      return;
    }

    if (!cleanFormat) {
      setError("The format is required.");

      return;
    }

    if (
      !Number.isFinite(parsedPlayerCount) ||
      parsedPlayerCount < 0
    ) {
      setError(
        "The player count must be zero or more."
      );

      return;
    }

    const payloadStandings = standings.map(
      (standing, index) => {
        const deckIds = standing.deckIds.filter(
          (deckId) => deckId.trim().length > 0
        );

        const explicitRank =
          typeof standing.rank === "string"
            ? standing.rank.trim()
            : "";

        const hasExplicitTextRank =
          explicitRank.length > 0 &&
          !/^\d+$/.test(explicitRank);

        const rank: number | string =
          hasExplicitTextRank
            ? explicitRank
            : effectiveRankingMode === "global"
              ? `Global Rank: ${index + 1}`
              : index + 1;

        return {
          rank,

          player: standing.player.trim(),

          archetype:
            standing.archetype.trim(),

          /**
           * Se envían ambos campos: `deckIds` para el nuevo
           * soporte Multi-Deck y `deckId` para clientes y
           * reportes antiguos.
           */
          deckIds,

          deckId: deckIds[0] ?? null,
        };
      }
    );

    const invalidIndex =
      payloadStandings.findIndex(
        (standing) =>
          !standing.player ||
          !standing.archetype
      );

    if (invalidIndex >= 0) {
      setError(
        `Standing ${
          invalidIndex + 1
        } needs a player and an archetype.`
      );

      return;
    }

    setSaving(true);

    setError(null);

    try {
      const response = await fetch(
        isEdit && initialTournament
          ? `/api/tournaments/${initialTournament.id}`
          : "/api/tournaments",
        {
          method: isEdit ? "PATCH" : "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            name: cleanName,

            organizer: cleanOrganizer,

            format: cleanFormat,

            playerCount: parsedPlayerCount,

            date,

            bannerUrl: bannerUrl.trim(),

            description: description.trim(),

            rankingMode: effectiveRankingMode,

            standings: payloadStandings,
          }),
        }
      );

      const data = (await response
        .json()
        .catch(() => null)) as
        | TournamentApiResponse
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
              "Could not save the tournament.",
            issueText,
          ]
            .filter(Boolean)
            .join(" ")
        );
      }

      router.push("/tournaments");

      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save the tournament."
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
          max-w-4xl
          space-y-4
        "
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/tournaments"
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
            Back to Tournaments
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
              ? "Edit Tournament"
              : "New Tournament"}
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
              ? "Edit tournament"
              : "Add tournament"}
          </h1>

          <p
            className="
              max-w-2xl
              text-[11px]
              leading-relaxed
              text-slate-400
            "
          >
            Register a real tournament and link each
            placement to one or more public decks from the
            catalog. Multi-Deck / Conquest events can add
            multiple lists per player.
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
              <Trophy className="h-3.5 w-3.5 text-blue-300" />

              <h2
                className="
                  text-[10px]
                  font-black
                  uppercase
                  tracking-[0.2em]
                  text-slate-200
                "
              >
                Event details
              </h2>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <label className="space-y-0.5 lg:col-span-2">
                <span className={labelClass}>
                  Name
                </span>

                <input
                  type="text"
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  placeholder="Community Clash #48"
                  className={inputClass}
                />
              </label>

              <label className="space-y-0.5">
                <span className={labelClass}>
                  Organizer
                </span>

                <input
                  type="text"
                  value={organizer}
                  onChange={(event) =>
                    setOrganizer(event.target.value)
                  }
                  placeholder="Community"
                  className={inputClass}
                />
              </label>

              <label className="space-y-0.5">
                <span className={labelClass}>
                  Format
                </span>

                <input
                  type="text"
                  value={format}
                  onChange={(event) =>
                    setFormat(event.target.value)
                  }
                  placeholder="Speed Duel"
                  className={inputClass}
                />
              </label>

              <label className="space-y-0.5">
                <span className={labelClass}>
                  Players
                </span>

                <input
                  type="number"
                  min={0}
                  value={playerCount}
                  onChange={(event) =>
                    setPlayerCount(
                      event.target.value
                    )
                  }
                  placeholder="64"
                  className={inputClass}
                />
              </label>

              <label className="space-y-0.5">
                <span className={labelClass}>
                  Date
                </span>

                <div className="relative">
                  <CalendarDays
                    aria-hidden
                    className="
                      pointer-events-none
                      absolute
                      left-2.5
                      top-1/2
                      z-10
                      mt-0.5
                      h-3.5
                      w-3.5
                      -translate-y-1/2
                      text-slate-500
                    "
                  />

                  <input
                    type="date"
                    value={date}
                    onChange={(event) =>
                      setDate(event.target.value)
                    }
                    className={`
                      ${inputClass}
                      pl-8
                    `}
                  />
                </div>
              </label>

              <label className="space-y-0.5 lg:col-span-2">
                <span className={labelClass}>
                  Banner URL (optional)
                </span>

                <input
                  type="text"
                  list="tournament-banner-options"
                  value={bannerUrl}
                  onChange={(event) =>
                    setBannerUrl(event.target.value)
                  }
                  placeholder="https://example.com/banner.webp or /banners/event-banner.png"
                  className={inputClass}
                />

                <datalist id="tournament-banner-options">
                  {bannerOptions.map((option) => (
                    <option
                      key={option}
                      value={option}
                    />
                  ))}
                </datalist>

                <span className="mt-1 block text-[9px] leading-relaxed text-slate-500">
                  Pick a banner already used by another
                  tournament, paste a public image URL or
                  use a local path such as
                  /banners/kc-cup-nov-2026.png.
                </span>

                {bannerUrl.trim() && (
                  <span className="mt-2 block overflow-hidden rounded-lg border border-slate-700/70 bg-[#070D1F]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bannerUrl.trim()}
                      alt="Tournament banner preview"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-24 w-full object-cover"
                    />
                  </span>
                )}
              </label>

              <label className="space-y-0.5 lg:col-span-2">
                <span className={labelClass}>
                  Tournament information / notes
                  (optional)
                </span>

                <textarea
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  placeholder={
                    "Rules, stages, schedule or rewards.\nOne line per bullet, e.g.:\n• Stage 1: DLv. 1–15\n• Stage 2: DLv. MAX\n• Rewards: 500 gems + icon"
                  }
                  rows={5}
                  maxLength={4000}
                  className={`
                    ${inputClass}
                    min-h-[120px]
                    resize-y
                    py-2
                    leading-relaxed
                  `}
                />

                <span className="mt-1 block text-[9px] leading-relaxed text-slate-500">
                  Shown on the public tournament page. Line
                  breaks and bullet points are preserved.
                </span>
              </label>
            </div>
          </section>

          <section
            aria-label="Classification style"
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
              <Trophy className="h-3.5 w-3.5 text-blue-300" />

              <h2
                className="
                  text-[10px]
                  font-black
                  uppercase
                  tracking-[0.2em]
                  text-slate-200
                "
              >
                Ranking style
              </h2>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  setRankingMode("standard")
                }
                aria-pressed={
                  effectiveRankingMode === "standard"
                }
                disabled={nameFormatIsGlobal}
                className={`
                  rounded-lg
                  border
                  p-3
                  text-left
                  transition-colors
                  ${
                    effectiveRankingMode === "standard"
                      ? "border-blue-400/70 bg-blue-500/15 text-white"
                      : "border-slate-700/70 bg-[#070D1F] text-slate-300 hover:border-slate-500"
                  }
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                `}
              >
                <span className="block text-[10px] font-black uppercase tracking-[0.1em]">
                  Standard Top Cut (1st, 2nd, Top 4, Top 8...)
                </span>

                <span className="mt-1 block text-[9px] leading-relaxed text-slate-400">
                  Elimination brackets grouped by Top Cut.
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setRankingMode("global")
                }
                aria-pressed={
                  effectiveRankingMode === "global"
                }
                className={`
                  rounded-lg
                  border
                  p-3
                  text-left
                  transition-colors
                  ${
                    effectiveRankingMode === "global"
                      ? "border-amber-400/70 bg-amber-400/15 text-white"
                      : "border-slate-700/70 bg-[#070D1F] text-slate-300 hover:border-slate-500"
                  }
                `}
              >
                <span className="block text-[10px] font-black uppercase tracking-[0.1em]">
                  Global Rank (KC Cup / Goha Rush Festival)
                </span>

                <span className="mt-1 block text-[9px] leading-relaxed text-slate-400">
                  Exact global position: Global Rank: 1, 2, 3...
                </span>
              </button>
            </div>

            {nameFormatIsGlobal && (
              <p className="mt-2 text-[9px] leading-relaxed text-amber-200">
                Detected from the event name or format as a
                global ranking event. Standings will use
                Global Rank: N labels.
              </p>
            )}

            <p className="mt-2 text-[9px] leading-relaxed text-slate-500">
              Preview:{" "}
              {formatStandingRank(
                1,
                effectiveRankingMode
              )}{" "}
              ·{" "}
              {formatStandingRank(
                2,
                effectiveRankingMode
              )}{" "}
              ·{" "}
              {formatStandingRank(
                3,
                effectiveRankingMode
              )}{" "}
              ·{" "}
              {formatStandingRank(
                4,
                effectiveRankingMode
              )}
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Swords className="h-3.5 w-3.5 text-blue-300" />

              <h2
                className="
                  text-[10px]
                  font-black
                  uppercase
                  tracking-[0.2em]
                  text-slate-200
                "
              >
                Standings
              </h2>

              <span
                className="
                  rounded
                  border
                  border-slate-700/70
                  bg-[#0B132B]
                  px-1.5
                  py-0.5
                  text-[8px]
                  font-black
                  tabular-nums
                  text-slate-500
                "
              >
                {standings.length}
              </span>
            </div>

            <button
              type="button"
              onClick={addStanding}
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
              <Plus className="h-3.5 w-3.5" />
              Add placement
            </button>
          </div>

          <div className="space-y-2">
            {standings.map(
              (standing, index) => (
                <div
                  key={standing.key}
                  className="
                    space-y-3
                    rounded-xl
                    border
                    border-slate-700/60
                    bg-[#0B132B]
                    p-3
                    ring-1
                    ring-inset
                    ring-white/5
                  "
                >
                  <div className="flex flex-wrap items-end gap-2">
                    <span
                      title={`Placement ${index + 1}`}
                      className="
                        flex
                        h-9
                        min-w-9
                        shrink-0
                        items-center
                        justify-center
                        whitespace-nowrap
                        rounded-lg
                        border
                        border-amber-400/30
                        bg-amber-400/10
                        px-2
                        text-[9px]
                        font-black
                        tabular-nums
                        text-amber-200
                      "
                    >
                      {formatStandingRank(
                        standing.rank ?? index + 1,
                        effectiveRankingMode
                      )}
                    </span>

                    <label className="min-w-[150px] flex-1 space-y-0.5">
                      <span className={labelClass}>
                        Player
                      </span>

                      <input
                        type="text"
                        value={standing.player}
                        onChange={(event) =>
                          updateStanding(
                            standing.key,
                            {
                              player:
                                event.target.value,
                            }
                          )
                        }
                        placeholder="Player name"
                        className={inputClass}
                      />
                    </label>

                    <label className="min-w-[150px] flex-1 space-y-0.5">
                      <span className={labelClass}>
                        Archetype
                      </span>

                      <input
                        type="text"
                        value={standing.archetype}
                        onChange={(event) =>
                          updateStanding(
                            standing.key,
                            {
                              archetype:
                                event.target.value,
                            }
                          )
                        }
                        placeholder="Snake-Eye"
                        className={inputClass}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        removeStanding(
                          standing.key
                        )
                      }
                      disabled={
                        standings.length <= 1
                      }
                      aria-label={`Remove placement ${
                        index + 1
                      }`}
                      title={
                        standings.length <= 1
                          ? "The tournament needs at least one placement"
                          : "Remove placement"
                      }
                      className="
                        flex
                        h-9
                        w-9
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
                        disabled:cursor-not-allowed
                        disabled:opacity-30
                      "
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#070D1F]/60 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Layers className="h-3 w-3 text-blue-300" />

                        <span
                          className="
                            text-[9px]
                            font-black
                            uppercase
                            tracking-[0.14em]
                            text-slate-400
                          "
                        >
                          Decks
                        </span>

                        <span
                          className="
                            rounded
                            border
                            border-slate-700/70
                            bg-[#0B132B]
                            px-1.5
                            py-0.5
                            text-[8px]
                            font-black
                            tabular-nums
                            text-slate-500
                          "
                        >
                          {standing.deckIds.length}
                        </span>

                        <span className="text-[9px] text-slate-500">
                          Conquest / Multi-Deck
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          addDeck(standing.key)
                        }
                        className="
                          inline-flex
                          h-7
                          items-center
                          gap-1
                          rounded-md
                          border
                          border-blue-500/40
                          bg-blue-500/10
                          px-2
                          text-[8px]
                          font-black
                          uppercase
                          tracking-[0.12em]
                          text-blue-200
                          transition-colors
                          hover:border-blue-400
                          hover:bg-blue-500/20
                          hover:text-white
                        "
                      >
                        <Plus className="h-3 w-3" />
                        Add Deck
                      </button>
                    </div>

                    <div className="mt-2 space-y-2">
                      {standing.deckIds.map(
                        (deckId, deckIndex) => (
                          <div
                            key={`${standing.key}-deck-${deckIndex}`}
                            className="
                              flex
                              flex-wrap
                              items-center
                              gap-1.5
                              rounded-md
                              border
                              border-slate-800
                              bg-[#0B132B]
                              p-1.5
                            "
                          >
                            <span
                              aria-hidden
                              className="
                                flex
                                h-6
                                w-6
                                shrink-0
                                items-center
                                justify-center
                                rounded
                                border
                                border-slate-700
                                bg-[#070D1F]
                                text-[8px]
                                font-black
                                tabular-nums
                                text-slate-400
                              "
                            >
                              {deckIndex + 1}
                            </span>

                            <select
                              value={deckId}
                              onChange={(event) =>
                                updateDeckId(
                                  standing.key,
                                  deckIndex,
                                  event.target.value
                                )
                              }
                              aria-label={`Deck ${deckIndex + 1} for placement ${index + 1}`}
                              className={`
                                ${inputClass}
                                mt-0
                                h-8
                                min-w-[180px]
                                flex-1
                              `}
                            >
                              <option value="">
                                No linked deck
                              </option>

                              {deckOptions.map((deck) => (
                                <option
                                  key={deck.id}
                                  value={deck.id}
                                >
                                  {formatDeckOptionLabel(deck)}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  moveDeck(
                                    standing.key,
                                    deckIndex,
                                    -1
                                  )
                                }
                                disabled={deckIndex === 0}
                                aria-label={`Move deck ${deckIndex + 1} up`}
                                title="Move deck up"
                                className="
                                  flex
                                  h-7
                                  w-7
                                  items-center
                                  justify-center
                                  rounded
                                  border
                                  border-slate-700/70
                                  bg-[#070D1F]
                                  text-slate-500
                                  transition-colors
                                  hover:border-slate-500
                                  hover:text-white
                                  disabled:cursor-not-allowed
                                  disabled:opacity-30
                                "
                              >
                                <ChevronUp className="h-3 w-3" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  moveDeck(
                                    standing.key,
                                    deckIndex,
                                    1
                                  )
                                }
                                disabled={
                                  deckIndex ===
                                  standing.deckIds.length -
                                    1
                                }
                                aria-label={`Move deck ${deckIndex + 1} down`}
                                title="Move deck down"
                                className="
                                  flex
                                  h-7
                                  w-7
                                  items-center
                                  justify-center
                                  rounded
                                  border
                                  border-slate-700/70
                                  bg-[#070D1F]
                                  text-slate-500
                                  transition-colors
                                  hover:border-slate-500
                                  hover:text-white
                                  disabled:cursor-not-allowed
                                  disabled:opacity-30
                                "
                              >
                                <ChevronDown className="h-3 w-3" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  removeDeck(
                                    standing.key,
                                    deckIndex
                                  )
                                }
                                aria-label={`Remove deck ${deckIndex + 1}`}
                                title="Remove deck"
                                className="
                                  flex
                                  h-7
                                  w-7
                                  items-center
                                  justify-center
                                  rounded
                                  border
                                  border-slate-700/70
                                  bg-[#070D1F]
                                  text-slate-500
                                  transition-colors
                                  hover:border-red-500/50
                                  hover:text-red-300
                                "
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )
                      )}
                    </div>

                    <p className="mt-2 text-[8px] leading-relaxed text-slate-500">
                      Add one deck per list used by this
                      placement. Order is preserved on the
                      public report.
                    </p>
                  </div>
                </div>
              )
            )}
          </div>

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
              Placements are sorted by rank. Only public
              decks can be linked, and each placement can
              include multiple decks.
            </p>

            <div className="flex items-center gap-2">
              <Link
                href="/tournaments"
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
                    : "Publish tournament"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
