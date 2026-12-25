import { expect, test } from "vitest";
import { cleanText } from "./text";

test("strips tags, decodes entities and collapses whitespace", () => {
  expect(cleanText("Tom &amp; Jerry<br><br>\n  say &quot;hi&quot; &#039;there&#039;&nbsp;<i>now</i>")).toBe(
    `Tom & Jerry say "hi" 'there' now`
  );
});

test("decodes the typographic entities AniList synopses use", () => {
  expect(cleanText("it&rsquo;s &ldquo;over&rdquo; &mdash; 1&ndash;2&hellip;")).toBe("it’s “over” — 1–2…");
});

test("decodes decimal and hex character references", () => {
  expect(cleanText("caf&#233; &#x2019;")).toBe("café ’");
});

test("leaves unknown entities and impossible code points alone", () => {
  expect(cleanText("&bogus; &constructor; &#99999999; &#0;")).toBe("&bogus; &constructor; &#99999999; &#0;");
});
