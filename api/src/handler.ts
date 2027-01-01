import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2, Context } from "aws-lambda";
import { HttpError, isTimeout } from "./http";
import { allowRequest } from "./limiter";
import { pickItem, pickName } from "./pick";
import { parseRegion, parseRequest, type RecommendRequest } from "./request";
import { anilist } from "./sources/anilist";
import { books } from "./sources/books";
import { comics } from "./sources/comics";
import { fetchServices, tmdb } from "./sources/tmdb";
import type { MediaItem, MediaType, Source } from "./sources/types";

const SOURCES: Source[] = [tmdb, anilist, comics, books];

// Upstream calls stop this long before Lambda's own timeout, so there is
// always time left to send our own 503 or 504 instead of Lambda cutting us off.
const RESPONSE_MARGIN_MS = 1000;
// Used when there's no Lambda context (tests, local runs).
const DEFAULT_BUDGET_MS = 9000;
// Kept back from the first type's pool, so another type can still be tried.
const FALLBACK_MS = 2500;
// The first type is cut off this much earlier still, because its timeout fires
// a little late and must not use up the time the second needs.
const TIMER_SLACK_MS = 250;
// Titles to try when the source finds that a picked one is unusable. About a
// third of the draws for a fantasy film land on a sequel.
const MAX_PICKS = 5;

const RETRY_MESSAGE = "Couldn't find one right now. Tap to retry.";

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

// Every media type has a source.
const sourceOf = (type: MediaType): Source =>
  SOURCES.find((source) => source.types.includes(type))!;

/** Gives a title with nowhere to watch or buy it a web search, after its source's own link. */
function withSearchLink(item: MediaItem): MediaItem {
  if (item.links.some((link) => link.kind !== "info")) return item;
  const query = [item.title, item.year, item.type].filter(Boolean).join(" ");
  const url = `https://www.google.com/search?${new URLSearchParams({ q: query })}`;
  return { ...item, links: [...item.links, { label: "Search the web", kind: "info", url }] };
}

/** One title of a type, or null if there is none the user hasn't excluded. */
async function recommendType(
  type: MediaType,
  request: RecommendRequest,
  poolDeadline: number,
  deadline: number
): Promise<MediaItem | null> {
  const { genres, region, weights, services } = request;
  const exclude = new Set(request.exclude);
  const source = sourceOf(type);
  const pool = await source.fetchPool(type, genres, region, poolDeadline, {
    weights,
    exclude,
    services,
  });
  for (let attempt = 0; attempt < MAX_PICKS; attempt++) {
    const pick = pickItem(pool, weights, exclude, Math.random);
    if (!pick) break;
    const item = await source.hydrate(pick, region, deadline, services);
    if (item) return withSearchLink(item);
    exclude.add(pick.id);
  }
  console.warn("recommend: nothing left", { type, genres, services });
  return null;
}

/**
 * One line per attempt, read by the dashboard in template.yaml. PRIVACY.md lists
 * what it holds, so update that when adding to it.
 */
function logPick(type: MediaType, outcome: string, startedAt: number, item?: MediaItem): void {
  const provider = item?.id.split(":")[0];
  const ms = Date.now() - startedAt;
  console.log(JSON.stringify({ event: "pick", type, outcome, provider, ms }));
}

function upstreamFailure(error: unknown) {
  if (isTimeout(error)) return { status: 504, kind: "timeout" };
  if (error instanceof HttpError) return { status: 503, kind: `upstream ${error.status}` };
  return { status: 503, kind: "error" };
}

async function recommend(
  request: RecommendRequest,
  deadline: number
): Promise<APIGatewayProxyResultV2> {
  const { types, typeWeights } = request;
  const first = pickName(types, typeWeights, Math.random)!;
  const others = types.filter((type) => type !== first);
  // Another source is the better bet, since the first one may be down.
  const elsewhere = others.filter((type) => sourceOf(type) !== sourceOf(first));
  const second = pickName(elsewhere.length > 0 ? elsewhere : others, typeWeights, Math.random);
  const attempts = second ? [first, second] : [first];

  // Only a failure is a 5xx, because the alarm in template.yaml counts those.
  let status = 404;
  for (const [index, type] of attempts.entries()) {
    if (index > 0 && deadline - Date.now() < FALLBACK_MS) break;
    const isLast = index === attempts.length - 1;
    const startedAt = Date.now();
    try {
      const poolDeadline = isLast
        ? deadline
        : deadline - FALLBACK_MS - TIMER_SLACK_MS;
      const item = await recommendType(type, request, poolDeadline, deadline);
      logPick(type, item ? "ok" : "nothing left", startedAt, item ?? undefined);
      if (item) return json(200, item);
    } catch (error) {
      // The one place upstream failures are logged. The cause goes to
      // CloudWatch; the client only gets a status and a retry message.
      const failure = upstreamFailure(error);
      const context = { type, genres: request.genres };
      console.error(`recommend failed (${failure.kind})`, context, error);
      logPick(type, failure.kind, startedAt);
      status = failure.status;
    }
  }
  return json(status, { error: RETRY_MESSAGE });
}

async function listServices(region: string, deadline: number): Promise<APIGatewayProxyResultV2> {
  try {
    let services = await fetchServices(region, deadline);
    // TMDB answers an unknown region with an empty list.
    if (services.length === 0) services = await fetchServices(parseRegion(undefined), deadline);
    return json(200, { services });
  } catch (error) {
    const failure = upstreamFailure(error);
    console.error(`services failed (${failure.kind})`, { region }, error);
    return json(failure.status, { error: "Couldn't load streaming services. Try again." });
  }
}

export const handler = async (
  event: APIGatewayProxyEventV2,
  context?: Context
): Promise<APIGatewayProxyResultV2> => {
  const deadline =
    Date.now() +
    (context ? context.getRemainingTimeInMillis() - RESPONSE_MARGIN_MS : DEFAULT_BUDGET_MS);
  const { method, sourceIp } = event.requestContext.http;
  if (!allowRequest(sourceIp)) return json(429, { error: "Too many requests. Try again in a minute." });

  const route = `${method} ${event.rawPath}`;
  if (route === "GET /services") {
    return listServices(parseRegion(event.queryStringParameters?.region), deadline);
  }
  if (route !== "POST /recommend") return json(404, { error: "Not found" });
  const request = parseRequest(event);
  if ("error" in request) return json(request.status, { error: request.error });
  return recommend(request, deadline);
};
