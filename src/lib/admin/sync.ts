import {
  createSyncLogSink,
  syncBanlist,
  syncCharactersFromDlm,
  syncDlmCatalog,
  syncSets,
  syncSkills,
  type SyncCharactersResult,
  type SyncLog,
} from "@/lib/sync";

export type AdminSyncTask =
  | "sets"
  | "cards"
  | "banlist"
  | "skills"
  | "characters";

interface SyncStep {
  label: string;

  run: (log: SyncLog) => Promise<unknown>;
}

export interface AdminSyncResult {
  task: AdminSyncTask;

  ok: boolean;

  durationMs: number;

  summary: string;

  output: string;

  /**
   * Estadísticas de la sincronización de personajes. Se
   * incluyen solo cuando `task === "characters"` para que el
   * panel pueda mostrar insertados/actualizados sin parsear
   * el log.
   */
  created?: number;

  updated?: number;

  total?: number;

  databaseTotal?: number;
}

const MAX_OUTPUT_LENGTH = 60_000;

/*
 * Las tareas llaman directamente a la lógica compartida de
 * `src/lib/sync`. Antes se lanzaban con `tsx` y `child_process`,
 * lo que fallaba en Vercel porque el binario no forma parte del
 * bundle serverless.
 *
 * `syncSetMeta` respeta los banners marcados con #manual.
 * `syncDlmCatalog` sincroniza Speed y Rush juntos sin perder
 * las cartas compartidas, y `syncSpeedAltArts` restaura los
 * artes alternativos de Speed.
 */
const TASKS: Record<AdminSyncTask, SyncStep[]> = {
  sets: [
    {
      label: "Sets and banners (Speed + Rush)",

      run: (log) =>
        syncSets({
          apply: true,
          log,
        }),
    },
  ],

  cards: [
    {
      label: "Latest cards (Speed + Rush, quick)",

      run: (log) =>
        syncDlmCatalog({
          mode: "quick",
          log,
        }),
    },
  ],

  banlist: [
    {
      label: "Duel Links banlist",

      run: (log) =>
        syncBanlist({
          log,
        }),
    },
  ],

  skills: [
    {
      label: "Skills and effects",

      run: (log) =>
        syncSkills({
          log,
        }),
    },
  ],

  characters: [
    {
      label:
        "Characters, unlock missions and rewards",

      run: (log) =>
        syncCharactersFromDlm({
          log,
        }),
    },
  ],
};

export function isAdminSyncTask(
  value: unknown
): value is AdminSyncTask {
  return (
    value === "sets" ||
    value === "cards" ||
    value === "banlist" ||
    value === "skills" ||
    value === "characters"
  );
}

function isSyncCharactersResult(
  value: unknown
): value is SyncCharactersResult {
  return (
    value !== null &&
    typeof value === "object" &&
    "created" in value &&
    "updated" in value &&
    "total" in value &&
    "databaseTotal" in value
  );
}

function summarize(output: string) {
  const lines = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const interesting = lines.filter((line) =>
    /(✅|⚠|❌|resumen|nuevas:|actualizadas:|insertadas:|insertados:|actualizados:|sin cambios:|banners manuales|setmeta sincronizado|cartas rush|obtención|importación terminada|banlist|forbidden|limited|coincidencias|pendientes|skills|habilidades|efectos|personajes|recompensas|error)/i.test(
      line
    )
  );

  return (
    interesting.length > 0
      ? interesting
      : lines
  )
    .slice(-30)
    .join("\n");
}

function describeError(error: unknown) {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }

  return String(error);
}

export async function runAdminSync(
  task: AdminSyncTask
): Promise<AdminSyncResult> {
  const startedAt = Date.now();

  const sink = createSyncLogSink();

  let ok = true;

  let lastResult: unknown;

  for (const step of TASKS[task]) {
    sink.log(`\n=== ${step.label} ===`);

    try {
      lastResult = await step.run(sink.log);
    } catch (error) {
      ok = false;

      console.error(
        `ADMIN SYNC STEP ERROR (${step.label}):`,
        error
      );

      sink.log(
        `❌ Error en ${step.label}: ${describeError(
          error
        )}`
      );

      break;
    }
  }

  const output = sink
    .getOutput()
    .slice(-MAX_OUTPUT_LENGTH);

  const characterStats =
    task === "characters" &&
    isSyncCharactersResult(lastResult)
      ? lastResult
      : null;

  return {
    task,

    ok,

    durationMs: Date.now() - startedAt,

    summary: summarize(output),

    output,

    ...(characterStats
      ? {
          created: characterStats.created,

          updated: characterStats.updated,

          total: characterStats.total,

          databaseTotal:
            characterStats.databaseTotal,
        }
      : {}),
  };
}
