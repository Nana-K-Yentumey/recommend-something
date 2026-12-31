// Mirrors api/src/sources/types.ts. Keep the two in sync.
export type MediaType = "movie" | "series" | "anime" | "manga" | "comic" | "book";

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

export interface RecommendRequest {
  /** Allowed types; the API picks one at random, liked ones more often. */
  types: MediaType[];
  /** How much each type is liked, 0.2 to 4; 1 when absent. */
  typeWeights: Partial<Record<MediaType, number>>;
  region: string;
  /** Only titles with at least one of these. Empty means any. */
  genres: string[];
  /** How much each genre is liked, 0.25 to 2; 1 when absent. */
  weights: Record<string, number>;
  /** Ids never to return. */
  exclude: string[];
  /** Ids of the only streaming services to use, for movies and series. Empty means any. */
  services: number[];
}

export interface StreamingService {
  id: number;
  name: string;
  logoUrl: string;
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

export function isStreamingService(value: unknown): value is StreamingService {
  const service = value as Partial<StreamingService> | null;
  return (
    typeof service?.id === "number" &&
    typeof service.name === "string" &&
    typeof service.logoUrl === "string"
  );
}

async function readJson(response: Response): Promise<unknown> {
  if (response.status === 429) throw apiError("rate_limited");
  if (!response.ok) throw apiError("server");
  try {
    return await response.json();
  } catch (error) {
    // A body that isn't JSON is the server's fault; otherwise the connection
    // dropped while the body was arriving.
    throw apiError(error instanceof SyntaxError ? "server" : "offline");
  }
}

async function send(path: string, init: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw apiError("offline");
  }
  return readJson(response);
}

async function requestJson(path: string, init: RequestInit = {}): Promise<unknown> {
  if (!API_URL) {
    // Without this, the failed fetch would be reported as "offline".
    if (__DEV__) console.error("EXPO_PUBLIC_API_URL is not set");
    throw apiError("server");
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Raced rather than left to the abort alone, so a body that stalls after
  // the headers arrived can't keep someone waiting either.
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(apiError("server"));
      controller.abort();
    }, TIMEOUT_MS);
  });
  try {
    return await Promise.race([send(path, { ...init, signal: controller.signal }), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function unexpectedBody(body: unknown): Error {
  if (__DEV__) console.error("API returned an unexpected body", body);
  return apiError("server");
}

export async function recommend(request: RecommendRequest): Promise<MediaItem> {
  const body = await requestJson("/recommend", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!isMediaItem(body)) throw unexpectedBody(body);
  return body;
}

/** The best-known streaming services in a region, most prominent first. */
export async function fetchServices(region: string): Promise<StreamingService[]> {
  const body = await requestJson(`/services?region=${encodeURIComponent(region)}`);
  const services = (body as { services?: unknown } | null)?.services;
  if (!Array.isArray(services)) throw unexpectedBody(body);
  return services.filter(isStreamingService);
}

/** What to tell the user. `isFiltered`: their own choices may leave nothing to find. */
export function errorMessage(error: unknown, isFiltered = false): string {
  const kind = (error as { kind?: ApiErrorKind } | null)?.kind;
  if (kind === "offline") {
    return "You seem to be offline. Check your connection and tap to retry.";
  }
  if (kind === "rate_limited") {
    return "Busy right now. Try again in a minute.";
  }
  return isFiltered
    ? "Couldn't find one that fits your taste. Tap to retry, or choose fewer limits."
    : "Couldn't find one right now. Tap to retry.";
}
