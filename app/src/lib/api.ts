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
  origin: string | null;
  trailer: Trailer | null;
}

export interface Trailer {
  site: "youtube";
  videoId: string;
  thumbnailUrl: string;
}

/** Google's terms limit how its results are credited and stored. */
export function isGoogleBook(item: Pick<MediaItem, "id">): boolean {
  return item.id.startsWith("gbooks:");
}

// The API uses the same fallback when the region is missing or invalid.
export const DEFAULT_REGION = "US";

type ApiErrorKind = "offline" | "rate_limited" | "server";

// A tagged plain Error. Checked by property, not instanceof, which can fail
// for Error subclasses after Metro transpiles them.
function apiError(kind: ApiErrorKind): Error & { kind: ApiErrorKind } {
  return Object.assign(new Error(kind), { kind });
}

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
// Above the Lambda's 10 s timeout (api/template.yaml), so the API's own 503
// or 504 normally arrives before this fires.
const TIMEOUT_MS = 12000;

// The card reads these fields directly, so a body without them would crash
// the render instead of showing the retry message. Also checks titles read
// back from the phone.
export function isMediaItem(body: unknown): body is MediaItem {
  const item = body as Partial<MediaItem> | null;
  return (
    typeof item?.id === "string" &&
    typeof item.title === "string" &&
    typeof item.type === "string" &&
    typeof item.synopsis === "string" &&
    Array.isArray(item.genres) &&
    Array.isArray(item.links)
  );
}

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
  let response: Response;
  try {
    response = await fetch(`${API_URL}/recommend`, {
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

  if (response.status === 429) throw apiError("rate_limited");
  if (!response.ok) throw apiError("server");
  const body: unknown = await response.json().catch(() => null);
  if (!isMediaItem(body)) {
    if (__DEV__) console.error("API returned an unexpected body", body);
    throw apiError("server");
  }
  return body;
}

export function errorMessage(error: unknown): string {
  const kind = (error as { kind?: ApiErrorKind } | null)?.kind;
  if (kind === "offline") {
    return "You seem to be offline. Check your connection and tap to retry.";
  }
  if (kind === "rate_limited") {
    return "Too many taps. Try again in a minute.";
  }
  return "Couldn't find one right now. Tap to retry.";
}
