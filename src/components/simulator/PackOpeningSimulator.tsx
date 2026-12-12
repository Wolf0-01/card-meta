"use client";

import Image from "next/image";

import Link from "next/link";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ChevronDown,
  Layers,
  PackageOpen,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import BanlistBadge from "@/components/cards/BanlistBadge";

import CardImage from "@/components/cards/CardImage";

import RarityBadge from "@/components/cards/RarityBadge";

import {
  RARITY_STYLES,
  type CardRarity,
} from "@/components/cards/cardRarity";

import {
  formatDate,
  formatNumber,
} from "@/lib/format";

import {
  SIMULATOR_RARITY_ORDER,
  type SimulatorBoxCard,
  type SimulatorBoxDetails,
  type SimulatorBoxSummary,
} from "@/lib/simulator/types";

type BoxFormat = "speed" | "rush";

const EMPTY_RARITY_STATS: Record<
  CardRarity,
  number
> = {
  UR: 0,
  SR: 0,
  R: 0,
  N: 0,
};

const OPENED_CARD_STYLES: Record<
  CardRarity,
  string
> = {
  UR:
    "border-amber-300/70 bg-amber-400/[0.06] shadow-[0_0_42px_-10px_rgba(251,191,36,0.9)]",

  SR:
    "border-cyan-300/60 bg-cyan-400/[0.06] shadow-[0_0_38px_-12px_rgba(34,211,238,0.8)]",

  R:
    "border-orange-500/30 bg-[#0B132B]",

  N:
    "border-slate-700/70 bg-[#0B132B]",
};

function buildPool(
  box: SimulatorBoxDetails | null
): Record<number, number> {
  const pool: Record<number, number> = {};

  if (!box) {
    return pool;
  }

  for (const card of box.cards) {
    pool[card.id] = card.copies;
  }

  return pool;
}

function drawCard(
  cards: SimulatorBoxCard[],
  pool: Record<number, number>
): SimulatorBoxCard | null {
  const available = cards.filter(
    (card) => (pool[card.id] ?? 0) > 0
  );

  if (available.length === 0) {
    return null;
  }

  const total = available.reduce(
    (sum, card) => sum + (pool[card.id] ?? 0),
    0
  );

  if (total <= 0) {
    return null;
  }

  let roll = Math.random() * total;

  for (const card of available) {
    roll -= pool[card.id] ?? 0;

    if (roll < 0) {
      pool[card.id] = (pool[card.id] ?? 0) - 1;

      return card;
    }
  }

  const fallback = available[available.length - 1];

  pool[fallback.id] =
    (pool[fallback.id] ?? 0) - 1;

  return fallback;
}

interface OpenedCardProps {
  card: SimulatorBoxCard;

  /** Vacío para la carta principal del sobre. */
  compact?: boolean;

  /**
   * Cuando existe, la tarjeta se renderiza como botón y
   * nunca navega fuera del simulador.
   */
  onActivate?: () => void;
}

