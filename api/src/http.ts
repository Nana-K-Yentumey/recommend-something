export class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

// Below this, an attempt can't realistically finish, so don't start one.
const MIN_ATTEMPT_MS = 200;
const DEFAULT_TIMEOUT_MS = 3000;
const DEFAULT_RETRIES = 1;

/**
 * True for an attempt aborted by its timeout, and for a request that never
 * started because the deadline had passed. Both carry the name
 * "TimeoutError", so the handler can report them apart from upstream errors.
 */
export function isTimeout(err: unknown): boolean {
  return err instanceof Error && err.name === "TimeoutError";
}

// Each attempt gets up to timeoutMs, cut short by the request's deadline
// (epoch ms). One retry on a network error, a timeout or a 5xx, if time is
// left. 4xx (including 429) is never retried, and neither is a body that
// isn't valid JSON, since asking again would return the same body.
export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  opts: { timeoutMs?: number; retries?: number; deadline?: number } = {}
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, retries = DEFAULT_RETRIES, deadline } = opts;
  let lastError: unknown = new DOMException("No time left for the request", "TimeoutError");
  for (let attempt = 0; attempt <= retries; attempt++) {
    const budget =
      deadline === undefined ? timeoutMs : Math.min(timeoutMs, deadline - Date.now());
    if (budget < MIN_ATTEMPT_MS) break;
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(budget) });
    } catch (error) {
      lastError = error;
      continue;
    }
    if (response.ok) return (await response.json()) as T;
    if (response.status < 500) throw new HttpError(response.status);
    lastError = new HttpError(response.status);
  }
  throw lastError;
}
