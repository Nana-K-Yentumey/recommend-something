import { describe, expect, test } from "vitest";
import { offerOf, serviceLinks } from "./services";

describe("offerOf", () => {
  test("gives a service's plans and shops its own name", () => {
    const names = {
      "Netflix Standard with Ads": "Netflix",
      "Amazon Prime Video with Ads": "Prime Video",
      "Amazon Video": "Prime Video",
      "Apple TV Store": "Apple TV",
      "Paramount Plus Essential": "Paramount+",
      "Disney Plus": "Disney+",
      Max: "HBO Max",
    };
    for (const [listed, service] of Object.entries(names)) {
      expect(offerOf(listed), listed).toEqual({ service, resoldIn: null });
    }
  });

  test("keeps names that only look like another service's", () => {
    for (const name of ["YouTube TV", "MAX Stream", "HBO Max on U-Next", "Amazon MX Player"]) {
      expect(offerOf(name).service).toBe(name);
    }
  });

  test("tells a service resold in another's app", () => {
    expect(offerOf("HBO Max Amazon Channel")).toEqual({ service: "HBO Max", resoldIn: "Prime Video" });
    expect(offerOf("Starz Apple TV channel ")).toEqual({ service: "Starz", resoldIn: "Apple TV" });
    expect(offerOf("Paramount+ Roku Premium Channel")).toEqual({
      service: "Paramount+",
      resoldIn: "The Roku Channel",
    });
  });
});

describe("serviceLinks", () => {
  const tmdbPage = "https://www.themoviedb.org/movie/1/watch";
  const links = (names: string[], chosen: number[] = []) =>
    serviceLinks(
      "stream",
      names.map((provider_name, index) => ({ provider_id: index + 1, provider_name })),
      { title: "Lock, Stock & Two", tmdbPage, chosen }
    );
  const labels = (names: string[], chosen?: number[]) =>
    links(names, chosen).map(({ label }) => label);

  test("open the service's search for the title, or else TMDB's page, after the others", () => {
    expect(links(["Philo", "Netflix"])).toEqual([
      {
        label: "Netflix",
        url: "https://www.netflix.com/search?q=Lock%2C%20Stock%20%26%20Two",
        kind: "stream",
      },
      { label: "Philo", url: tmdbPage, kind: "stream" },
    ]);
  });

  test("name each service once", () => {
    const listed = ["HBO Max Amazon Channel", "HBO Max", "Netflix", "Netflix Standard with Ads"];
    expect(labels(listed)).toEqual(["HBO Max", "Netflix"]);
  });

  test("a service that is only resold is named with its shop, last", () => {
    const [direct, resold] = links(["Starz Amazon Channel", "Crave"]);
    expect(direct!.label).toBe("Crave");
    expect(resold!.label).toBe("Starz via Prime Video");
    expect(resold!.url).toContain("primevideo.com");
  });

  test("the services someone has come first", () => {
    expect(labels(["Prime Video", "Netflix", "Starz Amazon Channel"], [2, 3])).toEqual([
      "Netflix",
      "Starz via Prime Video",
      "Prime Video",
    ]);
  });
});
