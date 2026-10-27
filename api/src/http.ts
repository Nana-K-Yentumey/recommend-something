export class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

// 3s timeout per attempt, one retry on 5xx or timeout. 4xx (including 429) is never retried.
export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  opts: { timeoutMs?: number; retries?: number } = {}
): Promise<T> {
  const { timeoutMs = 3000, retries = 1 } = opts;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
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
