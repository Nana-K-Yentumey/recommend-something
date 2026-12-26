export class HttpError extends Error {
  constructor(
    public status: number,
    /** From the Retry-After header, or null if there wasn't a usable one. */
    public retryAfterMs: number | null = null
  ) {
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

// The header can also hold a date, but none of our sources send one.
function retryAfterMs(response: Response): number | null {
  const seconds = Number(response.headers.get("retry-after"));
  return seconds > 0 ? seconds * 1000 : null;
}

// Each attempt gets up to timeoutMs, cut short by the request's deadline
// (epoch ms). One retry on a network error, a timeout or a 5xx, if time is
// left; a connection that fails partway through the body counts too. 4xx
// (including 429) is never retried, and neither is a body that isn't valid
// JSON, since asking again would return the same body.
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
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(budget) });
      if (response.ok) return (await response.json()) as T;
      lastError = new HttpError(response.status, retryAfterMs(response));
    } catch (error) {
      lastError = error;
    }
    const isFinal =
      lastError instanceof SyntaxError ||
      (lastError instanceof HttpError && lastError.status < 500);
    if (isFinal) break;
  }
  throw lastError;
}
