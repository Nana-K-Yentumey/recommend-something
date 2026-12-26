import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { CANONICAL_GENRES } from "./genres";
import type { MediaType } from "./sources/types";

export const MEDIA_TYPES: MediaType[] = ["movie", "series", "anime", "manga", "comic", "book"];

const DEFAULT_REGION = "US";
const REGION_PATTERN = /^[A-Za-z]{2}$/;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_GENRES = 24;
const MAX_EXCLUDED = 500;
const MAX_ID_LENGTH = 80;
const MAX_SERVICES = 30;
const MIN_WEIGHT = 0.25;
const MAX_WEIGHT = 2;

export interface RecommendRequest {
  /** At least one, no duplicates. */
  types: MediaType[];
  region: string;
  genres: string[];
  weights: Record<string, number>;
  exclude: Set<string>;
  services: number[];
}

export interface RequestError {
  status: 400 | 413;
  error: string;
}

const isMediaType = (value: unknown): value is MediaType =>
  MEDIA_TYPES.includes(value as MediaType);

const isCanonicalGenre = (value: unknown): value is string =>
  typeof value === "string" && CANONICAL_GENRES.includes(value);

const isProviderId = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0;

const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export function parseRegion(region: unknown): string {
  return typeof region === "string" && REGION_PATTERN.test(region)
    ? region.toUpperCase()
    : DEFAULT_REGION;
}

/** The allowed types, or null if any is unknown. `type` is what older apps send. */
function parseTypes(types: unknown, type: unknown): MediaType[] | null {
  if (types !== undefined && !Array.isArray(types)) return null;
  if (types && types.length > 0) return types.every(isMediaType) ? [...new Set(types)] : null;
  if (type === undefined || type === "any") return MEDIA_TYPES;
  return isMediaType(type) ? [type] : null;
}

function parseWeights(weights: unknown): Record<string, number> {
  if (typeof weights !== "object" || weights === null) return {};
  return Object.fromEntries(
    Object.entries(weights)
      .filter(([genre, weight]) => isCanonicalGenre(genre) && Number.isFinite(weight))
      .map(([genre, weight]) => [genre, Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, weight))])
  );
}

/**
 * Validates a /recommend request. Types are the contract, so an unknown one is
 * a 400. Everything else only narrows the pick, so bad values are dropped.
 */
export function parseRequest(
  event: Pick<APIGatewayProxyEventV2, "body" | "isBase64Encoded">
): RecommendRequest | RequestError {
  const raw = Buffer.from(event.body ?? "", event.isBase64Encoded ? "base64" : "utf8");
  if (raw.length > MAX_BODY_BYTES) return { status: 413, error: "Body is too large" };
  let body: unknown = {};
  if (raw.length > 0) {
    try {
      body = JSON.parse(raw.toString("utf8"));
    } catch {
      return { status: 400, error: "Invalid JSON body" };
    }
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { status: 400, error: "Body must be a JSON object" };
  }

  const fields = body as Record<string, unknown>;
  const types = parseTypes(fields.types, fields.type);
  if (!types) return { status: 400, error: "Invalid type" };
  return {
    types,
    region: parseRegion(fields.region),
    genres: [...new Set(listOf(fields.genres).filter(isCanonicalGenre))].slice(0, MAX_GENRES),
    weights: parseWeights(fields.weights),
    exclude: new Set(
      listOf(fields.exclude)
        .slice(0, MAX_EXCLUDED)
        .filter((id): id is string => typeof id === "string" && id.length <= MAX_ID_LENGTH)
    ),
    services: [...new Set(listOf(fields.services).filter(isProviderId))].slice(0, MAX_SERVICES),
  };
}
