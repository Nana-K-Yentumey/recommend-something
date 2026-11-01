import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { CANONICAL_GENRES } from "./genres";
import { anilist } from "./sources/anilist";
import { tmdb } from "./sources/tmdb";
import type { MediaType, RequestType, Source } from "./sources/types";

const SOURCES: Source[] = [tmdb, anilist];
const ENABLED: MediaType[] = SOURCES.flatMap((s) => s.types);
const REQUEST_TYPES: RequestType[] = ["movie", "series", "anime", "manga", "book", "any"];

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> => {
  const method = event.requestContext.http.method;
  const path = event.rawPath;

  if (method === "POST" && path === "/recommend") {
    let region = "US";
    let requested: RequestType = "any";
    let genres: string[] = [];
    try {
      const body = event.body ? JSON.parse(event.body) : {};
      if (typeof body.region === "string" && /^[A-Za-z]{2}$/.test(body.region)) {
        region = body.region.toUpperCase();
      }
      if (body.type !== undefined) {
        if (!REQUEST_TYPES.includes(body.type)) {
          return json(400, { error: "Invalid type" });
        }
        requested = body.type;
      }
      if (Array.isArray(body.genres)) {
        genres = body.genres
          .filter(
            (x: unknown): x is string =>
              typeof x === "string" && CANONICAL_GENRES.includes(x)
          )
          .slice(0, 5);
      }
    } catch {
      return json(400, { error: "Invalid JSON body" });
    }

    const type: MediaType =
      requested === "any"
        ? ENABLED[Math.floor(Math.random() * ENABLED.length)]!
        : requested;
    const source = SOURCES.find((s) => s.types.includes(type));
    if (!source) return json(400, { error: "Type not available yet" });

    try {
      const pool = await source.fetchPool(type, genres, region);
      if (pool.length === 0) throw new Error("empty pool");
      const pick = pool[Math.floor(Math.random() * pool.length)]!;
      return json(200, await source.hydrate(pick, region));
    } catch (err) {
      console.error("recommend failed", err);
      return json(503, { error: "Couldn't find one right now. Tap to retry." });
    }
  }

  return json(404, { error: "Not found" });
};
