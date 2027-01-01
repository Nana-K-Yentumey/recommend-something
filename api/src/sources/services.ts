// The services a title can be watched on. TMDB lists every plan of a service, and
// every shop that resells it, as a provider of its own. It links to none of them,
// only to its own page about the title.
import type { MediaLink } from "./types";

interface Service {
  name: string;
  /** What TMDB and AniList call it and its plans. */
  listedAs: RegExp;
  /** Its search page, up to where the title goes. */
  search?: string;
}

// In December 2026, the pages of Netflix, Prime Video, Apple TV, Crunchyroll, MUBI,
// The Roku Channel, Kanopy, Hoopla and BBC iPlayer were seen to find a title. The rest
// want a login or block other countries. Most of their addresses come from copies in
// the Internet Archive, but whether Disney+ and Rakuten TV read the title is a guess:
// if they don't, their search page opens empty.
const SERVICES: Service[] = [
  { name: "Netflix", listedAs: /^netflix/i, search: "https://www.netflix.com/search?q=" },
  { name: "Prime Video", listedAs: /^amazon (prime )?video/i, search: "https://www.primevideo.com/search?phrase=" },
  { name: "Disney+", listedAs: /^disney plus/i, search: "https://www.disneyplus.com/browse/search?q=" },
  { name: "Hulu", listedAs: /^hulu$/i, search: "https://www.hulu.com/search?query=" },
  { name: "HBO Max", listedAs: /^(hbo )?max$/i, search: "https://play.hbomax.com/search/result?q=" },
  { name: "Apple TV", listedAs: /^apple tv/i, search: "https://tv.apple.com/search?term=" },
  { name: "Paramount+", listedAs: /^paramount( plus|\+)/i, search: "https://www.paramountplus.com/search/?term=" },
  { name: "Peacock", listedAs: /^peacock/i, search: "https://www.peacocktv.com/watch/search?q=" },
  { name: "Crunchyroll", listedAs: /^crunchyroll/i, search: "https://www.crunchyroll.com/search?q=" },
  { name: "JioHotstar", listedAs: /^jiohotstar/i, search: "https://www.hotstar.com/in/explore?search_query=" },
  { name: "BINGE", listedAs: /^binge$/i, search: "https://binge.com.au/search?q=" },
  { name: "Tubi", listedAs: /^tubi/i, search: "https://tubitv.com/search/" },
  { name: "The Roku Channel", listedAs: /^the roku channel/i, search: "https://therokuchannel.roku.com/search/" },
  { name: "MUBI", listedAs: /^mubi/i, search: "https://mubi.com/en/search?query=" },
  { name: "Kanopy", listedAs: /^kanopy/i, search: "https://www.kanopy.com/en/search?query=" },
  { name: "Hoopla", listedAs: /^hoopla/i, search: "https://www.hoopladigital.com/search?q=" },
  { name: "BBC iPlayer", listedAs: /^bbc iplayer/i, search: "https://www.bbc.co.uk/iplayer/search?q=" },
  { name: "YouTube", listedAs: /^youtube$/i, search: "https://www.youtube.com/results?search_query=" },
  { name: "Fandango at Home", listedAs: /^fandango at home$/i, search: "https://athome.fandango.com/content/browse/search?searchString=" },
  { name: "Rakuten TV", listedAs: /^rakuten tv/i, search: "https://www.rakuten.tv/search?q=" },
  // No search page that a link can open.
  { name: "ITVX", listedAs: /^itvx/i },
  { name: "MGM+", listedAs: /^mgm( plus|\+)?$/i },
];

// A service resold inside another one's app, such as "HBO Max Amazon Channel".
const RESOLD = / (amazon|apple tv|roku premium) channel$/i;
const RESELLERS: Record<string, string> = {
  amazon: "Prime Video",
  "apple tv": "Apple TV",
  "roku premium": "The Roku Channel",
};

interface Offer {
  service: string;
  /** The service whose app has it, when it is resold there. */
  resoldIn: string | null;
}

/** The service behind a provider's name on TMDB or AniList. Unknown names stay as they are. */
export function offerOf(providerName: string): Offer {
  const listed = providerName.trim();
  const reseller = listed.match(RESOLD)?.[1];
  const name = listed.replace(RESOLD, "");
  return {
    service: SERVICES.find(({ listedAs }) => listedAs.test(name))?.name ?? name,
    resoldIn: reseller ? RESELLERS[reseller.toLowerCase()]! : null,
  };
}

function searchPage(service: string, title: string): string | null {
  const search = SERVICES.find(({ name }) => name === service)?.search;
  return search ? search + encodeURIComponent(title) : null;
}

export interface Provider {
  provider_id: number;
  provider_name: string;
}

interface Watched {
  title: string;
  /** Where to send people for a service without a search page. */
  tmdbPage: string;
  /** Ids of the services someone has. */
  chosen: number[];
}

/**
 * One link for each service that has a title. The chosen ones come first, then those
 * with a search page, which a tap can open.
 */
export function serviceLinks(
  kind: Exclude<MediaLink["kind"], "info">,
  providers: Provider[],
  { title, tmdbPage, chosen }: Watched
): MediaLink[] {
  const offers = providers.map((provider) => ({
    ...offerOf(provider.provider_name),
    isChosen: chosen.includes(provider.provider_id),
  }));
  const direct = new Set(offers.flatMap(({ service, resoldIn }) => (resoldIn ? [] : [service])));
  const links = offers.map(({ service, resoldIn, isChosen }) => {
    // Resold services are worth a mention only when that is the one way to watch.
    const shop = direct.has(service) ? null : resoldIn;
    const page = searchPage(shop ?? service, title);
    return {
      label: shop ? `${service} via ${shop}` : service,
      url: page ?? tmdbPage,
      rank: isChosen ? 0 : shop ? 3 : page ? 1 : 2,
    };
  });
  const inOrder = links.sort((a, b) => a.rank - b.rank);
  const isFirst = ({ label }: { label: string }, index: number) =>
    inOrder.findIndex((link) => link.label === label) === index;
  return inOrder.filter(isFirst).map(({ label, url }) => ({ label, url, kind }));
}
