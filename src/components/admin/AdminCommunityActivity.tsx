"use client";

import { useState } from "react";

import Link from "next/link";

import { useRouter } from "next/navigation";

import {
  Activity,
  BadgeCheck,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Mail,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";

import type {
  CommunityActivityComment,
  CommunityActivityData,
  CommunityActivityDeck,
  CommunityActivityRole,
  CommunityActivityUser,
} from "@/lib/admin/activity";

import {
  getAchievementShortLabel,
  normalizeAchievement,
  normalizePlacement,
} from "@/lib/decks/achievements";

import { formatDate, formatNumber } from "@/lib/format";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type ActivityTab = "decks" | "users" | "comments";

type AssignableRole = "USER" | "EDITOR";

interface AdminCommunityActivityProps {
  initialData: CommunityActivityData;

  viewer: {
    id: string;
    username: string;
    role: CommunityActivityRole;
  };
}

interface ErrorResponse {
  error?: string;
}

const ROLE_BADGES: Record<
  CommunityActivityRole,
  string
> = {
  ADMIN:
    "border-sky-400/40 bg-sky-500/15 text-sky-200",

  EDITOR:
    "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",

  USER:
    "border-slate-600/70 bg-slate-800/60 text-slate-300",
};

function isRecent(isoDate: string) {
  const time = new Date(isoDate).getTime();

  return (
    Number.isFinite(time) &&
    Date.now() - time <= WEEK_MS
  );
}

function errorMessage(
  error: unknown,
  fallback: string
) {
  return error instanceof Error
    ? error.message
    : fallback;
}

async function readError(
  response: Response,
  fallback: string
) {
  const data = (await response
    .json()
    .catch(() => null)) as ErrorResponse | null;

  return data?.error ?? fallback;
}

export default function AdminCommunityActivity({
  initialData,
  viewer,
}: AdminCommunityActivityProps) {
  const router = useRouter();

  const [metrics, setMetrics] = useState(
    initialData.metrics
  );

  const [decks, setDecks] = useState(
    initialData.recentDecks
  );

  const [users, setUsers] = useState(
    initialData.recentUsers
  );

  const [comments, setComments] = useState(
    initialData.recentComments
  );

  const [activeTab, setActiveTab] =
    useState<ActivityTab>("decks");

  const [busyKey, setBusyKey] =
    useState<string | null>(null);

  const [error, setError] = useState<
    string | null
  >(null);

  const [confirmCommentId, setConfirmCommentId] =
    useState<string | null>(null);

  const isAdmin = viewer.role === "ADMIN";

  function adjustDeckMetrics(
    before: CommunityActivityDeck,
    after: CommunityActivityDeck
  ) {
    setMetrics((current) => {
      const wasPublic = before.isPublic;

      const isPublic = after.isPublic;

      const wasPending =
        wasPublic && !before.verified;

      const isPending =
        isPublic && !after.verified;

      const recent = isRecent(before.createdAt);

      return {
        ...current,

        publicDecks: {
          ...current.publicDecks,

          total: Math.max(
            0,
            current.publicDecks.total +
              Number(isPublic) -
              Number(wasPublic)
          ),

          new7d: Math.max(
            0,
            current.publicDecks.new7d +
              (recent
                ? Number(isPublic) -
                  Number(wasPublic)
                : 0)
          ),

          pendingVerification: Math.max(
            0,
            current.publicDecks
              .pendingVerification +
              Number(isPending) -
              Number(wasPending)
          ),
        },
      };
    });
  }

  async function updateDeck(
    deck: CommunityActivityDeck,
    patch: Partial<
      Pick<
        CommunityActivityDeck,
        "verified" | "isPublic"
      >
    >
  ) {
    if (busyKey) {
      return;
    }

    const actionKey = `deck:${deck.id}`;

    const optimistic: CommunityActivityDeck = {
      ...deck,
      ...patch,
    };

    setBusyKey(actionKey);

    setError(null);

    setDecks((current) =>
      current.map((item) =>
        item.id === deck.id ? optimistic : item
      )
    );

    adjustDeckMetrics(deck, optimistic);

    try {
      const response = await fetch(
        `/api/admin/activity/decks/${deck.id}`,
        {
          method: "PATCH",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(patch),
        }
      );

      if (!response.ok) {
        throw new Error(
          await readError(
            response,
            "Could not update the deck."
          )
        );
      }

      router.refresh();
    } catch (updateError) {
      setDecks((current) =>
        current.map((item) =>
          item.id === deck.id ? deck : item
        )
      );

      adjustDeckMetrics(optimistic, deck);

      setError(
        errorMessage(
          updateError,
          "Could not update the deck."
        )
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function updateUserRole(
    user: CommunityActivityUser,
    role: AssignableRole
  ) {
    if (busyKey || user.role === role) {
      return;
    }

    const actionKey = `user:${user.id}`;

    setBusyKey(actionKey);

    setError(null);

    setUsers((current) =>
      current.map((item) =>
        item.id === user.id
          ? { ...item, role }
          : item
      )
    );

    try {
      const response = await fetch(
        `/api/admin/activity/users/${user.id}`,
        {
          method: "PATCH",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({ role }),
        }
      );

      if (!response.ok) {
        throw new Error(
          await readError(
            response,
            "Could not update the role."
          )
        );
      }

      router.refresh();
    } catch (updateError) {
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id
            ? { ...item, role: user.role }
            : item
        )
      );

      setError(
        errorMessage(
          updateError,
          "Could not update the role."
        )
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function deleteComment(
    comment: CommunityActivityComment
  ) {
    if (busyKey) {
      return;
    }

    const actionKey = `comment:${comment.id}`;

    setBusyKey(actionKey);

    setError(null);

    setComments((current) =>
      current.filter(
        (item) => item.id !== comment.id
      )
    );

    const recent = isRecent(comment.createdAt);

    setMetrics((current) => ({
      ...current,

      comments: {
        ...current.comments,

        total: Math.max(
          0,
          current.comments.total - 1
        ),

        new7d: Math.max(
          0,
          current.comments.new7d -
            (recent ? 1 : 0)
        ),
      },
    }));

    try {
      const response = await fetch(
        `/api/admin/activity/comments/${comment.id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error(
          await readError(
            response,
            "Could not delete the comment."
          )
        );
      }

      setConfirmCommentId(null);

      router.refresh();
    } catch (deleteError) {
      setComments((current) => {
        if (
          current.some(
            (item) => item.id === comment.id
          )
        ) {
          return current;
        }

        return [comment, ...current].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        );
      });

      setMetrics((current) => ({
        ...current,

        comments: {
          ...current.comments,

          total: current.comments.total + 1,

          new7d:
            current.comments.new7d +
            (recent ? 1 : 0),
        },
      }));

      setError(
        errorMessage(
          deleteError,
          "Could not delete the comment."
        )
      );
    } finally {
      setBusyKey(null);
    }
  }

  const tabs: Array<{
    id: ActivityTab;
    label: string;
    count: number;
    icon: typeof Layers;
  }> = [
    {
      id: "decks",
      label: "Recent Decks",
      count: decks.length,
      icon: Layers,
    },
    {
      id: "users",
      label: "Registrations",
      count: users.length,
      icon: Users,
    },
    {
      id: "comments",
      label: "Comments",
      count: comments.length,
      icon: MessageSquare,
    },
  ];

  const kpis = [
    {
      label: "Users",
      value: metrics.users.total,
      detail: `+${formatNumber(
        metrics.users.new7d
      )} in 7d`,
      icon: Users,
      tone: "border-sky-500/30 bg-sky-500/10 text-sky-300",
    },
    {
      label: "Public decks",
      value: metrics.publicDecks.total,
      detail: `+${formatNumber(
        metrics.publicDecks.new7d
      )} in 7d`,
      icon: Layers,
      tone: "border-violet-500/30 bg-violet-500/10 text-violet-300",
    },
    {
      label: "Pending verify",
      value:
        metrics.publicDecks.pendingVerification,
      detail: "public decks",
      icon: ShieldAlert,
      tone: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    },
    {
      label: "Comments",
      value: metrics.comments.total,
      detail: `+${formatNumber(
        metrics.comments.new7d
      )} in 7d`,
      icon: MessageSquare,
      tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    },
  ];

  return (
    <section
      aria-label="Community activity and moderation"
      className="space-y-3"
    >
      <div
        className="
          flex
          flex-wrap
          items-center
          justify-between
          gap-2
          border-b
          border-slate-800
          pb-2
        "
      >
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-amber-300" />

          <h2
            className="
              text-[11px]
              font-black
              uppercase
              tracking-[0.22em]
              text-amber-200
            "
          >
            Community Activity
          </h2>
        </div>

        <span
          className="
            inline-flex
            items-center
            gap-1
            rounded-md
            border
            border-slate-700/70
            bg-[#0B132B]
            px-2
            py-1
            text-[8px]
            font-black
            uppercase
            tracking-[0.12em]
            text-slate-400
          "
        >
          <ShieldCheck className="h-2.5 w-2.5" />
          {viewer.role} moderation
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;

          return (
            <div
              key={kpi.label}
              className="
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
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={[
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                    kpi.tone,
                  ].join(" ")}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>

                <p
                  className="
                    min-w-0
                    truncate
                    text-[9px]
                    font-black
                    uppercase
                    tracking-[0.14em]
                    text-slate-400
                  "
                >
                  {kpi.label}
                </p>
              </div>

              <p
                className="
                  mt-2
                  text-xl
                  font-black
                  tabular-nums
                  leading-none
                  text-white
                "
              >
                {formatNumber(kpi.value)}
              </p>

              <p
                className="
                  mt-1
                  text-[9px]
                  font-bold
                  uppercase
                  tracking-[0.1em]
                  text-slate-500
                "
              >
                {kpi.detail}
              </p>
            </div>
          );
        })}
      </div>

      <div
        className="
          flex
          flex-wrap
          gap-1
          rounded-xl
          border
          border-slate-700/60
          bg-[#0B132B]
          p-1
        "
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;

          const active = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={[
                "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-[9px] font-black uppercase tracking-[0.12em] transition-colors sm:flex-none",
                active
                  ? "bg-amber-400/15 text-amber-200"
                  : "text-slate-500 hover:bg-slate-800/50 hover:text-slate-300",
              ].join(" ")}
            >
              <Icon className="h-3 w-3" />
              <span className="truncate">{tab.label}</span>
              <span
                className={[
                  "rounded px-1 py-0.5 text-[8px] tabular-nums",
                  active
                    ? "bg-amber-400/15 text-amber-200"
                    : "bg-slate-800 text-slate-400",
                ].join(" ")}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="
            rounded-lg
            border
            border-red-500/40
            bg-red-500/10
            px-3
            py-2
            text-[11px]
            leading-relaxed
            text-red-200
          "
        >
          {error}
        </div>
      )}

      {activeTab === "decks" && (
        <ul className="space-y-1.5">
          {decks.length === 0 ? (
            <li
              className="
                rounded-lg
                border
                border-dashed
                border-slate-800
                px-3
                py-6
                text-center
                text-[10px]
                text-slate-500
              "
            >
              No decks have been created yet.
            </li>
          ) : (
            decks.map((deck) => {
              const deckBusy = busyKey === `deck:${deck.id}`;

              const achievement = normalizeAchievement(
                deck.achievement
              );

              const placement = normalizePlacement(
                deck.placement
              );

              const deckHref = `/decks/${deck.slug}/${deck.identifier}`;

              return (
                <li
                  key={deck.id}
                  className="
                    rounded-lg
                    border
                    border-slate-800
                    bg-[#0B132B]/60
                    px-3
                    py-2.5
                  "
                >
                  <div
                    className="
                      flex
                      flex-col
                      gap-2
                      sm:flex-row
                      sm:items-start
                      sm:justify-between
                    "
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={[
                            "rounded-md border px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide",
                            deck.format === "rush"
                              ? "border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-200"
                              : "border-sky-400/30 bg-sky-400/10 text-sky-200",
                          ].join(" ")}
                        >
                          {deck.format}
                        </span>

                        <span
                          className={[
                            "rounded-md border px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide",
                            deck.isPublic
                              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                              : "border-slate-600 bg-slate-800/70 text-slate-400",
                          ].join(" ")}
                        >
                          {deck.isPublic
                            ? "Public"
                            : "Private"}
                        </span>

                        {deck.verified && (
                          <span
                            className="
                              inline-flex
                              items-center
                              gap-1
                              rounded-md
                              border
                              border-amber-400/35
                              bg-amber-400/10
                              px-1.5
                              py-0.5
                              text-[8px]
                              font-black
                              uppercase
                              tracking-wide
                              text-amber-200
                            "
                          >
                            <BadgeCheck className="h-2.5 w-2.5" />
                            Verified
                          </span>
                        )}

                        {achievement !== "NONE" && (
                          <span
                            className="
                              rounded-md
                              border
                              border-violet-400/30
                              bg-violet-400/10
                              px-1.5
                              py-0.5
                              text-[8px]
                              font-black
                              uppercase
                              tracking-wide
                              text-violet-200
                            "
                          >
                            {getAchievementShortLabel(
                              achievement
                            )}
                            {placement
                              ? ` · ${placement}`
                              : ""}
                          </span>
                        )}

                        {deck.tier && (
                          <span
                            className="
                              rounded-md
                              border
                              border-slate-600/70
                              bg-slate-800/60
                              px-1.5
                              py-0.5
                              text-[8px]
                              font-black
                              uppercase
                              tracking-wide
                              text-slate-300
                            "
                          >
                            {deck.tier}
                          </span>
                        )}

                        <a
                          href={deckHref}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="
                            inline-flex
                            min-w-0
                            items-center
                            gap-1
                            truncate
                            text-[11px]
                            font-bold
                            text-blue-300
                            transition-colors
                            hover:text-blue-200
                            hover:underline
                          "
                        >
                          <span className="truncate">
                            {deck.name}
                          </span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                        </a>
                      </div>

                      <p className="truncate text-[10px] text-slate-400">
                        {deck.archetypeName ? (
                          <span className="font-semibold text-slate-300">
                            {deck.archetypeName}
                          </span>
                        ) : (
                          "No archetype"
                        )}
                        {" · "}
                        {deck.authorUsername ? (
                          <Link
                            href={`/user/${deck.authorUsername}`}
                            className="font-semibold text-slate-300 transition-colors hover:text-blue-200"
                          >
                            @{deck.authorUsername}
                          </Link>
                        ) : (
                          "Unknown author"
                        )}
                        {" · "}
                        {formatDate(deck.createdAt)}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void updateDeck(deck, {
                            verified: !deck.verified,
                          });
                        }}
                        disabled={deckBusy}
                        className={[
                          "inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[9px] font-black uppercase tracking-wide transition-colors disabled:cursor-wait disabled:opacity-60",
                          deck.verified
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                            : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20",
                        ].join(" ")}
                      >
                        {deckBusy ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : deck.verified ? (
                          <X className="h-3 w-3" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        {deck.verified
                          ? "Unverify"
                          : "Verify"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          void updateDeck(deck, {
                            isPublic: !deck.isPublic,
                          });
                        }}
                        disabled={deckBusy}
                        className={[
                          "inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[9px] font-black uppercase tracking-wide transition-colors disabled:cursor-wait disabled:opacity-60",
                          deck.isPublic
                            ? "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                            : "border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20",
                        ].join(" ")}
                      >
                        {deck.isPublic ? (
                          <EyeOff className="h-3 w-3" />
                        ) : (
                          <Eye className="h-3 w-3" />
                        )}
                        {deck.isPublic
                          ? "Hide"
                          : "Publish"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}

      {activeTab === "users" && (
        <ul className="space-y-1.5">
          {users.length === 0 ? (
            <li
              className="
                rounded-lg
                border
                border-dashed
                border-slate-800
                px-3
                py-6
                text-center
                text-[10px]
                text-slate-500
              "
            >
              No registered users yet.
            </li>
          ) : (
            users.map((user) => {
              const userBusy =
                busyKey === `user:${user.id}`;

              const canChangeRole =
                isAdmin &&
                user.role !== "ADMIN" &&
                user.id !== viewer.id;

              return (
                <li
                  key={user.id}
                  className="
                    rounded-lg
                    border
                    border-slate-800
                    bg-[#0B132B]/60
                    px-3
                    py-2.5
                  "
                >
                  <div
                    className="
                      flex
                      flex-col
                      gap-2
                      sm:flex-row
                      sm:items-center
                      sm:justify-between
                    "
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/user/${user.username}`}
                          className="
                            inline-flex
                            items-center
                            gap-1
                            truncate
                            text-[11px]
                            font-bold
                            text-blue-300
                            transition-colors
                            hover:text-blue-200
                            hover:underline
                          "
                        >
                          <UserRound className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">
                            @{user.username}
                          </span>
                        </Link>

                        <span
                          className={[
                            "rounded-md border px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide",
                            ROLE_BADGES[user.role],
                          ].join(" ")}
                        >
                          {user.role}
                        </span>

                        <span
                          className={[
                            "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide",
                            user.hasDiscord
                              ? "border-indigo-400/30 bg-indigo-400/10 text-indigo-200"
                              : "border-slate-600/70 bg-slate-800/60 text-slate-400",
                          ].join(" ")}
                        >
                          {user.hasDiscord ? (
                            <ShieldCheck className="h-2.5 w-2.5" />
                          ) : (
                            <Mail className="h-2.5 w-2.5" />
                          )}
                          {user.hasDiscord
                            ? "Discord"
                            : "Email"}
                        </span>
                      </div>

                      <p className="truncate text-[10px] text-slate-400">
                        {user.email}
                        {" · "}
                        {formatDate(user.createdAt)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                      <span
                        className="
                          inline-flex
                          items-center
                          gap-1
                          rounded-md
                          border
                          border-slate-700/70
                          bg-[#070D1F]
                          px-1.5
                          py-0.5
                          text-[8px]
                          font-black
                          uppercase
                          tracking-wide
                          text-slate-400
                        "
                      >
                        <Layers className="h-2.5 w-2.5" />
                        {formatNumber(user.deckCount)}{" "}
                        decks
                      </span>

                      {canChangeRole ? (
                        <select
                          aria-label={`Role for ${user.username}`}
                          value={
                            user.role === "EDITOR"
                              ? "EDITOR"
                              : "USER"
                          }
                          onChange={(event) => {
                            void updateUserRole(
                              user,
                              event.target
                                .value as AssignableRole
                            );
                          }}
                          disabled={userBusy}
                          className="
                            h-7
                            rounded-lg
                            border
                            border-slate-700
                            bg-[#070D1F]
                            px-2
                            text-[9px]
                            font-black
                            uppercase
                            tracking-wide
                            text-slate-200
                            outline-none
                            transition-colors
                            focus:border-amber-400/60
                            disabled:cursor-wait
                            disabled:opacity-60
                          "
                        >
                          <option value="USER">
                            User
                          </option>
                          <option value="EDITOR">
                            Editor
                          </option>
                        </select>
                      ) : (
                        <span className="text-[8px] font-black uppercase tracking-wide text-slate-600">
                          {user.id === viewer.id
                            ? "You"
                            : user.role === "ADMIN"
                              ? "Protected"
                              : "Read only"}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}

      {activeTab === "comments" && (
        <ul className="space-y-1.5">
          {comments.length === 0 ? (
            <li
              className="
                rounded-lg
                border
                border-dashed
                border-slate-800
                px-3
                py-6
                text-center
                text-[10px]
                text-slate-500
              "
            >
              No comments have been posted yet.
            </li>
          ) : (
            comments.map((comment) => {
              const commentBusy =
                busyKey === `comment:${comment.id}`;

              const confirming =
                confirmCommentId === comment.id;

              return (
                <li
                  key={comment.id}
                  className="
                    rounded-lg
                    border
                    border-slate-800
                    bg-[#0B132B]/60
                    px-3
                    py-2.5
                  "
                >
                  <div
                    className="
                      flex
                      flex-col
                      gap-2
                      sm:flex-row
                      sm:items-start
                      sm:justify-between
                    "
                  >
                    <div className="min-w-0 space-y-1">
                      <p
                        className="
                          line-clamp-2
                          whitespace-pre-line
                          text-[11px]
                          leading-relaxed
                          text-slate-200
                        "
                      >
                        {comment.content}
                      </p>

                      <p className="truncate text-[10px] text-slate-500">
                        by{" "}
                        <Link
                          href={`/user/${comment.authorUsername}`}
                          className="font-semibold text-slate-300 transition-colors hover:text-blue-200"
                        >
                          @{comment.authorUsername}
                        </Link>
                        {" · "}
                        {formatDate(comment.createdAt)}

                        {comment.target && (
                          <>
                            {" · "}
                            <a
                              href={comment.target.href}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="
                                inline-flex
                                items-center
                                gap-1
                                font-semibold
                                text-blue-300
                                transition-colors
                                hover:text-blue-200
                                hover:underline
                              "
                            >
                              {comment.target.label}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              void deleteComment(comment);
                            }}
                            disabled={commentBusy}
                            className="
                              inline-flex
                              items-center
                              gap-1
                              rounded-lg
                              border
                              border-rose-500/50
                              bg-rose-500/15
                              px-2
                              py-1.5
                              text-[9px]
                              font-black
                              uppercase
                              tracking-wide
                              text-rose-200
                              transition-colors
                              hover:bg-rose-500/25
                              disabled:cursor-wait
                              disabled:opacity-60
                            "
                          >
                            {commentBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            Confirm
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setConfirmCommentId(null);
                            }}
                            disabled={commentBusy}
                            className="
                              inline-flex
                              items-center
                              gap-1
                              rounded-lg
                              border
                              border-slate-700
                              bg-slate-800/60
                              px-2
                              py-1.5
                              text-[9px]
                              font-black
                              uppercase
                              tracking-wide
                              text-slate-300
                              transition-colors
                              hover:border-slate-500
                              disabled:cursor-wait
                              disabled:opacity-60
                            "
                          >
                            <X className="h-3 w-3" />
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmCommentId(comment.id);
                          }}
                          className="
                            inline-flex
                            items-center
                            gap-1
                            rounded-lg
                            border
                            border-rose-500/40
                            bg-rose-500/10
                            px-2
                            py-1.5
                            text-[9px]
                            font-black
                            uppercase
                            tracking-wide
                            text-rose-200
                            transition-colors
                            hover:bg-rose-500/20
                          "
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}
    </section>
  );
}
