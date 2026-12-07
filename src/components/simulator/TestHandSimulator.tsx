"use client";

import Image from "next/image";

import Link from "next/link";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Check,
  ChevronDown,
  CircleAlert,
  Dices,
  Hand,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  X,
  Zap,
} from "lucide-react";

import BanlistBadge from "@/components/cards/BanlistBadge";

import CardImage from "@/components/cards/CardImage";

import RarityBadge from "@/components/cards/RarityBadge";

import SkillHoverCard from "@/components/decks/SkillHoverCard";

import { formatNumber } from "@/lib/format";

import {
  formatProbability,
  getOpeningOdds,
} from "@/lib/simulator/probability";

import type {
  SimulatorDeck,
  SimulatorDeckCard,
  SimulatorDeckSummary,
} from "@/lib/simulator/types";

type CardRole = "starter" | "brick" | "neutral";

type HandSource = "draw" | "skill";

interface HandCard {
  key: string;

  card: SimulatorDeckCard;

  source: HandSource;
}

const ROLE_STYLES: Record<
  CardRole,
  {
    ring: string;
    badge: string;
    button: string;
    label: string;
  }
> = {
  starter: {
    ring: "border-emerald-400/60 shadow-[0_0_28px_-12px_rgba(52,211,153,0.8)]",

    badge:
      "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",

    button:
      "border-emerald-400 bg-emerald-500/20 text-emerald-200",

    label: "Starter",
  },

  brick: {
    ring: "border-amber-400/60 shadow-[0_0_28px_-12px_rgba(251,191,36,0.8)]",

    badge:
      "border-amber-400/40 bg-amber-500/15 text-amber-300",

    button:
      "border-amber-400 bg-amber-500/20 text-amber-200",

    label: "Brick",
  },

  neutral: {
    ring: "border-slate-700/70",

    badge:
      "border-slate-600/50 bg-slate-700/30 text-slate-400",

    button:
      "border-slate-500 bg-slate-600/30 text-slate-200",

    label: "Neutral",
  },
};

function expandDeck(
  cards: SimulatorDeckCard[]
): SimulatorDeckCard[] {
  const expanded: SimulatorDeckCard[] = [];

  for (const card of cards) {
    for (let copy = 0; copy < card.quantity; copy += 1) {
      expanded.push(card);
    }
  }

  return expanded;
}

function shuffleDeck(
  cards: SimulatorDeckCard[]
): SimulatorDeckCard[] {
  const copy = [...cards];

  for (
    let index = copy.length - 1;
    index > 0;
    index -= 1
  ) {
    const swap = Math.floor(
      Math.random() * (index + 1)
    );

    [copy[index], copy[swap]] = [
      copy[swap],
      copy[index],
    ];
  }

  return copy;
}

interface RoleButtonProps {
  active: boolean;

  role: CardRole;

  onClick: () => void;
}

function RoleButton({
  active,
  role,
  onClick,
}: RoleButtonProps) {
  const style = ROLE_STYLES[role];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`
        rounded-md border px-1.5 py-1 text-[8px] font-black uppercase tracking-[0.08em] transition-colors
        ${
          active
            ? style.button
            : "border-slate-700/70 bg-[#070D1F] text-slate-500 hover:border-slate-500 hover:text-slate-300"
        }
      `}
    >
      {style.label}
    </button>
  );
}

interface HandCardTileProps {
  handCard: HandCard;

  role: CardRole;
}

function HandCardTile({
  handCard,
  role,
}: HandCardTileProps) {
  const style = ROLE_STYLES[role];

  return (
    <Link
      href={`/cards/${handCard.card.slug}`}
      className={`
        group relative block overflow-hidden rounded-xl border bg-[#0B132B] p-1.5
        transition-all duration-200 hover:-translate-y-1
        ${style.ring}
      `}
    >
      <div className="relative">
        <CardImage
          src={handCard.card.image}
          alt={handCard.card.name}
          className="group-hover:scale-[1.03]"
        />

        <div className="absolute left-1 top-1">
          <BanlistBadge
            status={
              handCard.card.banlistStatus
            }
            size="sm"
          />
        </div>

        <RarityBadge
          rarity={handCard.card.rarity}
          size="sm"
          className="absolute right-1 top-1"
        />
      </div>

      <div className="mt-1 flex items-center justify-between gap-1">
        <span
          className={`rounded border px-1 py-0.5 text-[7px] font-black uppercase tracking-[0.08em] ${style.badge}`}
        >
          {style.label}
        </span>

        {handCard.source === "skill" && (
          <span className="rounded border border-violet-400/40 bg-violet-500/15 px-1 py-0.5 text-[7px] font-black uppercase tracking-[0.08em] text-violet-300">
            Skill
          </span>
        )}
      </div>

      <p className="mt-1 line-clamp-2 text-center text-[10px] font-bold text-slate-100">
        {handCard.card.name}
      </p>
    </Link>
  );
}

