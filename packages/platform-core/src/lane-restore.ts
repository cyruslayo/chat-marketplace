import type { SqlDatabase, SqlValue } from "./sql-database.js";
import { redactLaneText } from "./redaction.js";

/**
 * Issue 03h (ADR 0107 decision 11, ADR 0106 cold restore, ADR 0075, ADR 0079): the single reader of `guest_thread_lane_events`.
 * A cold restore reads one lane here: the active lane, or a lane the guest switches to. The writer (`saveThreadRecord`) and the
 * daily export do not read through this module. No other production module selects from the table (test/assistant-lane-read-path).
 *
 * A lane is refused alone, and then restores empty, when its rows are not one run of sequence numbers from 1 with each pair once,
 * or when a row's role or text is outside the closed shape. The diagnostic is a closed code and names no id or text. A refusal never
 * falls back to any other stored text.
 */

export const LANE_RESTORE_ROLES = ["user", "assistant", "receipt"] as const;
export type LaneRestoreRole = (typeof LANE_RESTORE_ROLES)[number];

/** The closed reasons a lane read is refused. */
export type LaneRestoreRefusal = "LANE_SEQUENCE_GAP" | "LANE_SEQUENCE_DUPLICATE" | "LANE_ROW_INVALID";

export interface LaneRestoreEntry {
  readonly role: LaneRestoreRole;
  readonly text: string;
}

export interface LaneRestoreResult {
  /** The lane's newest rows, oldest first, at most `cap` of them. Empty when the lane is refused. */
  readonly entries: readonly LaneRestoreEntry[];
  /** Every row the lane holds, before the cap. Zero when the lane is empty or refused. */
  readonly total: number;
  /** True when the lane holds more rows than `cap`; `entries` are then its newest `cap` rows. */
  readonly truncated: boolean;
  readonly refusal?: LaneRestoreRefusal;
}

export interface LaneRestoreInput {
  readonly threadId: string;
  readonly tenantId: string;
  readonly taskId: string;
  /** The injected lane cap (owner decision O3). */
  readonly cap: number;
}

const EMPTY: LaneRestoreResult = Object.freeze({ entries: Object.freeze([]), total: 0, truncated: false });

function refused(refusal: LaneRestoreRefusal): LaneRestoreResult {
  return Object.freeze({ entries: Object.freeze([]), total: 0, truncated: false, refusal });
}

function numberOf(value: SqlValue | undefined): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : null;
}

/**
 * Reads one lane for a thread, scoped by thread, tenant and task id. A task id that belongs to another thread matches no row.
 * Two statements: one summary (count, distinct sequences, the first and last sequence) to check the lane's whole run, then the
 * newest `cap` rows. The summary touches no text column, so a check never reads a lane's text.
 */
export function readLaneTimeline(database: SqlDatabase, input: LaneRestoreInput): LaneRestoreResult {
  if (!Number.isSafeInteger(input.cap) || input.cap < 1) throw new Error("the lane cap must be a positive integer");
  const scope = { $threadId: input.threadId, $tenantId: input.tenantId, $taskId: input.taskId };
  const summary = database
    .prepare(`SELECT COUNT(*) AS n, COUNT(DISTINCT seq) AS d, MIN(seq) AS lo, MAX(seq) AS hi
      FROM guest_thread_lane_events WHERE thread_id = $threadId AND tenant_id = $tenantId AND task_id = $taskId`)
    .get(scope);
  const count = numberOf(summary?.n) ?? 0;
  if (count === 0) return EMPTY;
  const distinct = numberOf(summary?.d);
  const first = numberOf(summary?.lo);
  const last = numberOf(summary?.hi);
  // Duplicates first: a repeated (task, seq) pair is refused alone. The run must then start at 1 with no hole up to its last row.
  if (distinct !== count) return refused("LANE_SEQUENCE_DUPLICATE");
  if (first !== 1 || last !== count) return refused("LANE_SEQUENCE_GAP");

  const newest = database
    .prepare(`SELECT seq, role, text_redacted FROM guest_thread_lane_events
      WHERE thread_id = $threadId AND tenant_id = $tenantId AND task_id = $taskId ORDER BY seq DESC LIMIT $limit`)
    .all({ ...scope, $limit: input.cap });
  const entries: LaneRestoreEntry[] = [];
  for (const row of newest.reverse()) {
    const role = row.role;
    const text = row.text_redacted;
    // Closed shape: a role outside the timeline roles or a non-text value refuses the whole lane.
    if (typeof role !== "string" || !(LANE_RESTORE_ROLES as readonly string[]).includes(role) || typeof text !== "string" || numberOf(row.seq) === null) {
      return refused("LANE_ROW_INVALID");
    }
    entries.push({ role: role as LaneRestoreRole, text });
  }
  return Object.freeze({ entries: Object.freeze(entries), total: count, truncated: count > input.cap });
}

