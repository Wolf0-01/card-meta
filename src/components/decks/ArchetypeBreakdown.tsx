"use client";

import type { ReactNode } from "react";

import {
  BarChart3,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import SkillLink from "@/components/skills/SkillLink";

import type {
  ArchetypeBreakdown as ArchetypeBreakdownData,
  ArchetypeBreakdownCard,
  ArchetypeBreakdownSkill,
} from "@/lib/decks";

import type { SkillMetaSummary } from "@/types/skill";

import ArchetypeBreakdownCardTile from "./ArchetypeBreakdownCardTile";

const NO_SKILL_LABEL = "No Skill";

interface ArchetypeBreakdownProps {
  breakdown: ArchetypeBreakdownData;

  skillMetas?: Record<string, SkillMetaSummary | null>;
}

const PANEL_CLASSES =
  "rounded-xl border border-slate-700/60 bg-[#0B132B] p-3 ring-1 ring-inset ring-white/5";

function SectionHeading({
  title,
  hint,
}: {
  title: string;

  hint?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px] bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.6)]"
        />

        <h2 className="truncate text-[10px] font-black uppercase tracking-[0.2em] text-slate-200">
          {title}
        </h2>
      </div>

      {hint && (
        <span className="shrink-0 text-[8px] font-bold uppercase tracking-[0.12em] text-slate-500">
          {hint}
        </span>
      )}
    </div>
  );
}

function SkillName({
  name,
  meta,
  className,
}: {
  name: string;

  meta: SkillMetaSummary | null;

  className?: string;
}) {
  if (name === NO_SKILL_LABEL) {
    return (
      <span className={className}>{name}</span>
    );
  }

  return (
    <SkillLink
      name={name}
      meta={meta}
      className={className}
    />
  );
}

