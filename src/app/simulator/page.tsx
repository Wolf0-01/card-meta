import type { Metadata } from "next";

import SimulatorTabs from "@/components/simulator/SimulatorTabs";

export const metadata: Metadata = {
  title: "Simulator | Card Meta",

  description:
    "Open Duel Links boxes with a finite card pool or test opening-hand probabilities for any public deck.",
};

export default function SimulatorPage() {
  return (
    <div className="min-h-screen bg-[#070D1F] px-3 py-5 text-slate-100 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-4xl">
        <SimulatorTabs />
      </div>
    </div>
  );
}
