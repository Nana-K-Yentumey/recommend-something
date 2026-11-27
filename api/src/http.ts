export class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

// Below this, an attempt can't realistically finish, so don't start one.
const MIN_ATTEMPT_MS = 200;

// Each attempt gets up to timeoutMs (3s), cut short by the request's deadline
// (epoch ms). One retry on 5xx or timeout, if time is left. 4xx (including
// 429) is never retried.
export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  opts: { timeoutMs?: number; retries?: number; deadline?: number } = {}
): Promise<T> {
  const { timeoutMs = 3000, retries = 1, deadline } = opts;
  let lastErr: unknown = new Error("No time left for the request");
  for (let attempt = 0; attempt <= retries; attempt++) {
    const budget =
      deadline === undefined ? timeoutMs : Math.min(timeoutMs, deadline - Date.now());
    if (budget < MIN_ATTEMPT_MS) break;
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(budget) });
      if (res.ok) return (await res.json()) as T;
      if (res.status < 500) throw new HttpError(res.status);
      lastErr = new HttpError(res.status);
    } catch (err) {
      if (err instanceof HttpError && err.status < 500) throw err;
      lastErr = err;
    }
  }
  throw lastErr;
}