function SummaryMetric({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;

  label: string;

  value: ReactNode;

  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-700/60 bg-slate-900/40 px-2.5 py-2">
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="shrink-0 text-slate-500 [&>svg]:h-3 [&>svg]:w-3"
        >
          {icon}
        </span>

        <p className="truncate text-[8px] font-black uppercase tracking-[0.16em] text-slate-500">
          {label}
        </p>
      </div>

      <div className="mt-1 min-w-0 text-sm font-black text-white">
        {value}
      </div>

      {hint && (
        <p className="mt-0.5 truncate text-[8px] font-bold uppercase tracking-[0.1em] text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}

function SkillBreakdownRow({
  skill,
  meta,
}: {
  skill: ArchetypeBreakdownSkill;

  meta: SkillMetaSummary | null;
}) {
  const percentage = Math.min(
    Math.max(skill.percentage, 0),
    100
  );

  return (
    <li className="rounded-lg border border-slate-800/80 bg-slate-900/40 px-2.5 py-2">
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden
            className="h-1.5 w-1.5 shrink-0 rotate-45 rounded-[1px] bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.55)]"
          />

          <SkillName
            name={skill.name}
            meta={meta}
            className="truncate text-[10px] font-bold text-slate-200 hover:text-sky-300"
          />
        </span>

        <span className="shrink-0 text-right">
          <span className="block text-[11px] font-black tabular-nums leading-none text-amber-300">
            {skill.percentage}%
          </span>

          <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-[0.1em] text-slate-500">
            {skill.count}{" "}
            {skill.count === 1 ? "deck" : "decks"}
          </span>
        </span>
      </div>

      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800"
        role="presentation"
        title={`${skill.name}: ${skill.percentage}% (${skill.count} decks)`}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </li>
  );
}

function CardGrid({
  cards,
}: {
  cards: ArchetypeBreakdownCard[];
}) {
  return (
    <div className="grid grid-cols-3 gap-2 pt-2 sm:grid-cols-4 lg:grid-cols-6">
      {cards.map((entry) => (
        <ArchetypeBreakdownCardTile
          key={`${entry.zone}-${entry.card.id}`}
          entry={entry}
        />
      ))}
    </div>
  );
}

function EmptyPanelMessage({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <p className="mt-3 text-xs text-slate-500">
      {children}
    </p>
  );
}

export default function ArchetypeBreakdown({
  breakdown,
  skillMetas,
}: ArchetypeBreakdownProps) {
  const {
    totalDecks,
    averageMainDeckSize,
    coreEngineStability,
    mostPlayedSkill,
    skills,
    coreCards,
    mainTechCards,
    extraTechCards,
  } = breakdown;

  const mostPlayedSkillMeta = mostPlayedSkill
    ? skillMetas?.[mostPlayedSkill.name] ?? null
    : null;

  return (
    <section
      aria-label={breakdown.archetype + " deck breakdown"}
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <SummaryMetric
          icon={<Layers />}
          label="Total Analyzed Decks"
          value={totalDecks}
          hint="Public + tournament lists"
        />

        <SummaryMetric
          icon={<Sparkles />}
          label="Most Played Skill"
          value={
            mostPlayedSkill ? (
              <span className="flex min-w-0 items-baseline gap-1">
                <SkillName
                  name={mostPlayedSkill.name}
                  meta={mostPlayedSkillMeta}
                  className="truncate text-[11px] font-black text-white hover:text-sky-300"
                />

                <span className="shrink-0 text-[10px] font-black tabular-nums text-amber-300">
                  {mostPlayedSkill.percentage}%
                </span>
              </span>
            ) : (
              <span className="text-slate-500">—</span>
            )
          }
          hint={
            mostPlayedSkill
              ? `${mostPlayedSkill.count} ${
                  mostPlayedSkill.count === 1
                    ? "deck"
                    : "decks"
                }`
              : "No Skill data"
          }
        />

        <SummaryMetric
          icon={<BarChart3 />}
          label="Average Main Deck"
          value={
            <span className="tabular-nums">
              {averageMainDeckSize}{" "}
              <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-500">
                cards
              </span>
            </span>
          }
          hint="Per analyzed list"
        />

        <SummaryMetric
          icon={<ShieldCheck />}
          label="Core Engine Stability"
          value={`${coreEngineStability}%`}
          hint={`${coreCards.length} core ${
            coreCards.length === 1 ? "card" : "cards"
          }`}
        />
      </div>

      <div className={PANEL_CLASSES}>
        <SectionHeading
          title="Most Used Skills"
          hint={`${skills.length} tracked`}
        />

        {skills.length > 0 ? (
          <ul className="mt-2 grid grid-cols-1 gap-1.5 lg:grid-cols-2">
            {skills.map((skill) => (
              <SkillBreakdownRow
                key={skill.name}
                skill={skill}
                meta={
                  skillMetas?.[skill.name] ?? null
                }
              />
            ))}
          </ul>
        ) : (
          <EmptyPanelMessage>
            No Skills recorded for this archetype yet.
          </EmptyPanelMessage>
        )}
      </div>

      <div className={PANEL_CLASSES}>
        <SectionHeading
          title="Core Cards"
          hint="Included in 50%+ of decks"
        />

        {coreCards.length > 0 ? (
          <CardGrid cards={coreCards} />
        ) : (
          <EmptyPanelMessage>
            Not enough data to identify Core Cards
            for this archetype yet.
          </EmptyPanelMessage>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={PANEL_CLASSES}>
          <SectionHeading
            title="Popular Techs · Main Deck"
            hint="Flex cards under 50%"
          />

          {mainTechCards.length > 0 ? (
            <CardGrid cards={mainTechCards} />
          ) : (
            <EmptyPanelMessage>
              No Main Deck tech cards recorded yet.
            </EmptyPanelMessage>
          )}
        </div>

        <div className={PANEL_CLASSES}>
          <SectionHeading
            title="Popular Techs · Extra Deck"
            hint="Flex cards under 50%"
          />

          {extraTechCards.length > 0 ? (
            <CardGrid cards={extraTechCards} />
          ) : (
            <EmptyPanelMessage>
              No Extra Deck tech cards recorded yet.
            </EmptyPanelMessage>
          )}
        </div>
      </div>
    </section>
  );
}
