import { fetchJson } from "../http";
import type { Recommendation } from "../types";

const BASE = "https://api.themoviedb.org/3";

interface DiscoverResult {
  id: number;
  title?: string;
  name?: string;
  overview: string;
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
}
interface DiscoverResponse {
  results: DiscoverResult[];
}
interface ProviderEntry {
  provider_name: string;
}
interface ProvidersResponse {
  results: Record<
    string,
    { link?: string; flatrate?: ProviderEntry[]; rent?: ProviderEntry[]; buy?: ProviderEntry[] }
  >;
}

function authInit(): RequestInit {
  const token = process.env.TMDB_TOKEN;
  if (!token) throw new Error("TMDB_TOKEN is not set");
  return { headers: { Authorization: `Bearer ${token}`, accept: "application/json" } };
}

const names = (list?: ProviderEntry[]) => (list ?? []).map((p) => p.provider_name);

export async function recommendFromTmdb(
  type: "movie" | "tv",
  region: string
): Promise<Recommendation> {
  const page = 1 + Math.floor(Math.random() * 20);
  const params = new URLSearchParams({
    sort_by: "popularity.desc",
    "vote_average.gte": "7",
    "vote_count.gte": "500",
    include_adult: "false",
    language: "en-US",
    page: String(page),
  });
  const list = await fetchJson<DiscoverResponse>(`${BASE}/discover/${type}?${params}`, authInit());
  const candidates = list.results.filter((r) => r.overview && r.poster_path);
  if (candidates.length === 0) throw new Error("no TMDB candidates");
  const pick = candidates[Math.floor(Math.random() * candidates.length)]!;

  // Where-to-watch is a bonus: if it fails, still return the recommendation.
  let where: Recommendation["where"] = null;
  try {
    const p = await fetchJson<ProvidersResponse>(
      `${BASE}/${type}/${pick.id}/watch/providers`,
      authInit()
    );
    const r = p.results?.[region];
    if (r) {
      where = {
        region,
        link: r.link ?? null,
        stream: names(r.flatrate),
        rent: names(r.rent),
        buy: names(r.buy),
      };
    }
  } catch {
    where = null;
  }

  const date = pick.release_date ?? pick.first_air_date ?? "";
  return {
    kind: type === "movie" ? "movie" : "series",
    id: `tmdb-${type}-${pick.id}`,
    title: pick.title ?? pick.name ?? "Untitled",
    year: date ? Number(date.slice(0, 4)) : null,
    overview: pick.overview,
    rating: Math.round(pick.vote_average * 10) / 10,
    imageUrl: `https://image.tmdb.org/t/p/w500${pick.poster_path}`,
    where,
    attribution: [
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
      "Streaming availability data provided by JustWatch.",
    ],
  };
}
