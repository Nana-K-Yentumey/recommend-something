import { REGIONS } from "@/lib/regions";
import { countriesIn, TIME_ZONES } from "@/lib/time-zones";

test("has time zones for every country in the region list, and no others", () => {
  expect(Object.keys(TIME_ZONES).sort()).toEqual(REGIONS.map(({ code }) => code).sort());
});

test("only has names that a phone could give", () => {
  for (const zone of Object.values(TIME_ZONES).join(" ").trim().split(/\s+/)) {
    expect(() => new Intl.DateTimeFormat("en", { timeZone: zone })).not.toThrow();
  }
});

test("finds a country by any of its time zones, also by an older name", () => {
  expect(countriesIn("America/Los_Angeles")).toEqual(["US"]);
  expect(countriesIn("America/Detroit")).toEqual(["US"]);
  expect(countriesIn("Asia/Kolkata")).toEqual(["IN"]);
  expect(countriesIn("Asia/Calcutta")).toEqual(["IN"]);
  expect(countriesIn("Mars/Olympus_Mons")).toEqual([]);
});