export const PROACTIVE_EVENT_ID_PATTERN = /^proactive:[a-z0-9._:-]{1,120}$/;

export interface ProactiveLaneEventInput {
  readonly threadId: string;
  readonly tenantId: string;
  readonly taskId: string;
  readonly domain: string;
  readonly eventId: string;
  readonly text: string;
  readonly createdAt: string;
}

export interface ProactiveLaneEventResult {
  readonly appended: boolean;
  readonly duplicate: boolean;
}

function isNonEmptyBoundedString(value: unknown, maxLen: number): value is string {
  return typeof value === "string" && value.trim() !== "" && value.length <= maxLen;
}

export function isValidProactiveLaneEventInput(value: unknown): value is ProactiveLaneEventInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    isNonEmptyBoundedString(candidate.threadId, 120) &&
    isNonEmptyBoundedString(candidate.tenantId, 120) &&
    isNonEmptyBoundedString(candidate.taskId, 120) &&
    isNonEmptyBoundedString(candidate.domain, 120) &&
    typeof candidate.eventId === "string" &&
    PROACTIVE_EVENT_ID_PATTERN.test(candidate.eventId) &&
    typeof candidate.text === "string" &&
    candidate.text.trim() !== "" &&
    typeof candidate.createdAt === "string" &&
    candidate.createdAt.trim() !== ""
  );
}

/**
 * Idempotently appends one proactive assistant message to a thread's task lane in a single transaction
 * (ADR 0075, ADR 0107 decision 11). Lives alongside `readLaneTimeline` as the sole reader of `guest_thread_lane_events`.
 */
export function appendProactiveLaneEventRecord(
  database: SqlDatabase,
  input: ProactiveLaneEventInput,
): ProactiveLaneEventResult {
  if (!isValidProactiveLaneEventInput(input)) {
    throw new Error("Invalid proactive lane event input");
  }
  return database.transaction(() => {
    const existing = database
      .prepare("SELECT 1 AS present FROM guest_thread_lane_events WHERE event_id = $eventId")
      .get({ $eventId: input.eventId });
    if (existing !== undefined) {
      return { appended: false, duplicate: true };
    }

    const threadRow = database
      .prepare("SELECT thread_json FROM guest_threads WHERE thread_id = $threadId AND tenant_id = $tenantId")
      .get({ $threadId: input.threadId, $tenantId: input.tenantId });
    if (!threadRow || typeof threadRow.thread_json !== "string") {
      return { appended: false, duplicate: false };
    }

    const maxRow = database
      .prepare(
        `SELECT COALESCE(MAX(seq), 0) AS max_seq
         FROM guest_thread_lane_events
         WHERE thread_id = $threadId AND tenant_id = $tenantId AND task_id = $taskId`,
      )
      .get({ $threadId: input.threadId, $tenantId: input.tenantId, $taskId: input.taskId });
    const nextSeq = (numberOf(maxRow?.max_seq) ?? 0) + 1;

    database
      .prepare(
        `INSERT INTO guest_thread_lane_events (event_id, thread_id, tenant_id, task_id, domain, seq, role, text_redacted, created_at)
         VALUES ($eventId, $threadId, $tenantId, $taskId, $domain, $seq, 'assistant', $textRedacted, $createdAt)`,
      )
      .run({
        $eventId: input.eventId,
        $threadId: input.threadId,
        $tenantId: input.tenantId,
        $taskId: input.taskId,
        $domain: input.domain,
        $seq: nextSeq,
        $textRedacted: redactLaneText(input.text),
        $createdAt: input.createdAt,
      });

    try {
      const parsed: unknown = JSON.parse(threadRow.thread_json);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        const existingMap =
          record.laneEventSeq !== null &&
          typeof record.laneEventSeq === "object" &&
          !Array.isArray(record.laneEventSeq)
            ? (record.laneEventSeq as Record<string, unknown>)
            : {};
        const currentSeq = numberOf(existingMap[input.taskId] as SqlValue | undefined) ?? 0;
        const updatedMap = { ...existingMap, [input.taskId]: Math.max(currentSeq, nextSeq) };
        record.laneEventSeq = updatedMap;
        database
          .prepare("UPDATE guest_threads SET thread_json = $threadJson WHERE thread_id = $threadId AND tenant_id = $tenantId")
          .run({
            $threadJson: JSON.stringify(record),
            $threadId: input.threadId,
            $tenantId: input.tenantId,
          });
      }
    } catch {
      // Leave malformed thread_json untouched; the lane row itself is still authoritative and gapless.
    }

    return { appended: true, duplicate: false };
  });
}
