import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";

import type { MediaItem, MediaLink } from "@/lib/api";

/**
 * Whether its links were checked for the person's country. TMDB gets them for each
 * country from JustWatch. AniList only says that a service has the title somewhere.
 */
export function fromJustWatch(item: Pick<MediaItem, "type">): boolean {
  return item.type === "movie" || item.type === "series";
}

/** The first service that streams it in the person's country, if that is known. */
export function streamingLink(item: Pick<MediaItem, "type" | "links">): MediaLink | null {
  if (!fromJustWatch(item)) return null;
  return item.links.find(({ kind }) => kind === "stream") ?? null;
}

const warnAbout = (url: string) => (error: unknown) => {
  if (__DEV__) console.warn(`Couldn't open ${url}`, error);
};

/** Opens a page about a title on top of the app, so closing it leads back. */
export function openLink(url: string): void {
  WebBrowser.openBrowserAsync(url).catch(warnAbout(url));
}

/**
 * Opens a service that has a title: in its own app if the phone has it, or else
 * in the browser. `openLink` can't do that, because on Android it always names a
 * browser to open the link with.
 */
export function openService(url: string): void {
  // Anything else, such as "tel:", would go to whichever app takes it.
  if (!/^https?:\/\//i.test(url)) return warnAbout(url)("not a web page");
  Linking.openURL(url).catch(warnAbout(url));
}
