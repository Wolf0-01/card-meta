import type { Metadata } from "next";

import { redirect } from "next/navigation";

import { ShieldCheck } from "lucide-react";

import AdminCommunityActivity from "@/components/admin/AdminCommunityActivity";

import AdminSyncPanel from "@/components/admin/AdminSyncPanel";

import {
  getCommunityActivity,
} from "@/lib/admin/activity";

import { getCurrentUser } from "@/lib/auth/currentUser";

import {
  canManageGuides,
  isAdmin,
} from "@/lib/auth/roles";

import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Admin | Card Meta",

  description:
    "Card Meta staff console for catalog maintenance and community moderation.",
};

export default async function AdminPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  if (!canManageGuides(user)) {
    redirect("/");
  }

  const staffCanSync = isAdmin(user);

  const [characterCount, activity] =
    await Promise.all([
      staffCanSync
        ? prisma.character.count()
        : Promise.resolve(0),

      getCommunityActivity(user),
    ]);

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
          space-y-5
        "
      >
        <header className="space-y-2">
          <p
            className="
              text-[9px]
              font-black
              uppercase
              tracking-[0.3em]
              text-amber-300
            "
          >
            Staff Console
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
            Console
          </h1>

          <p
            className="
              max-w-2xl
              text-[11px]
              leading-relaxed
              text-slate-400
            "
          >
            Run catalog maintenance tasks and keep the
            community clean. Banners marked with{" "}
            <code className="text-amber-200">#manual</code>{" "}
            are kept untouched, and the banlist and
            Skills are synced from Duel Links Meta.
          </p>

          <span
            className="
              inline-flex
              items-center
              gap-1.5
              rounded-md
              border
              border-amber-400/30
              bg-amber-400/10
              px-2
              py-1
              text-[9px]
              font-black
              uppercase
              tracking-[0.12em]
              text-amber-200
            "
          >
            <ShieldCheck className="h-3 w-3" />

            {user.displayName?.trim() ||
              user.username}{" "}
            · {user.role}
          </span>
        </header>

        {staffCanSync ? (
          <AdminSyncPanel
            initialCharacterCount={characterCount}
          />
        ) : (
          <p
            className="
              rounded-xl
              border
              border-slate-700/60
              bg-[#0B132B]
              px-3
              py-2.5
              text-[10px]
              leading-relaxed
              text-slate-400
            "
          >
            Catalog sync is reserved to administrators.
            You can still moderate decks, comments and
            registrations below.
          </p>
        )}

        <AdminCommunityActivity
          initialData={activity}
          viewer={{
            id: user.id,
            username: user.username,
            role: user.role,
          }}
        />
      </div>
    </main>
  );
}