function OpenedCard({
  card,
  compact = false,
  onActivate,
}: OpenedCardProps) {
  const cardClassName = `
    group relative block w-full rounded-xl border text-left
    transition-all duration-200 hover:-translate-y-1 hover:border-blue-300/70
    ${OPENED_CARD_STYLES[card.rarity]}
    ${compact ? "p-1.5" : "p-2"}
    ${onActivate ? "cursor-pointer" : ""}
  `;

  const content = (
    <>
      <span
        aria-hidden
        className={`
          absolute inset-x-0 top-0 h-1 rounded-t-xl
          ${RARITY_STYLES[card.rarity].strip}
          ${RARITY_STYLES[card.rarity].glow}
        `}
      />

      <div className="relative">
        <CardImage
          src={card.image}
          alt={card.name}
          className="group-hover:scale-[1.03]"
        />

        <div className="absolute left-1 top-1 z-20 flex items-center gap-1">
          <BanlistBadge
            status={card.banlistStatus}
            size="sm"
          />
        </div>

        <RarityBadge
          rarity={card.rarity}
          size={compact ? "sm" : "md"}
          className={`
            absolute right-0 z-20 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]
            ${compact ? "-top-2" : "-top-2.5"}
          `}
        />
      </div>
    </>
  );

  if (onActivate) {
    return (
      <button
        type="button"
        onClick={onActivate}
        title={card.name}
        className={cardClassName}
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      href={`/cards/${card.slug}`}
      title={card.name}
      className={cardClassName}
    >
      {content}
    </Link>
  );
}

interface PoolTileProps {
  card: SimulatorBoxCard;

  remaining: number;
}

function PoolTile({
  card,
  remaining,
}: PoolTileProps) {
  const depleted = remaining <= 0;

  return (
    <Link
      href={`/cards/${card.slug}`}
      className={`
        group relative block rounded-lg border p-1
        transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/60
        ${
          depleted
            ? "border-slate-800 bg-[#070D1F]/70 opacity-40 saturate-0"
            : "border-slate-700/60 bg-[#0B132B]"
        }
      `}
      title={`${card.name} · ${remaining}/${card.copies} copies left`}
    >
      <span
        aria-hidden
        className={`
          absolute inset-x-0 top-0 h-0.5 rounded-t-lg
          ${RARITY_STYLES[card.rarity].strip}
        `}
      />

      <div className="relative">
        <Image
          src={card.image ?? "/cards/default.jpg"}
          alt={card.name}
          width={220}
          height={320}
          unoptimized
          className="h-auto w-full rounded-md object-cover"
        />

        <RarityBadge
          rarity={card.rarity}
          size="xs"
          className="absolute -top-1.5 right-0 z-20"
        />

        <BanlistBadge
          status={card.banlistStatus}
          size="sm"
          className="absolute left-0.5 top-0.5 scale-75"
        />

        <span
          className={`
            absolute bottom-0.5 right-0.5 rounded-md px-1.5 py-0.5
            text-[9px] font-black tabular-nums shadow-lg
            ${
              depleted
                ? "bg-slate-800 text-slate-400"
                : remaining === card.copies
                  ? "bg-blue-600/90 text-white"
                  : "bg-amber-500/90 text-amber-950"
            }
          `}
        >
          {remaining}/{card.copies}
        </span>
      </div>
    </Link>
  );
}

interface StatCardProps {
  label: string;

  value: string;

  hint?: string;

  accent?: string;
}

function StatCard({
  label,
  value,
  hint,
  accent = "text-white",
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-700/60 bg-[#070D1F]/60 px-3 py-2.5">
      <p className="text-[8px] font-black uppercase tracking-[0.16em] text-slate-500">
        {label}
      </p>

      <p
        className={`mt-1 text-xl font-black tabular-nums leading-none ${accent}`}
      >
        {value}
      </p>

      {hint && (
        <p className="mt-1 text-[9px] font-semibold text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}

export default function PackOpeningSimulator() {
  const [boxes, setBoxes] = useState<
    SimulatorBoxSummary[]
  >([]);

  const [boxesLoading, setBoxesLoading] =
    useState(true);

  const [boxesError, setBoxesError] = useState<
    string | null
  >(null);

  const [format, setFormat] =
    useState<BoxFormat>("speed");

  const [selectorOpen, setSelectorOpen] =
    useState(false);

  const [search, setSearch] = useState("");

  const selectorRef =
    useRef<HTMLDivElement>(null);

  const [selectedName, setSelectedName] =
    useState<string | null>(null);

  const [box, setBox] =
    useState<SimulatorBoxDetails | null>(null);

  const [boxLoading, setBoxLoading] =
    useState(false);

  const [boxError, setBoxError] = useState<
    string | null
  >(null);

  const [pool, setPool] = useState<
    Record<number, number>
  >({});

  const [packsOpened, setPacksOpened] =
    useState(0);

  const [currentPack, setCurrentPack] = useState<
    SimulatorBoxCard[]
  >([]);

  const [batchPulls, setBatchPulls] = useState<
    SimulatorBoxCard[]
  >([]);

  const [revealedIndex, setRevealedIndex] =
    useState(0);

  const [rarityStats, setRarityStats] =
    useState<Record<CardRarity, number>>(
      EMPTY_RARITY_STATS
    );

  const [showPool, setShowPool] =
    useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadBoxes() {
      try {
        const response = await fetch(
          "/api/simulator/boxes"
        );

        if (!response.ok) {
          throw new Error("request failed");
        }

        const data = (await response.json()) as {
          boxes?: SimulatorBoxSummary[];
        };

        if (!cancelled) {
          setBoxes(
            Array.isArray(data.boxes)
              ? data.boxes
              : []
          );

          setBoxesError(null);
        }
      } catch {
        if (!cancelled) {
          setBoxesError(
            "The box catalog could not be loaded."
          );
        }
      } finally {
        if (!cancelled) {
          setBoxesLoading(false);
        }
      }
    }

    loadBoxes();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectorOpen) {
      return;
    }

    function handlePointerDown(
      event: MouseEvent
    ) {
      if (
        selectorRef.current &&
        !selectorRef.current.contains(
          event.target as Node
        )
      ) {
        setSelectorOpen(false);
      }
    }

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key === "Escape") {
        setSelectorOpen(false);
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
  }, [selectorOpen]);

  const filteredBoxes = useMemo(() => {
    const term = search.trim().toLowerCase();

    return boxes.filter((item) => {
      if (item.format !== format) {
        return false;
      }

      if (!term) {
        return true;
      }

      return item.name
        .toLowerCase()
        .includes(term);
    });
  }, [boxes, format, search]);

  const packsLeft = box
    ? Math.max(0, box.packs - packsOpened)
    : 0;

  const gemsSpent = packsOpened * 50;

  const revealedCardIndex =
    currentPack.length === 0
      ? 0
      : Math.min(
          revealedIndex,
          currentPack.length - 1
        );

  const activeCard =
    currentPack[revealedCardIndex] ?? null;

  const hasMoreCards =
    revealedCardIndex < currentPack.length - 1;

  function revealNextCard() {
    setRevealedIndex((current) =>
      Math.min(
        current + 1,
        Math.max(0, currentPack.length - 1)
      )
    );
  }

  function clearCurrentPack() {
    setCurrentPack([]);
    setRevealedIndex(0);
  }

  function handleCardActivate() {
    if (hasMoreCards) {
      revealNextCard();
      return;
    }

    clearCurrentPack();
  }

  const groupedCards = useMemo(() => {
    if (!box) {
      return [];
    }

    return SIMULATOR_RARITY_ORDER.map(
      (rarity) => ({
        rarity,

        cards: box.cards.filter(
          (card) => card.rarity === rarity
        ),
      })
    ).filter((group) => group.cards.length > 0);
  }, [box]);

  function resetBoxState(
    nextBox: SimulatorBoxDetails
  ) {
    setPool(buildPool(nextBox));
    setPacksOpened(0);
    setCurrentPack([]);
    setBatchPulls([]);
    setRevealedIndex(0);
    setRarityStats(EMPTY_RARITY_STATS);
  }

  async function selectBox(boxName: string) {
    setSelectorOpen(false);
    setSearch("");
    setSelectedName(boxName);
    setBoxLoading(true);
    setBoxError(null);

    try {
      const response = await fetch(
        `/api/simulator/boxes/${encodeURIComponent(
          boxName
        )}`
      );

      if (!response.ok) {
        throw new Error("request failed");
      }

      const data = (await response.json()) as {
        box?: SimulatorBoxDetails;
      };

      if (!data.box) {
        throw new Error("empty box");
      }

      setBox(data.box);
      resetBoxState(data.box);
    } catch {
      setBox(null);
      setBoxError(
        "This box could not be loaded. Try another one."
      );
    } finally {
      setBoxLoading(false);
    }
  }

  function openPacks(count: number) {
    if (!box || packsLeft <= 0) {
      return;
    }

    const packsToOpen = Math.min(
      count,
      packsLeft
    );

    if (packsToOpen <= 0) {
      return;
    }

    const nextPool = { ...pool };

    const pulled: SimulatorBoxCard[] = [];

    let lastPack: SimulatorBoxCard[] = [];

    for (
      let pack = 0;
      pack < packsToOpen;
      pack += 1
    ) {
      const packCards: SimulatorBoxCard[] = [];

      for (let slot = 0; slot < 3; slot += 1) {
        const card = drawCard(
          box.cards,
          nextPool
        );

        if (card) {
          packCards.push(card);
        }
      }

      pulled.push(...packCards);
      lastPack = packCards;
    }

    setPool(nextPool);
    setPacksOpened(
      (current) => current + packsToOpen
    );
    setCurrentPack(lastPack);
    setBatchPulls(pulled);
    setRevealedIndex(0);

    setRarityStats((current) => {
      const next = { ...current };

      for (const card of pulled) {
        next[card.rarity] += 1;
      }

      return next;
    });
  }

  function resetBox() {
    if (!box) {
      return;
    }

    resetBoxState(box);
  }

  const latestBoxes = useMemo(
    () =>
      boxes
        .filter((item) => item.format === format)
        .slice(0, 4),
    [boxes, format]
  );

  return (
    <section className="space-y-4">
      <style>{`
        @keyframes pack-card-reveal {
          from {
            opacity: 0.45;
            transform: translateY(16px) scale(0.955);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-300">
            Pack Opening Simulator
          </p>

          <h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">
            Open a real Duel Links box
          </h2>

          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
            Every box is finite and uses the real
            copies published by Duel Links Meta. Pull
            packs, track your gems and see how many
            URs and SRs are still inside.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-700/70 bg-[#070D1F] p-1">
          {(
            [
              "speed",
              "rush",
            ] as BoxFormat[]
          ).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFormat(option)}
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
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            ref={selectorRef}
            className="relative w-full lg:max-w-xl"
          >
            <button
              type="button"
              onClick={() =>
                setSelectorOpen((open) => !open)
              }
              aria-expanded={selectorOpen}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-700/70 bg-[#070D1F] px-3 py-2.5 text-left transition-colors hover:border-blue-400/60"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-300">
                <Layers className="h-4 w-4" />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                  Box
                </span>

                <span className="block truncate text-sm font-bold text-white">
                  {selectedName ??
                    "Choose a Box..."}
                </span>
              </span>

              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                  selectorOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {selectorOpen && (
              <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-slate-700 bg-[#0B132B] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]">
                <div className="border-b border-slate-700/60 p-2">
                  <div className="flex items-center gap-2 rounded-lg border border-slate-700/70 bg-[#070D1F] px-2.5 py-2">
                    <Search className="h-3.5 w-3.5 text-slate-500" />

                    <input
                      value={search}
                      onChange={(event) =>
                        setSearch(
                          event.target.value
                        )
                      }
                      placeholder="Search boxes..."
                      autoFocus
                      className="w-full bg-transparent text-xs font-semibold text-white outline-none placeholder:text-slate-500"
                    />

                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        aria-label="Clear search"
                        className="text-slate-500 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-[22rem] overflow-y-auto p-1.5">
                  {boxesLoading ? (
                    <p className="px-3 py-6 text-center text-xs text-slate-500">
                      Loading boxes...
                    </p>
                  ) : boxesError ? (
                    <p className="px-3 py-6 text-center text-xs text-red-300">
                      {boxesError}
                    </p>
                  ) : filteredBoxes.length ===
                    0 ? (
                    <p className="px-3 py-6 text-center text-xs text-slate-500">
                      No boxes match this
                      search.
                    </p>
                  ) : (
                    filteredBoxes.map((item) => (
                      <button
                        key={`${item.slug}-${item.format}`}
                        type="button"
                        onClick={() =>
                          selectBox(item.name)
                        }
                        className={`
                          flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors
                          ${
                            selectedName ===
                            item.name
                              ? "bg-blue-600/20 text-white"
                              : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                          }
                        `}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold">
                            {item.name}
                          </span>

                          <span className="mt-0.5 block text-[9px] text-slate-500">
                            {item.type} ·{" "}
                            {item.cardCount} cards ·{" "}
                            {item.packs} packs
                            {item.releasedAt
                              ? ` · ${formatDate(
                                  item.releasedAt
                                )}`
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

          {box && (
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-400">
              <span className="rounded-md border border-slate-700/70 bg-[#070D1F] px-2 py-1">
                {box.type}
              </span>

              <span className="rounded-md border border-slate-700/70 bg-[#070D1F] px-2 py-1">
                {box.cardCount} cards
              </span>

              <span className="rounded-md border border-slate-700/70 bg-[#070D1F] px-2 py-1">
                {formatNumber(box.copies)} copies
              </span>

              {box.releasedAt && (
                <span className="rounded-md border border-slate-700/70 bg-[#070D1F] px-2 py-1">
                  {formatDate(box.releasedAt)}
                </span>
              )}
            </div>
          )}
        </div>

        {boxError && (
          <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200">
            {boxError}
          </p>
        )}
      </div>

      {!box && !boxLoading ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B132B]/60 px-6 py-12 text-center">
          <PackageOpen className="mx-auto h-10 w-10 text-slate-600" />

          <p className="mt-3 text-sm font-black text-white">
            Choose a box to start opening
          </p>

          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-400">
            Pick a Speed or Rush box above. The
            simulator will recreate every pack with
            the real card pool and copy counts.
          </p>

          {latestBoxes.length > 0 && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {latestBoxes.map((item) => (
                <button
                  key={`${item.slug}-${item.format}`}
                  type="button"
                  onClick={() => selectBox(item.name)}
                  className="rounded-lg border border-slate-700/70 bg-[#070D1F] px-3 py-2 text-[10px] font-bold text-slate-300 transition-colors hover:border-blue-400/60 hover:text-white"
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : boxLoading ? (
        <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] px-6 py-16 text-center text-xs font-semibold text-slate-400">
          Loading the box pool...
        </div>
      ) : box ? (
        <>
          <div className="lg:grid lg:grid-cols-[340px_1fr] lg:items-start lg:gap-5">
            <div className="mx-auto flex min-h-[410px] w-full max-w-[320px] flex-col justify-between rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3.5 sm:min-h-[430px] sm:max-w-[340px] lg:mx-0">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                  Current pack
                </p>

                <h3 className="text-sm font-black text-white">
                  {currentPack.length > 0
                    ? "These are your pulled cards"
                    : "Open a pack to reveal cards"}
                </h3>
              </div>

              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/60 bg-[#070D1F] px-2 py-1 text-[9px] font-bold text-slate-400">
                <Image
                  src="/icons/gem.png"
                  alt="Gems"
                  width={14}
                  height={14}
                  unoptimized
                  className="h-3.5 w-3.5 object-contain"
                />
                50 gems / pack
              </span>
            </div>

            {currentPack.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/70 bg-[#070D1F]/60 px-4 py-8 text-center">
                <PackageOpen className="h-9 w-9 text-slate-600" />

                <p className="mt-2 text-xs font-semibold text-slate-400">
                  Your next pack has 3 cards.
                  URs and SRs will glow here.
                </p>
              </div>
            ) : activeCard ? (
              <div className="flex flex-1 flex-col items-center justify-center">
                <div className="w-44 sm:w-48">
                  <div className="relative">
                  {currentPack.map((card, index) => {
                    if (
                      index <= revealedCardIndex
                    ) {
                      return null;
                    }

                    const depth =
                      index - revealedCardIndex;

                    return (
                      <div
                        key={`${card.id}-stack-${index}`}
                        aria-hidden
                        className="absolute inset-0 rounded-xl border border-slate-700/70 bg-gradient-to-br from-[#15234A] via-[#0B132B] to-[#071022] shadow-[0_20px_35px_-20px_rgba(0,0,0,0.95)] transition-transform duration-300"
                        style={{
                          transform: `translateY(${
                            depth * 8
                          }px) scale(${
                            1 - depth * 0.04
                          })`,
                        }}
                      >
                        <div className="flex h-full flex-col items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.18),transparent_68%)]">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-blue-400/20 bg-blue-500/10 text-blue-300/70">
                            <Layers className="h-3.5 w-3.5" />
                          </span>

                          <span className="text-[7px] font-black uppercase tracking-[0.16em] text-slate-500">
                            Card {index + 1}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  <div
                    key={`${activeCard.id}-${revealedCardIndex}`}
                    className="relative z-10"
                    style={{
                      animation:
                        "pack-card-reveal 320ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  >
                    <OpenedCard
                      card={activeCard}
                      compact
                      onActivate={handleCardActivate}
                    />
                  </div>
                  </div>
                </div>

                <p className="mt-3 text-center text-[8px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Card {revealedCardIndex + 1} of{" "}
                  {currentPack.length}
                  <span className="ml-1.5 normal-case tracking-normal text-slate-600">
                    ·{" "}
                    {hasMoreCards
                      ? "tap the card for the next one"
                      : "tap the card to clear pack"}
                  </span>
                </p>
              </div>
            ) : null}
            </div>

            <div className="mt-3 rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3 sm:p-4 lg:mt-0 lg:flex lg:min-h-[430px] lg:flex-col lg:justify-between">
              <div>
                <div className="grid grid-cols-2 gap-2.5">
                  <StatCard
                    label="Packs Opened"
                    value={formatNumber(packsOpened)}
                    hint={`of ${formatNumber(box.packs)}`}
                    accent="text-blue-300"
                  />

                  <StatCard
                    label="Packs Left"
                    value={formatNumber(packsLeft)}
                    hint={`${formatNumber(
                      box.copies
                    )} copies in box`}
                    accent="text-white"
                  />

                  <StatCard
                    label="Gems Spent"
                    value={formatNumber(gemsSpent)}
                    hint="50 gems per pack"
                    accent="text-cyan-300"
                  />

                  <StatCard
                    label="UR / SR pulled"
                    value={`${formatNumber(
                      rarityStats.UR
                    )} / ${formatNumber(
                      rarityStats.SR
                    )}`}
                    hint="This box session"
                    accent="text-amber-300"
                  />
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => openPacks(1)}
                    disabled={packsLeft <= 0}
                    className="group flex items-center justify-between gap-3 rounded-xl bg-sky-600 px-3.5 py-3 text-left text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <PackageOpen className="h-5 w-5 shrink-0" />

                      <span className="min-w-0">
                        <span className="block text-xs font-black uppercase tracking-[0.12em]">
                          Open 1 Pack
                        </span>

                        <span className="mt-0.5 block text-[9px] font-semibold text-sky-100/80">
                          3 cards
                        </span>
                      </span>
                    </span>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-black/15 px-1.5 py-1 text-[10px] font-black tabular-nums">
                      <Image
                        src="/icons/gem.png"
                        alt=""
                        width={12}
                        height={12}
                        unoptimized
                        className="h-3 w-3 object-contain"
                      />
                      50
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openPacks(10)}
                    disabled={packsLeft <= 0}
                    className="group flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 px-3.5 py-3 text-left font-black text-slate-950 transition-colors hover:from-amber-400 hover:to-yellow-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Sparkles className="h-5 w-5 shrink-0" />

                      <span className="min-w-0">
                        <span className="block text-xs font-black uppercase tracking-[0.12em]">
                          Open 10 Packs
                        </span>

                        <span className="mt-0.5 block text-[9px] font-bold text-slate-900/70">
                          30 cards
                        </span>
                      </span>
                    </span>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-black/10 px-1.5 py-1 text-[10px] font-black tabular-nums">
                      <Image
                        src="/icons/gem.png"
                        alt=""
                        width={12}
                        height={12}
                        unoptimized
                        className="h-3 w-3 object-contain"
                      />
                      500
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={resetBox}
                  disabled={packsOpened === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700/70 bg-[#070D1F]/90 px-3 py-2 text-[10px] font-black uppercase tracking-[0.12em] text-slate-300 transition-colors hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Box
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setShowPool((visible) => !visible)
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700/70 bg-[#070D1F]/90 px-3 py-2 text-[10px] font-black uppercase tracking-[0.12em] text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <Layers className="h-3.5 w-3.5" />
                  {showPool
                    ? "Hide Box Pool"
                    : "Show Box Pool"}
                </button>
              </div>
            </div>
          </div>

          {batchPulls.length > 3 && (
            <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3 sm:p-4">
              <p className="mb-2 text-[8px] font-black uppercase tracking-[0.18em] text-slate-500">
                All pulls from this opening (
                {batchPulls.length} cards)
              </p>

              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-8">
                {batchPulls.map((card, index) => (
                  <OpenedCard
                    key={`${card.id}-batch-${index}`}
                    card={card}
                    compact
                  />
                ))}
              </div>
            </div>
          )}

          {showPool && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-white">
                  Box Pool
                </h3>

                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Remaining / total copies
                </p>
              </div>

              {groupedCards.map((group) => {
                const remaining = group.cards.reduce(
                  (sum, card) =>
                    sum + (pool[card.id] ?? 0),
                  0
                );

                const total = group.cards.reduce(
                  (sum, card) =>
                    sum + card.copies,
                  0
                );

                return (
                  <section
                    key={group.rarity}
                    className="rounded-2xl border border-slate-700/60 bg-[#0B132B] p-3 sm:p-4"
                  >
                    <div className="mb-2.5 flex items-center gap-2 border-b border-slate-700/40 pb-2">
                      <span
                        aria-hidden
                        className={`
                          h-1.5 w-8 rounded-full
                          ${RARITY_STYLES[group.rarity].strip}
                          ${RARITY_STYLES[group.rarity].glow}
                        `}
                      />

                      <RarityBadge
                        rarity={group.rarity}
                        size="md"
                      />

                      <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">
                        {group.cards.length} cards
                      </span>

                      <span className="ml-auto text-[9px] font-black tabular-nums text-slate-400">
                        {remaining}/{total}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
                      {group.cards.map((card) => (
                        <PoolTile
                          key={card.id}
                          card={card}
                          remaining={
                            pool[card.id] ?? 0
                          }
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
