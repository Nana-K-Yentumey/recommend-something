import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { recommendFromTmdb } from "./providers/tmdb";

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> => {
  const method = event.requestContext.http.method;
  const path = event.rawPath;

  if (method === "POST" && path === "/recommend") {
    let region = "US";
    try {
      const body = event.body ? JSON.parse(event.body) : {};
      if (typeof body.region === "string" && /^[A-Za-z]{2}$/.test(body.region)) {
        region = body.region.toUpperCase();
      }
    } catch {
      return json(400, { error: "Invalid JSON body" });
    }

    try {
      const type = Math.random() < 0.5 ? "movie" : "tv";
      const rec = await recommendFromTmdb(type, region);
      return json(200, rec);
    } catch (err) {
      console.error("recommend failed", err);
      return json(503, { error: "Couldn't find one right now. Tap to retry." });
    }
  }

  return json(404, { error: "Not found" });
};
