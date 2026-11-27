// Mirrors api/src/sources/types.ts. Keep the two in sync.
export type MediaType = "movie" | "series" | "anime" | "manga" | "book";
export type RequestType = MediaType | "any";

export interface MediaLink {
  label: string;
  url: string;
  kind: "stream" | "rent" | "buy" | "info";
}

export interface MediaItem {
  id: string;
  type: MediaType;
  title: string;
  year: number | null;
  synopsis: string;
  posterUrl: string | null;
  genres: string[];
  rating: number | null;
  popularity: number;
  length: string | null;
  links: MediaLink[];
}

type ApiErrorKind = "offline" | "rate_limited" | "server";

// A tagged plain Error. Checked by property, not instanceof, which can fail
// for Error subclasses after Metro transpiles them.
function apiError(kind: ApiErrorKind): Error & { kind: ApiErrorKind } {
  return Object.assign(new Error(kind), { kind });
}

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const TIMEOUT_MS = 12000;

export async function recommend(
  type: RequestType,
  region: string
): Promise<MediaItem> {
  if (!API_URL) {
    // Without this, the failed fetch would be reported as "offline".
    if (__DEV__) console.error("EXPO_PUBLIC_API_URL is not set");
    throw apiError("server");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}/recommend`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type, region }),
      signal: controller.signal,
    });
  } catch {
    // Our own timeout means the server was slow; anything else means no network.
    throw apiError(controller.signal.aborted ? "server" : "offline");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw apiError("rate_limited");
  if (!res.ok) throw apiError("server");
  return (await res.json()) as MediaItem;
}

export function errorMessage(err: unknown): string {
  const kind = (err as { kind?: ApiErrorKind } | null)?.kind;
  if (kind === "offline") {
    return "You seem to be offline. Check your connection and tap to retry.";
  }
  if (kind === "rate_limited") {
    return "Too many taps. Try again in a minute.";
  }
  return "Couldn't find one right now. Tap to retry.";
}