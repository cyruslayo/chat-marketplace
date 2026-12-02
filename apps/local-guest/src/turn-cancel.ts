/**
 * Issue 21 (ADR 0106; guideline §6 turn behaviour, §12 unknown outcome): a user cancel and the turn timeout both end the
 * browser wait. `AbortSignal.any` is newly available, so a manual controller is the fallback.
 */
export function combinedAbortSignal(
  user: AbortSignal,
  timeoutMs: number,
  any: ((signals: AbortSignal[]) => AbortSignal) | undefined = typeof AbortSignal.any === "function" ? (signals) => AbortSignal.any(signals) : undefined,
): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (any !== undefined) return any([user, timeout]);
  const controller = new AbortController();
  const abort = (): void => controller.abort();
  if (user.aborted) abort();
  else user.addEventListener("abort", abort, { once: true });
  timeout.addEventListener("abort", abort, { once: true });
  return controller.signal;
}

/** Builds `fetch` init for both bodyless GETs and JSON POSTs so every guest request enforces its timeout signal. */
export function guestRequestInit(
  body: unknown,
  timeoutMs: number,
  userSignal?: AbortSignal,
  extraHeaders?: Readonly<Record<string, string>>,
): RequestInit {
  const signal = userSignal === undefined ? AbortSignal.timeout(timeoutMs) : combinedAbortSignal(userSignal, timeoutMs);
  if (body === undefined) return extraHeaders ? { signal, headers: extraHeaders } : { signal };
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(extraHeaders ?? {}) },
    body: JSON.stringify(body),
    signal,
  };
}

export interface ComposerSubmitControl {
  disabled: boolean;
  textContent: string | null;
  querySelector(selector: string): unknown;
  setAttribute(name: string, value: string): void;
}

/** Updates composer submit loading state without clobbering its SVG icon markup. */
export function syncComposerSubmitLoading(button: ComposerSubmitControl, loading: boolean): void {
  const label = loading ? "Working…" : "Send";
  button.disabled = loading;
  button.setAttribute("aria-busy", String(loading));
  button.setAttribute("aria-label", label);
  if (!button.querySelector("svg")) {
    button.textContent = label;
  }
}
