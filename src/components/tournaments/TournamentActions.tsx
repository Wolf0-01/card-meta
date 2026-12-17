"use client";

import Link from "next/link";

import {
  useRouter,
} from "next/navigation";

import { useState } from "react";

import {
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  BTN_DLM_DANGER,
  BTN_DLM_SECONDARY,
} from "@/lib/buttonStyles";

interface TournamentActionsProps {
  tournamentId: string;

  slug: string;
}

interface DeleteTournamentResponse {
  error?: string;

  issues?: {
    message: string;
  }[];
}

export default function TournamentActions({
  tournamentId,
  slug,
}: TournamentActionsProps) {
  const router = useRouter();

  const [deleting, setDeleting] =
    useState(false);

  const [error, setError] = useState<
    string | null
  >(null);

  async function handleDelete() {
    if (deleting) {
      return;
    }

    const confirmed = window.confirm(
      "Delete this tournament? This action cannot be undone."
    );

    if (!confirmed) {
      return;
    }

    setDeleting(true);

    setError(null);

    try {
      const response = await fetch(
        `/api/tournaments/${tournamentId}`,
        {
          method: "DELETE",
        }
      );

      const data = (await response
        .json()
        .catch(() => null)) as
        | DeleteTournamentResponse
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
              "Could not delete the tournament.",
            issueText,
          ]
            .filter(Boolean)
            .join(" ")
        );
      }

      router.refresh();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete the tournament."
      );

      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <Link
          href={`/tournaments/${slug}/edit`}
          className={`inline-flex h-7 items-center gap-1 px-2 text-[8px] font-black uppercase tracking-[0.12em] ${BTN_DLM_SECONDARY}`}
        >
          <Pencil className="h-3 w-3" />
          Edit
        </Link>

        <button
          type="button"
          onClick={() => {
            void handleDelete();
          }}
          disabled={deleting}
          className={`inline-flex h-7 items-center gap-1 px-2 text-[8px] font-black uppercase tracking-[0.12em] ${BTN_DLM_DANGER} disabled:cursor-wait disabled:opacity-60`}
        >
          {deleting ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Trash2 className="h-3 w-3" />
          )}

          {deleting ? "Deleting" : "Delete"}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="
            max-w-[240px]
            text-right
            text-[9px]
            leading-relaxed
            text-red-300
          "
        >
          {error}
        </p>
      )}
    </div>
  );
}
