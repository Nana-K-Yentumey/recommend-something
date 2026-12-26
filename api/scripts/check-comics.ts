// Confirms that Open Library still has every work and cover in comics.json.
// Manual only (node scripts/check-comics.ts): it takes a few minutes.
// One line per problem; the exit code is 1 if there were any.
import { readFileSync } from "node:fs";

interface Entry {
  slug: string;
  olWork: string;
  coverId: number;
}

const HEADERS = { "user-agent": "RecommendSomething/0.1" };
const PACE_MS = 1000; // Open Library's limit for apps that don't say who to contact
const TIMEOUT_MS = 30_000;
// Open Library answers a missing cover with a tiny placeholder.
const MIN_COVER_BYTES = 5000;
const BATCH_SIZE = 25;

async function get(url: string): Promise<Response> {
  await new Promise((resolve) => setTimeout(resolve, PACE_MS));
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response;
}

async function findWorks(ids: string[]): Promise<Set<string>> {
  const found = new Set<string>();
  for (let start = 0; start < ids.length; start += BATCH_SIZE) {
    const keys = ids.slice(start, start + BATCH_SIZE).map((id) => `"/works/${id}"`);
    const params = new URLSearchParams({
      q: `key:(${keys.join(" OR ")})`,
      fields: "key",
      limit: String(BATCH_SIZE),
    });
    const response = await get(`https://openlibrary.org/search.json?${params}`);
    const { docs } = (await response.json()) as { docs: { key: string }[] };
    for (const doc of docs) found.add(doc.key.replace("/works/", ""));
  }
  return found;
}

async function coverProblem(coverId: number): Promise<string | null> {
  try {
    const response = await get(`https://covers.openlibrary.org/b/id/${coverId}-L.jpg?default=false`);
    const size = (await response.arrayBuffer()).byteLength;
    return size > MIN_COVER_BYTES ? null : `cover is only ${size} bytes`;
  } catch (error) {
    return `cover failed: ${error instanceof Error ? error.message : error}`;
  }
}

const file = new URL("../src/sources/comics.json", import.meta.url);
const entries = JSON.parse(readFileSync(file, "utf8")) as Entry[];
const works = await findWorks(entries.map((entry) => entry.olWork));
let problems = 0;
for (const { slug, olWork, coverId } of entries) {
  const found = [
    works.has(olWork) ? null : `work ${olWork} not found`,
    await coverProblem(coverId),
  ].filter(Boolean);
  for (const problem of found) console.log(`${slug}: ${problem}`);
  problems += found.length;
}
console.log(`${entries.length} comics checked, ${problems} problems`);
process.exitCode = problems > 0 ? 1 : 0;