interface ProbabilityRowProps {
  label: string;

  value4: number;

  value5: number;

  tone: "emerald" | "amber" | "sky";
}

function ProbabilityRow({
  label,
  value4,
  value5,
  tone,
}: ProbabilityRowProps) {
  const toneClasses = {
    emerald: "text-emerald-300",

    amber: "text-amber-300",

    sky: "text-sky-300",
  };

  return (
    <div className="rounded-lg border border-slate-700/50 bg-[#070D1F]/60 px-2.5 py-2">
      <p className="text-[8px] font-black uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>

      <p
        className={`mt-1 text-sm font-black tabular-nums leading-none ${toneClasses[tone]}`}
      >
        {formatProbability(value4)}{" "}
        <span className="text-[9px] font-bold text-slate-500">
          (4 cards)
        </span>{" "}
        <span className="text-slate-600">·</span>{" "}
        {formatProbability(value5)}{" "}
        <span className="text-[9px] font-bold text-slate-500">
          (5 cards)
        </span>
      </p>
    </div>
  );
}

export default function TestHandSimulator() {
  const [decks, setDecks] = useState<
    SimulatorDeckSummary[]
  >([]);

  const [decksLoading, setDecksLoading] =
    useState(true);

  const [decksError, setDecksError] = useState<
    string | null
  >(null);

  const [query, setQuery] = useState("");

  const [format, setFormat] =
    useState<"speed" | "rush">("speed");

  const [pickerOpen, setPickerOpen] =
    useState(true);

  const pickerRef =
    useRef<HTMLDivElement>(null);

  const [selectedDeckId, setSelectedDeckId] =
    useState<string | null>(null);

  const [deck, setDeck] =
    useState<SimulatorDeck | null>(null);

  const [deckLoading, setDeckLoading] =
    useState(false);

  const [deckError, setDeckError] = useState<
    string | null
  >(null);

  const [roles, setRoles] = useState<
    Record<number, CardRole>
  >({});

  const [pile, setPile] = useState<
    SimulatorDeckCard[]
  >([]);

  const [hand, setHand] = useState<HandCard[]>(
    []
  );

  const handKeyRef = useRef(0);

  const [skillOpen, setSkillOpen] =
    useState(false);

  const [skillTargetId, setSkillTargetId] =
    useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();

        if (query.trim()) {
          params.set("q", query.trim());
        }

        params.set("format", format);

        const response = await fetch(
          `/api/simulator/decks?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error("request failed");
        }

        const data = (await response.json()) as {
          decks?: SimulatorDeckSummary[];
        };

        setDecks(
          Array.isArray(data.decks)
            ? data.decks
            : []
        );

        setDecksError(null);
      } catch (error) {
        if (
          error instanceof DOMException &&
          error.name === "AbortError"
        ) {
          return;
        }

        setDecksError(
          "The public deck list could not be loaded."
        );
      } finally {
        setDecksLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, format]);

  useEffect(() => {
    if (!pickerOpen) {
      return;
    }

    function handlePointerDown(
      event: MouseEvent
    ) {
      if (
        pickerRef.current &&
        !pickerRef.current.contains(
          event.target as Node
        )
      ) {
        setPickerOpen(false);
      }
    }

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key === "Escape") {
        setPickerOpen(false);
      }
    }

    document.addEventListener(
      "mousedown",
      handlePointerDown
    );

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handlePointerDown
      );

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [pickerOpen]);

  const resetHandForDeck = useCallback(
    (nextDeck: SimulatorDeck) => {
      setRoles({});
      setHand([]);
      setPile(
        shuffleDeck(
          expandDeck(nextDeck.mainDeck)
        )
      );
      setSkillOpen(false);
      setSkillTargetId(null);
    },
    []
  );

  const loadDeck = useCallback(
    async (deckId: string) => {
      setSelectedDeckId(deckId);
      setPickerOpen(false);
      setDeckLoading(true);
      setDeckError(null);

      try {
        const response = await fetch(
          `/api/simulator/decks?id=${encodeURIComponent(
            deckId
          )}`
        );

        if (!response.ok) {
          throw new Error("request failed");
        }

        const data = (await response.json()) as {
          deck?: SimulatorDeck;
        };

        if (!data.deck) {
          throw new Error("empty deck");
        }

        setDeck(data.deck);

        resetHandForDeck(data.deck);
      } catch {
        setDeck(null);
        setDeckError(
          "This deck could not be loaded. Pick another public deck."
        );
      } finally {
        setDeckLoading(false);
      }
    },
    [resetHandForDeck]
  );

  useEffect(() => {
    if (
      selectedDeckId ||
      deck ||
      deckLoading ||
      decks.length === 0
    ) {
      return;
    }

    const timer = setTimeout(() => {
      void loadDeck(decks[0].id);
    }, 0);

    return () => {
      clearTimeout(timer);
    };
  }, [
    decks,
    deck,
    deckLoading,
    selectedDeckId,
    loadDeck,
  ]);

  const deckSize = useMemo(
    () =>
      deck?.mainDeck.reduce(
        (sum, card) => sum + card.quantity,
        0
      ) ?? 0,
    [deck]
  );

  const starterCopies = useMemo(
    () =>
      deck?.mainDeck.reduce(
        (sum, card) =>
          sum +
          (roles[card.id] === "starter"
            ? card.quantity
            : 0),
        0
      ) ?? 0,
    [deck, roles]
  );

  const brickCopies = useMemo(
    () =>
      deck?.mainDeck.reduce(
        (sum, card) =>
          sum +
          (roles[card.id] === "brick"
            ? card.quantity
            : 0),
        0
      ) ?? 0,
    [deck, roles]
  );

  const odds4 = useMemo(
    () =>
      getOpeningOdds({
        deckSize,
        starters: starterCopies,
        bricks: brickCopies,
        handSize: 4,
      }),
    [deckSize, starterCopies, brickCopies]
  );

  const odds5 = useMemo(
    () =>
      getOpeningOdds({
        deckSize,
        starters: starterCopies,
        bricks: brickCopies,
        handSize: 5,
      }),
    [deckSize, starterCopies, brickCopies]
  );

  const handHasStarter = hand.some(
    (item) =>
      roles[item.card.id] === "starter"
  );

  const handHasBrick = hand.some(
    (item) => roles[item.card.id] === "brick"
  );

  const pileGroups = useMemo(() => {
    const groups = new Map<
      number,
      {
        card: SimulatorDeckCard;
        count: number;
      }
    >();

    for (const card of pile) {
      const current = groups.get(card.id);

      if (current) {
        current.count += 1;
      } else {
        groups.set(card.id, {
          card,
          count: 1,
        });
      }
    }

    return [...groups.values()].sort((a, b) =>
      a.card.name.localeCompare(b.card.name, "en")
    );
  }, [pile]);

  const skillCards = useMemo(
    () =>
      deck?.mainDeck.map((card) => ({
        id: card.id,

        quantity: card.quantity,

        card: {
          id: card.id,
          name: card.name,
          image: card.image,
        },
      })) ?? [],
    [deck]
  );

  function addHandCard(
    card: SimulatorDeckCard,
    source: HandSource
  ) {
    handKeyRef.current += 1;

    setHand((current) => [
      ...current,
      {
        key: `${card.id}-${handKeyRef.current}`,
        card,
        source,
      },
    ]);
  }

  function drawOpening(count: number) {
    if (!deck) {
      return;
    }

    const shuffled = shuffleDeck(
      expandDeck(deck.mainDeck)
    );

    const drawn = shuffled.slice(0, count);

    setPile(shuffled.slice(count));

    handKeyRef.current = drawn.length;

    setHand(
      drawn.map((card, index) => ({
        key: `${card.id}-opening-${index}`,
        card,
        source: "draw" as const,
      }))
    );

    setSkillOpen(false);
    setSkillTargetId(null);
  }

  function drawOne() {
    if (!deck || pile.length === 0) {
      return;
    }

    const [nextCard, ...rest] = pile;

    addHandCard(nextCard, "draw");

    setPile(rest);
    setSkillOpen(false);
  }

  function resetHand() {
    if (!deck) {
      return;
    }

    setHand([]);

    setPile(
      shuffleDeck(expandDeck(deck.mainDeck))
    );

    setSkillOpen(false);
    setSkillTargetId(null);
  }

  function revealSkillCard() {
    if (!deck || pile.length === 0) {
      return;
    }

    const index = skillTargetId
      ? pile.findIndex(
          (card) => card.id === skillTargetId
        )
      : Math.floor(Math.random() * pile.length);

    const safeIndex = index < 0 ? 0 : index;

    const card = pile[safeIndex];

    addHandCard(card, "skill");

    setPile((current) =>
      current.filter(
        (_, cardIndex) => cardIndex !== safeIndex
      )
    );

    setSkillOpen(false);
    setSkillTargetId(null);
  }

  function setRole(
    cardId: number,
    role: CardRole
  ) {
    setRoles((current) => ({
      ...current,
      [cardId]: role,
    }));
  }

  function clearRoles() {
    setRoles({});
  }

  function changeFormat(next: "speed" | "rush") {
    if (next === format) {
      return;
    }

    setFormat(next);
    setDeck(null);
    setSelectedDeckId(null);
    setDeckError(null);
    setHand([]);
    setPile([]);
    setRoles({});
    setQuery("");
    setPickerOpen(true);
    setDecks([]);
    setDecksError(null);
    setDecksLoading(true);
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-300">
            Test Hand Simulator
          </p>

          <h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">
            Test your opening hand
          </h2>

          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
            Load any public Card Meta deck, tag its
            Starters and Bricks, then check the exact
            hypergeometric odds of opening them.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-700/70 bg-[#070D1F] p-1">
          {(
            [
              "speed",
              "rush",
            ] as const
          ).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => changeFormat(option)}
              className={`
                rounded-lg px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] transition-colors
                ${
                  format === option
                    ? "bg-blue-600 text-white shadow-[0_0_18px_-4px_rgba(37,99,235,0.9)]"
                    : "text-slate-400 hover:text-white"
                }
              `}
            >
              {option === "speed"
                ? "Speed"
                : "Rush"}
            </button>
          ))}
        </div>
      </header>

      <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3 sm:p-4">
        <div
          ref={pickerRef}
          className="relative w-full"
        >
          <button
            type="button"
            onClick={() =>
              setPickerOpen((open) => !open)
            }
            aria-expanded={pickerOpen}
            className="flex w-full items-center gap-3 rounded-xl border border-slate-700/70 bg-[#070D1F] px-3 py-2.5 text-left transition-colors hover:border-blue-400/60"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              <Hand className="h-4 w-4" />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                Deck
              </span>

              <span className="block truncate text-sm font-bold text-white">
                {deck
                  ? deck.name
                  : deckLoading
                    ? "Loading deck..."
                    : selectedDeckId
                      ? "Deck unavailable"
                      : "Choose a public deck..."}
              </span>

              {deck && (
                <span className="mt-0.5 block truncate text-[9px] text-slate-500">
                  {deck.archetype ?? "Unknown archetype"}
                  {deck.authorName
                    ? ` · ${deck.authorName}`
                    : ""}
                  {deck.skill
                    ? ` · Skill: ${deck.skill}`
                    : ""}
                </span>
              )}
            </span>

            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                pickerOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {pickerOpen && (
            <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-slate-700 bg-[#0B132B] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]">
              <div className="flex items-center gap-2 border-b border-slate-700/60 p-2">
                <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-700/70 bg-[#070D1F] px-2.5 py-2">
                  <Search className="h-3.5 w-3.5 text-slate-500" />

                  <input
                    value={query}
                    onChange={(event) =>
                      setQuery(event.target.value)
                    }
                    placeholder="Search by deck, archetype, player or Skill..."
                    autoFocus
                    className="w-full bg-transparent text-xs font-semibold text-white outline-none placeholder:text-slate-500"
                  />

                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                      className="text-slate-500 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-[24rem] overflow-y-auto p-1.5">
                {decksLoading ? (
                  <p className="px-3 py-6 text-center text-xs text-slate-500">
                    Loading public decks...
                  </p>
                ) : decksError ? (
                  <p className="px-3 py-6 text-center text-xs text-red-300">
                    {decksError}
                  </p>
                ) : decks.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-slate-500">
                    No public decks match this
                    search.
                  </p>
                ) : (
                  decks.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        void loadDeck(item.id)
                      }
                      className={`
                        flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors
                        ${
                          selectedDeckId === item.id
                            ? "bg-blue-600/20 text-white"
                            : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                        }
                      `}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold">
                          {item.name}
                        </span>

                        <span className="mt-0.5 block truncate text-[9px] text-slate-500">
                          {item.archetype ??
                            "Unknown"}{" "}
                          · {item.mainDeckCount} cards
                          {item.authorName
                            ? ` · ${item.authorName}`
                            : ""}
                          {item.skill
                            ? ` · ${item.skill}`
                            : ""}
                        </span>
                      </span>

                      <span className="shrink-0 rounded-md border border-slate-700/70 bg-[#070D1F] px-1.5 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-slate-400">
                        {item.format === "rush"
                          ? "Rush"
                          : "Speed"}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {deckError && (
          <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200">
            {deckError}
          </p>
        )}
      </div>

      {deckLoading ? (
        <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] px-6 py-16 text-center text-xs font-semibold text-slate-400">
          Loading the Main Deck...
        </div>
      ) : !deck ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B132B]/60 px-6 py-12 text-center">
          <Hand className="mx-auto h-10 w-10 text-slate-600" />

          <p className="mt-3 text-sm font-black text-white">
            Choose a public deck
          </p>

          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-400">
            Load a tournament list to tag its
            Starters, Bricks and simulate a four
            or five card opening hand.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-3">
            <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                    Opening hand
                  </p>

                  <h3 className="text-sm font-black text-white">
                    {hand.length > 0
                      ? `${hand.length} card${
                          hand.length === 1
                            ? ""
                            : "s"
                        } in hand`
                      : "Draw to start testing"}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {handHasStarter ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-[9px] font-black uppercase tracking-[0.1em] text-emerald-300">
                      <Check className="h-3 w-3" />
                      Starter in hand
                    </span>
                  ) : null}

                  {handHasBrick ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[9px] font-black uppercase tracking-[0.1em] text-amber-300">
                      <CircleAlert className="h-3 w-3" />
                      Brick in hand
                    </span>
                  ) : null}

                  {hand.length > 0 &&
                  !handHasStarter &&
                  !handHasBrick ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-600/50 bg-slate-700/20 px-2 py-1 text-[9px] font-black uppercase tracking-[0.1em] text-slate-400">
                      No tagged cards in hand
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => drawOpening(4)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-[10px] font-black uppercase tracking-[0.1em] text-white transition-colors hover:bg-emerald-500"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Draw 4 (Going 1st)
                </button>

                <button
                  type="button"
                  onClick={() => drawOpening(5)}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3 py-2 text-[10px] font-black uppercase tracking-[0.1em] text-white transition-colors hover:bg-sky-500"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Draw 5 (Going 2nd)
                </button>

                <button
                  type="button"
                  onClick={drawOne}
                  disabled={pile.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#070D1F] px-3 py-2 text-[10px] font-black uppercase tracking-[0.1em] text-slate-300 transition-colors hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  +1 Draw
                </button>

                <button
                  type="button"
                  onClick={resetHand}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#070D1F] px-3 py-2 text-[10px] font-black uppercase tracking-[0.1em] text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              {hand.length === 0 ? (
                <div className="mt-3 flex min-h-[12rem] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/70 bg-[#070D1F]/60 px-4 py-8 text-center">
                  <Shuffle className="h-9 w-9 text-slate-600" />

                  <p className="mt-2 text-xs font-semibold text-slate-400">
                    Choose Going 1st or Going 2nd
                    to draw your opening hand.
                  </p>
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {hand.map((handCard) => (
                    <HandCardTile
                      key={handCard.key}
                      handCard={handCard}
                      role={
                        roles[handCard.card.id] ??
                        "neutral"
                      }
                    />
                  ))}
                </div>
              )}

              {hand.length > 0 && (
                <p className="mt-2 text-[9px] font-semibold text-slate-500">
                  {hand.filter(
                    (item) =>
                      roles[item.card.id] ===
                      "starter"
                  ).length}{" "}
                  Starter /{" "}
                  {hand.filter(
                    (item) =>
                      roles[item.card.id] ===
                      "brick"
                  ).length}{" "}
                  Brick in the current hand.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3 sm:p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/40 pb-2">
                <div>
                  <p className="text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                    Main Deck
                  </p>

                  <h3 className="text-sm font-black text-white">
                    Tag Starters and Bricks
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500">
                    {starterCopies} starters ·{" "}
                    {brickCopies} bricks
                  </span>

                  <button
                    type="button"
                    onClick={clearRoles}
                    className="rounded-md border border-slate-700 bg-[#070D1F] px-2 py-1 text-[8px] font-black uppercase tracking-[0.1em] text-slate-400 transition-colors hover:border-slate-500 hover:text-white"
                  >
                    Clear tags
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
                {deck.mainDeck.map((card) => {
                  const role =
                    roles[card.id] ?? "neutral";

                  return (
                    <div
                      key={card.id}
                      className="rounded-lg border border-slate-700/60 bg-[#070D1F]/60 p-1.5"
                    >
                      <div className="flex items-start gap-2">
                        <Link
                          href={`/cards/${card.slug}`}
                          className="relative w-10 shrink-0 overflow-hidden rounded-md border border-slate-700/60"
                        >
                          <Image
                            src={
                              card.image ??
                              "/cards/default.jpg"
                            }
                            alt={card.name}
                            width={80}
                            height={116}
                            unoptimized
                            className="h-auto w-full"
                          />

                          <RarityBadge
                            rarity={card.rarity}
                            size="xs"
                            className="absolute right-0 top-0 scale-75"
                          />
                        </Link>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1">
                            <Link
                              href={`/cards/${card.slug}`}
                              className="line-clamp-2 text-[10px] font-bold leading-tight text-slate-200 transition-colors hover:text-blue-300"
                            >
                              {card.name}
                            </Link>

                            <span className="shrink-0 rounded bg-slate-800 px-1 py-0.5 text-[8px] font-black tabular-nums text-slate-300">
                              x{card.quantity}
                            </span>
                          </div>

                          <div className="mt-1 flex items-center gap-1">
                            <span className="text-[8px] font-semibold text-slate-500">
                              {card.type || "Card"}
                            </span>

                            <BanlistBadge
                              status={
                                card.banlistStatus
                              }
                              size="sm"
                              className="scale-75"
                            />
                          </div>

                          <div className="mt-1 flex flex-wrap gap-1">
                            <RoleButton
                              role="starter"
                              active={
                                role === "starter"
                              }
                              onClick={() =>
                                setRole(
                                  card.id,
                                  "starter"
                                )
                              }
                            />

                            <RoleButton
                              role="brick"
                              active={role === "brick"}
                              onClick={() =>
                                setRole(
                                  card.id,
                                  "brick"
                                )
                              }
                            />

                            <RoleButton
                              role="neutral"
                              active={
                                role === "neutral"
                              }
                              onClick={() =>
                                setRole(
                                  card.id,
                                  "neutral"
                                )
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="space-y-3 self-start xl:sticky xl:top-20">
            <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                  Deck math
                </p>

                <span className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-400">
                  <Check className="h-3 w-3 text-emerald-300" />
                  Exact
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <div className="rounded-lg border border-slate-700/50 bg-[#070D1F]/60 px-2 py-2 text-center">
                  <p className="text-lg font-black tabular-nums text-white">
                    {formatNumber(deckSize)}
                  </p>

                  <p className="text-[8px] font-black uppercase tracking-[0.1em] text-slate-500">
                    Cards
                  </p>
                </div>

                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] px-2 py-2 text-center">
                  <p className="text-lg font-black tabular-nums text-emerald-300">
                    {formatNumber(starterCopies)}
                  </p>

                  <p className="text-[8px] font-black uppercase tracking-[0.1em] text-emerald-400/80">
                    Starters
                  </p>
                </div>

                <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06] px-2 py-2 text-center">
                  <p className="text-lg font-black tabular-nums text-amber-300">
                    {formatNumber(brickCopies)}
                  </p>

                  <p className="text-[8px] font-black uppercase tracking-[0.1em] text-amber-400/80">
                    Bricks
                  </p>
                </div>
              </div>

              {starterCopies === 0 && (
                <p className="mt-2 rounded-lg border border-slate-700/50 bg-[#070D1F]/60 px-2 py-1.5 text-[9px] font-semibold leading-relaxed text-slate-400">
                  Tag at least one card as Starter
                  to calculate your opening
                  percentage.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3">
              <p className="mb-2 text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                Hypergeometric odds
              </p>

              <div className="space-y-1.5">
                <ProbabilityRow
                  label="Open with at least 1 Starter"
                  value4={odds4.starterAtLeastOne}
                  value5={odds5.starterAtLeastOne}
                  tone="emerald"
                />

                <ProbabilityRow
                  label="Clean hand (no Bricks)"
                  value4={odds4.noBricks}
                  value5={odds5.noBricks}
                  tone="sky"
                />

                <ProbabilityRow
                  label="Draw at least 1 Brick"
                  value4={odds4.atLeastOneBrick}
                  value5={odds5.atLeastOneBrick}
                  tone="amber"
                />
              </div>

              <p className="mt-2 text-[8px] font-semibold leading-relaxed text-slate-500">
                Exact distribution without
                replacement using the full Main Deck.
              </p>
            </div>

            {deck.skill && (
              <div className="rounded-2xl border border-violet-500/30 bg-[#0B132B] p-3">
                <p className="text-[8px] font-black uppercase tracking-[0.18em] text-violet-300">
                  Equipped Skill
                </p>

                <p className="mt-1 line-clamp-2 text-xs font-black text-white">
                  {deck.skill}
                </p>

                <div className="mt-2">
                  <SkillHoverCard
                    skillName={deck.skill}
                    cards={skillCards}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSkillOpen((open) => !open)
                      }
                      className="inline-flex items-center gap-2 rounded-lg border border-violet-400/50 bg-violet-500/15 px-3 py-2 text-[10px] font-black uppercase tracking-[0.1em] text-violet-200 transition-colors hover:border-violet-300 hover:bg-violet-500/25"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      Activate Skill
                    </button>
                  </SkillHoverCard>
                </div>

                {skillOpen && (
                  <div className="mt-2 rounded-lg border border-violet-500/25 bg-[#070D1F]/70 p-2">
                    <p className="text-[9px] font-semibold leading-relaxed text-slate-400">
                      Hover the button to read the
                      Skill effect, then reveal the
                      card you want to search from
                      the deck.
                    </p>

                    <select
                      value={skillTargetId ?? ""}
                      onChange={(event) =>
                        setSkillTargetId(
                          event.target.value
                            ? Number(
                                event.target.value
                              )
                            : null
                        )
                      }
                      className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B132B] px-2 py-1.5 text-[10px] font-semibold text-white outline-none"
                    >
                      <option value="">
                        Random card from deck
                      </option>

                      {pileGroups.map((group) => (
                        <option
                          key={group.card.id}
                          value={group.card.id}
                        >
                          {group.card.name} (x
                          {group.count})
                        </option>
                      ))}
                    </select>

                    <div className="mt-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={revealSkillCard}
                        disabled={pile.length === 0}
                        className="flex-1 rounded-lg bg-violet-600 px-2 py-1.5 text-[9px] font-black uppercase tracking-[0.08em] text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Reveal &amp; add
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSkillOpen(false);
                          setSkillTargetId(null);
                        }}
                        className="rounded-lg border border-slate-700 px-2 py-1.5 text-[9px] font-black uppercase tracking-[0.08em] text-slate-400 transition-colors hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>

                    <p className="mt-1.5 text-[8px] font-semibold text-slate-500">
                      {pile.length} cards left in
                      deck
                    </p>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
