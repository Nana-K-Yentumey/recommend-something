// Smoke test for the deployed API: real Lambda, real sources.
// Run after each deploy: npm run smoke
// URL: API_URL env var, else the stack's ApiUrl output (needs the AWS CLI).
// STACK_NAME and AWS_REGION override the stack defaults below.
// Results go to stdout, one line per check; the exit code is 1 if any failed.
import { execFileSync } from "node:child_process";

const TIMEOUT_MS = 12000; // same as the app
const TYPES = ["movie", "series", "anime", "manga", "comic", "book"] as const;
const STACK_NAME = process.env.STACK_NAME ?? "recommender-api";
const REGION = process.env.AWS_REGION ?? "eu-west-1";

function apiUrl(): string {
  const fromEnv = process.env.API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const out = execFileSync(
    "aws",
    [
      "cloudformation", "describe-stacks",
      "--stack-name", STACK_NAME,
      "--region", REGION,
      "--query", "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue",
      "--output", "text",
    ],
    { encoding: "utf8" }
  );
  return out.trim().replace(/\/$/, "");
}

async function request(url: string, init: RequestInit = {}) {
  const started = Date.now();
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { res, ms: Date.now() - started, data: (await res.json()) as Record<string, unknown> };
}

const post = (url: string, body: unknown) =>
  request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

// Returns what's wrong with a recommendation, or [] if it looks right.
function problems(type: string, d: Record<string, unknown>): string[] {
  const out: string[] = [];
  if (typeof d.title !== "string" || !d.title) out.push("no title");
  if (typeof d.synopsis !== "string" || !d.synopsis) out.push("no synopsis");
  if (d.type !== type) out.push(`type is ${String(d.type)}`);
  const links = Array.isArray(d.links) ? (d.links as { kind?: string }[]) : [];
  if (!links.some((l) => l.kind === "info")) out.push("no info link");
  return out;
}

const base = apiUrl();
const url = `${base}/recommend`;
console.log(`Smoke testing ${url}\n`);
let failed = 0;

const check = async (label: string, run: () => Promise<string>) => {
  try {
    console.log(`  ok    ${label.padEnd(14)} ${await run()}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${label.padEnd(14)} ${err instanceof Error ? err.message : String(err)}`);
  }
};

for (const type of TYPES) {
  await check(type, async () => {
    const { res, ms, data } = await post(url, { types: [type], region: "US" });
    if (res.status !== 200) throw new Error(`HTTP ${res.status} ${JSON.stringify(data)}`);
    const issues = problems(type, data);
    if (issues.length) throw new Error(`${issues.join(", ")}: ${JSON.stringify(data).slice(0, 200)}`);
    return `${ms}ms  ${String(data.title)} [${String(data.type)}]`;
  });
}

await check("older clients", async () => {
  const { res, data } = await post(url, { type: "any" });
  if (res.status !== 200) throw new Error(`HTTP ${res.status} ${JSON.stringify(data)}`);
  return `type "any" gave ${String(data.type)}`;
});

await check("exclude", async () => {
  const seen: string[] = [];
  for (let pick = 0; pick < 4; pick++) {
    // Few movies match, so a repeat would be likely if exclude did nothing.
    const { res, data } = await post(url, {
      types: ["movie"],
      genres: ["Western"],
      exclude: seen,
    });
    if (res.status !== 200) throw new Error(`HTTP ${res.status} ${JSON.stringify(data)}`);
    const id = String(data.id);
    if (seen.includes(id)) throw new Error(`${id} came back although it was excluded`);
    seen.push(id);
  }
  return `${seen.length} picks, no repeats`;
});

await check("services", async () => {
  const { res, ms, data } = await request(`${base}/services?region=GB`);
  const services = data.services as { id: number; name: string; logoUrl: string }[] | undefined;
  if (res.status !== 200 || !services?.length) throw new Error(`HTTP ${res.status}, no services`);
  const [first] = services;
  if (!first?.id || !first.name || !first.logoUrl) throw new Error(JSON.stringify(first));
  const { res: pick, data: movie } = await post(url, {
    types: ["movie"],
    region: "GB",
    services: [first.id],
  });
  if (pick.status !== 200) throw new Error(`HTTP ${pick.status} for a movie on ${first.name}`);
  return `${ms}ms  ${services.length} in GB; on ${first.name}: ${String(movie.title)}`;
});

await check("nothing left", async () => {
  // No service has this id. A 5xx would count as a failure and set off the alarm.
  const { res } = await post(url, { types: ["movie"], services: [999_999_999] });
  if (res.status !== 404) throw new Error(`expected 404, got ${res.status}`);
  return "404 as expected";
});

await check("invalid type", async () => {
  const { res } = await post(url, { types: ["podcast"] });
  if (res.status !== 400) throw new Error(`expected 400, got ${res.status}`);
  return "400 as expected";
});

await check("CORS", async () => {
  const res = await fetch(url, {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:8081",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  const origin = res.headers.get("access-control-allow-origin");
  if (!origin) throw new Error(`no allow-origin header (HTTP ${res.status})`);
  return `allow-origin ${origin}`;
});

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exitCode = failed ? 1 : 0;
