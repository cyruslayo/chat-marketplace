/**
 * Issue 06 (ADR 0070): one mutating run per assistant thread.
 *
 * A typed turn awaits the model, so another request on the same thread can run in the middle of it. The owner decision is
 * refusal, not queueing: a second mutating event on a thread whose run is still in progress is refused with the closed
 * code `THREAD_BUSY`, and the client retries. Read-only calls never consult this lock.
 *
 * Where the lock lives. Production builds one runtime and one environment per browser session (guest-server.ts,
 * `runtimeForSession`), and every one of those environments receives the same store handle (`environment.database`). The lock
 * is therefore keyed on that shared store handle, not on the environment or the runtime, so a second session's runtime over the
 * same store is refused too. The Durable Object caches its handler for its whole life (shortlet-pilot-do.ts, `??=`), so one
 * store handle serves every request to that tenant object. The flag is set and cleared inside that one object, and an evicted
 * object's in-flight requests end with it, so no flag outlives the run that set it.
 *
 * The lock is taken synchronously: `beginThreadRun` checks and sets the flag in one step, before the first await of a run. It is
 * released in `finally`, so it clears after an answer, a refusal, a thrown error, a deadline stop and a stuck call bounded by the
 * runtime's outer timeout.
 */

/** The closed refusal code for a second mutating event on a thread with a run in progress. */
export const THREAD_BUSY_CODE = "THREAD_BUSY";

/** The fixed platform copy for the refusal. The client retries; no model text is involved. */
export const THREAD_BUSY_MESSAGE = "The assistant is still answering this conversation. Try again in a moment.";

/** The closed refusal code for a turn cancelled by the guest. */
export const TURN_CANCELLED_CODE = "TURN_CANCELLED";

/** Fixed platform copy for a cancelled turn. */
export const TURN_CANCELLED_MESSAGE = "This request was cancelled.";

export const MAX_TURN_ID_LENGTH = 128;

const TURN_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export function isValidTurnId(value: unknown): value is string {
  return typeof value === "string" && TURN_ID_PATTERN.test(value);
}

export const SUPERSEDE_WAIT_TIMEOUT_MS = 2_000;

interface ActiveThreadRun {
  readonly turnId?: string;
  readonly principalId?: string;
  readonly mutating: boolean;
  readonly controller: AbortController;
  readonly done: Promise<void>;
  readonly resolveDone: () => void;
}

export interface BeginThreadRunOptions {
  readonly turnId?: string;
  readonly principalId?: string;
  readonly mutating?: boolean;
  readonly controller?: AbortController;
}

/** The active runs per store handle, keyed by thread id. A `WeakMap` so a discarded store releases its registry. */
const ACTIVE_RUNS = new WeakMap<object, Map<string, ActiveThreadRun>>();

/** True while a mutating run on `threadId` is in progress against this store. */
export function threadRunActive(store: object, threadId: string): boolean {
  return ACTIVE_RUNS.get(store)?.has(threadId) === true;
}

/**
 * Starts a run on the thread against this store. Returns the release function, or undefined when a run is already in
 * progress (the caller refuses with `THREAD_BUSY`). The release is idempotent, so a `finally` may call it after any exit path.
 */
export function beginThreadRun(store: object, threadId: string, options: BeginThreadRunOptions = {}): (() => void) | undefined {
  let active = ACTIVE_RUNS.get(store);
  if (!active) {
    active = new Map<string, ActiveThreadRun>();
    ACTIVE_RUNS.set(store, active);
  }
  if (active.has(threadId)) return undefined;
  let resolveDone!: () => void;
  const done = new Promise<void>((resolve) => { resolveDone = resolve; });
  const entry: ActiveThreadRun = {
    ...(options.turnId === undefined ? {} : { turnId: options.turnId }),
    ...(options.principalId === undefined ? {} : { principalId: options.principalId }),
    mutating: options.mutating ?? true,
    controller: options.controller ?? new AbortController(),
    done,
    resolveDone,
  };
  active.set(threadId, entry);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (active.get(threadId) === entry) active.delete(threadId);
    entry.resolveDone();
  };
}

/**
 * Aborts an active mutating run on `threadId` when `turnId` (if given) and `principalId` (if given) match.
 * Returns `{ cancelled: true }` only when an active, non-aborted run was aborted by this call.
 */
export function cancelThreadRun(
  store: object,
  threadId: string,
  turnId?: string,
  principalId?: string,
): { readonly cancelled: boolean } {
  const entry = ACTIVE_RUNS.get(store)?.get(threadId);
  if (!entry) return { cancelled: false };
  if (principalId !== undefined && entry.principalId !== undefined && entry.principalId !== principalId) {
    return { cancelled: false };
  }
  if (turnId !== undefined && (!isValidTurnId(turnId) || entry.turnId !== turnId)) {
    return { cancelled: false };
  }
  if (entry.controller.signal.aborted) return { cancelled: false };
  entry.controller.abort(new Error(TURN_CANCELLED_CODE));
  return { cancelled: true };
}

/**
 * If an active read-only (`mutating === false`) run exists for `threadId` owned by `principalId`, aborts it and
 * awaits its lock release (up to `timeoutMs`). Mutating runs are never superseded (fail closed).
 */
export async function supersedeReadOnlyRun(
  store: object,
  threadId: string,
  principalId?: string,
  timeoutMs: number = SUPERSEDE_WAIT_TIMEOUT_MS,
): Promise<{ readonly superseded: boolean; readonly reason?: "idle" | "mutating" | "principal_mismatch" | "timeout" }> {
  const entry = ACTIVE_RUNS.get(store)?.get(threadId);
  if (!entry) return { superseded: false, reason: "idle" };
  if (principalId !== undefined && entry.principalId !== undefined && entry.principalId !== principalId) {
    return { superseded: false, reason: "principal_mismatch" };
  }
  if (entry.mutating) return { superseded: false, reason: "mutating" };
  if (!entry.controller.signal.aborted) {
    entry.controller.abort(new Error(TURN_CANCELLED_CODE));
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const outcome = await Promise.race([
      entry.done.then(() => "released" as const),
      new Promise<"timeout">((resolve) => {
        timer = setTimeout(() => resolve("timeout"), timeoutMs);
      }),
    ]);
    return outcome === "released" ? { superseded: true } : { superseded: false, reason: "timeout" };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
