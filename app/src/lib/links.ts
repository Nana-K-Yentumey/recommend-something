import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";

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
