import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2, Context } from "aws-lambda";
import { CANONICAL_GENRES } from "./genres";
import { HttpError, isTimeout } from "./http";
import { anilist } from "./sources/anilist";
import { books } from "./sources/books";
import { tmdb } from "./sources/tmdb";
import type { MediaType, RequestType, Source } from "./sources/types";

const SOURCES: Source[] = [tmdb, anilist, books];
const ENABLED: MediaType[] = SOURCES.flatMap((source) => source.types);
const REQUEST_TYPES: RequestType[] = [...ENABLED, "any"];
const DEFAULT_REGION = "US";
const REGION_PATTERN = /^[A-Za-z]{2}$/;
const MAX_GENRES = 5;

// Upstream calls stop this long before Lambda's own timeout, so there is
// always time left to send our own 503 or 504 instead of Lambda cutting us off.
const RESPONSE_MARGIN_MS = 1000;
// Used when there's no Lambda context (tests, local runs).
const DEFAULT_BUDGET_MS = 9000;

const RETRY_MESSAGE = "Couldn't find one right now. Tap to retry.";

interface RecommendRequest {
  type: RequestType;
  region: string;
  genres: string[];
}

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

const isRequestType = (value: unknown): value is RequestType =>
  REQUEST_TYPES.includes(value as RequestType);

const isCanonicalGenre = (value: unknown): value is string =>
  typeof value === "string" && CANONICAL_GENRES.includes(value);

/**
 * Validates the request body. `type` is the contract, so an unknown type is a
 * 400. `region` and `genres` only narrow the pick, so bad values fall back to
 * the default region and unknown genres are dropped.
 */
export function parseRequest(raw: string | undefined): RecommendRequest | { error: string } {
  let body: unknown = {};
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      return { error: "Invalid JSON body" };
    }
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { error: "Body must be a JSON object" };
  }
  const { type, region, genres } = body as Record<string, unknown>;
  if (type !== undefined && !isRequestType(type)) {
    return { error: "Invalid type" };
  }
  return {
    type: type ?? "any",
    region:
      typeof region === "string" && REGION_PATTERN.test(region)
        ? region.toUpperCase()
        : DEFAULT_REGION,
    genres: Array.isArray(genres) ? genres.filter(isCanonicalGenre).slice(0, MAX_GENRES) : [],
  };
}

function upstreamFailure(error: unknown) {
  if (isTimeout(error)) return { status: 504, kind: "timeout" };
  if (error instanceof HttpError) return { status: 503, kind: `upstream ${error.status}` };
  return { status: 503, kind: "error" };
}

export const handler = async (
  event: APIGatewayProxyEventV2,
  context?: Context
): Promise<APIGatewayProxyResultV2> => {
  const deadline =
    Date.now() +
    (context ? context.getRemainingTimeInMillis() - RESPONSE_MARGIN_MS : DEFAULT_BUDGET_MS);
  if (event.requestContext.http.method !== "POST" || event.rawPath !== "/recommend") {
    return json(404, { error: "Not found" });
  }

  const request = parseRequest(event.body);
  if ("error" in request) return json(400, { error: request.error });

  const type: MediaType =
    request.type === "any"
      ? ENABLED[Math.floor(Math.random() * ENABLED.length)]!
      : request.type;
  // parseRequest only lets through types that a source serves.
  const source = SOURCES.find((candidate) => candidate.types.includes(type))!;

  try {
    const pool = await source.fetchPool(type, request.genres, request.region, deadline);
    if (pool.length === 0) {
      console.warn("recommend: empty pool", { type, genres: request.genres });
      return json(503, { error: RETRY_MESSAGE });
    }
    const pick = pool[Math.floor(Math.random() * pool.length)]!;
    return json(200, await source.hydrate(pick, request.region, deadline));
  } catch (error) {
    // The one place upstream failures are logged. The cause goes to
    // CloudWatch; the client only gets a status and a retry message.
    const failure = upstreamFailure(error);
    console.error(`recommend failed (${failure.kind})`, { type, genres: request.genres }, error);
    return json(failure.status, { error: RETRY_MESSAGE });
  }
};
