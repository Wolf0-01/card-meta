export type SyncLog = (message: string) => void;

/**
 * Devuelve el logger indicado o `console.log` para que los
 * scripts de CLI sigan mostrando el progreso en la terminal.
 */
export function resolveSyncLog(
  log?: SyncLog
): SyncLog {
  return log ?? ((message) => console.log(message));
}

/**
 * Acumula las líneas de progreso para devolverlas en la
 * respuesta de `/api/admin/sync`, que es lo que muestra el
 * panel de administración.
 */
export function createSyncLogSink() {
  let output = "";

  const log: SyncLog = (message) => {
    output += `${message}\n`;
  };

  return {
    log,

    getOutput: () => output,
  };
}
