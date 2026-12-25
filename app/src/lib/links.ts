import * as WebBrowser from "expo-web-browser";

export function openLink(url: string): void {
  WebBrowser.openBrowserAsync(url).catch((error: unknown) => {
    if (__DEV__) console.warn(`Couldn't open ${url}`, error);
  });
}
