/** Plays a YouTube video: the web version, which needs no web view. */
export function Player({ videoId }: { videoId: string }) {
  return (
    <iframe
      title="Trailer"
      src={`https://www.youtube-nocookie.com/embed/${videoId}?playsinline=1&autoplay=1&rel=0`}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
      style={{ border: 0, width: "100%", aspectRatio: "16 / 9" }}
    />
  );
}
