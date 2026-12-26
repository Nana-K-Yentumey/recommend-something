import type { MediaItem } from "./sources/types";

const TTL_MS = 10 * 60_000;
const MAX_KEYS = 100;
// Pages kept per key. One page would give everyone the same 20 titles.
const PAGES_HELD = 3;
// With fewer unseen titles than this, a cached pool is worth topping up.
const MIN_FRESH = 8;
// Page loads one request may spend looking for a title the user hasn't had.
const MAX_LOADS = 3;
// How long a load may take when there are titles to use without it.
const TOP_UP_MS = 2500;

type LoadPage = (page: number, deadline: number) => Promise<LoadedPage>;

export interface LoadedPage {
  items: MediaItem[];
  /** The last page that has results, or null if the source didn't say. */
  lastPage: number | null;
}

interface CachedPool {
  pages: { number: number; items: MediaItem[]; expires: number }[];
  // Kept after the pages expire, so later random pages stay in range.
  lastPage: number;
}

const pools = new Map<string, CachedPool>();

/** For tests: forgets every pool. */
export function clearPools(): void {
  pools.clear();
}

function poolFor(key: string, maxPage: number): CachedPool {
  const pool = pools.get(key) ?? { pages: [], lastPage: maxPage };
  // Set again, so the first key in the map is always the least recently used.
  pools.delete(key);
  pools.set(key, pool);
  if (pools.size > MAX_KEYS) pools.delete(pools.keys().next().value!);
  return pool;
}

function randomNewPage(pool: CachedPool, tried: Set<number>): number | null {
  const candidates: number[] = [];
  for (let page = 1; page <= pool.lastPage; page++) {
    if (!tried.has(page) && !pool.pages.some((held) => held.number === page)) candidates.push(page);
  }
  return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
}

async function loadInto(
  pool: CachedPool,
  page: number,
  maxPage: number,
  deadline: number,
  loadPage: LoadPage
): Promise<void> {
  const { items, lastPage } = await loadPage(page, deadline);
  if (lastPage !== null) {
    // At least 1, so a key that was empty once is still asked again.
    pool.lastPage = Math.max(1, Math.min(maxPage, lastPage));
  }
  if (items.length === 0) return;
  pool.pages.push({ number: page, items, expires: Date.now() + TTL_MS });
  if (pool.pages.length > PAGES_HELD) pool.pages.shift();
}

/**
 * Titles for a key that aren't excluded, from up to three random pages held in
 * memory. Loads a new page until three are held, and again when too few titles
 * are left. If a load fails, titles already held are used instead.
 */
export async function cachedPool(
  key: string,
  maxPage: number,
  exclude: ReadonlySet<string>,
  deadline: number,
  loadPage: LoadPage
): Promise<MediaItem[]> {
  const pool = poolFor(key, maxPage);
  pool.pages = pool.pages.filter((page) => page.expires > Date.now());
  const fresh = () =>
    pool.pages.flatMap((page) => page.items).filter((item) => !exclude.has(item.id));
  if (pool.pages.length >= PAGES_HELD && fresh().length >= MIN_FRESH) return fresh();

  const tried = new Set<number>();
  while (tried.size < MAX_LOADS) {
    const page = randomNewPage(pool, tried);
    if (page === null) break;
    tried.add(page);
    const isTopUp = fresh().length > 0;
    try {
      const loadDeadline = isTopUp ? Math.min(deadline, Date.now() + TOP_UP_MS) : deadline;
      await loadInto(pool, page, maxPage, loadDeadline, loadPage);
    } catch (error) {
      if (!isTopUp) throw error;
      console.warn("cache: loading another page failed, using the ones held", error);
    }
    if (fresh().length > 0) break;
  }
  return fresh();
}
