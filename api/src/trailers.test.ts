import { expect, test } from "vitest";
import { youtubeTrailer } from "./trailers";

test("builds a YouTube trailer with its public thumbnail", () => {
  expect(youtubeTrailer("dQw4w9WgXcQ")).toEqual({
    site: "youtube",
    videoId: "dQw4w9WgXcQ",
    thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
  });
});

test("rejects ids that aren't 11 YouTube id characters", () => {
  for (const id of [null, undefined, "", "short", "dQw4w9WgXcQx", "dQw4w9WgX/Q", "a b c d e f"]) {
    expect(youtubeTrailer(id), String(id)).toBeNull();
  }
});
