"use client";

import { useState } from "react";

import {
  Hand,
  PackageOpen,
  Sparkles,
} from "lucide-react";

import PackOpeningSimulator from "./PackOpeningSimulator";

import TestHandSimulator from "./TestHandSimulator";

type SimulatorMode = "packs" | "hand";

const TABS: Array<{
  id: SimulatorMode;
  label: string;
  description: string;
}> = [
  {
    id: "packs",
    label: "Pack Opening",
    description: "Open finite boxes",
  },

  {
    id: "hand",
    label: "Test Hand",
    description: "Starters, bricks and odds",
  },
];

export default function SimulatorTabs() {
  const [mode, setMode] =
    useState<SimulatorMode>("packs");

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0B132B] p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.95)] sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_-20%,rgba(37,99,235,0.24),transparent_55%),radial-gradient(circle_at_88%_120%,rgba(251,191,36,0.1),transparent_45%)]"
        />

        <div className="relative">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.18em] text-blue-200">
            <Sparkles className="h-3 w-3" />
            Card Meta Lab
          </p>

          <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">
            Duel Links Simulator
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Open real boxes card by card or test
            the consistency of any public deck with
            exact opening-hand probabilities.
          </p>

          <div
            role="tablist"
            aria-label="Simulator modes"
            className="mt-5 grid gap-2 sm:grid-cols-2"
          >
            {TABS.map((tab) => {
              const active = mode === tab.id;

              const Icon =
                tab.id === "packs"
                  ? PackageOpen
                  : Hand;

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={`
                    flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all
                    ${
                      active
                        ? "border-blue-400/70 bg-gradient-to-r from-blue-600/30 via-blue-500/15 to-transparent text-white shadow-[0_0_30px_-12px_rgba(37,99,235,0.9)]"
                        : "border-slate-700/60 bg-[#070D1F]/70 text-slate-400 hover:border-slate-500 hover:text-white"
                    }
                  `}
                >
                  <span
                    className={`
                      flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border
                      ${
                        active
                          ? "border-blue-400/50 bg-blue-500/20 text-blue-200"
                          : "border-slate-700 bg-[#0B132B] text-slate-500"
                      }
                    `}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  <span className="min-w-0">
                    <span className="block text-[11px] font-black uppercase tracking-[0.12em]">
                      {tab.label}
                    </span>

                    <span className="block truncate text-[9px] font-semibold text-slate-500">
                      {tab.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div
        role="tabpanel"
        aria-label="Pack Opening Simulator"
        hidden={mode !== "packs"}
      >
        <PackOpeningSimulator />
      </div>

      <div
        role="tabpanel"
        aria-label="Test Hand Simulator"
        hidden={mode !== "hand"}
      >
        <TestHandSimulator />
      </div>
    </div>
  );
}
