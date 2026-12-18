import type { Trailer } from "./sources/types";

// YouTube video ids are 11 characters from this set. Upstream data goes into
// URLs on the phone, so anything else is dropped.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** A trailer for a YouTube video id, or null if the id isn't valid. */
export function youtubeTrailer(videoId: string | null | undefined): Trailer | null {
  if (!videoId || !YOUTUBE_ID.test(videoId)) return null;
  return {
    site: "youtube",
    videoId,
    // hqdefault exists for every public video.
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}
