import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";

import { openLink, openService } from "@/lib/links";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({})) }));

describe("links", () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  beforeEach(() => jest.clearAllMocks());

  it("to a service leave the app, so the service's own app can take them", () => {
    openService("https://www.netflix.com/search?q=Heat");
    expect(openURL).toHaveBeenCalledWith("https://www.netflix.com/search?q=Heat");
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it("to a service are only followed to web pages", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    openService("tel:123");
    warn.mockRestore();
    expect(openURL).not.toHaveBeenCalled();
  });

  it("to a page about the title open on top of the app", () => {
    openLink("https://www.themoviedb.org/movie/1");
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith("https://www.themoviedb.org/movie/1");
    expect(openURL).not.toHaveBeenCalled();
  });
});
