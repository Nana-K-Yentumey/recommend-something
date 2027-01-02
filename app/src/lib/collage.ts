// The posters behind the opening message. They are only decoration, so all of them are old
// and in the public domain: `assets/posters/README.md` says where each is from and why it is
// free. They are packed into the app, so they show at once and without a connection.

/** For the spots that people see first: bright film posters, because dark ones look muddy there. */
const TOP_POSTERS: number[] = [
  // In an order that keeps similar colours apart on the card.
  require("../../assets/posters/the-lost-world.webp"),
  require("../../assets/posters/robin-hood.webp"),
  require("../../assets/posters/the-sea-hawk.webp"),
  require("../../assets/posters/ben-hur.webp"),
  require("../../assets/posters/the-return-of-sherlock-holmes.webp"),
  require("../../assets/posters/the-three-musketeers.webp"),
  require("../../assets/posters/les-vampires.webp"),
  require("../../assets/posters/faust.webp"),
  require("../../assets/posters/the-gorilla.webp"),
  require("../../assets/posters/the-cat-and-the-canary.webp"),
  require("../../assets/posters/the-cabinet-of-dr-caligari.webp"),
];

/** For the other spots: books, comics, prints and darker film posters, light and dark in turn. */
const OTHER_POSTERS: number[] = [
  require("../../assets/posters/the-yellow-book.webp"),
  require("../../assets/posters/the-phantom-of-the-opera.webp"),
  require("../../assets/posters/the-great-wave.webp"),
  require("../../assets/posters/max-und-moritz.webp"),
  require("../../assets/posters/le-chat-noir.webp"),
  require("../../assets/posters/treasure-island.webp"),
  require("../../assets/posters/red-fuji.webp"),
  require("../../assets/posters/fantomas.webp"),
  require("../../assets/posters/the-wonderful-wizard-of-oz.webp"),
  require("../../assets/posters/gertie-the-dinosaur.webp"),
  require("../../assets/posters/ozma-of-oz.webp"),
  require("../../assets/posters/around-the-world-in-eighty-days.webp"),
  require("../../assets/posters/little-nemo.webp"),
];

/** How many posters one collage uses. */
export const COLLAGE_SIZE = 15;

/**
 * The spots that show first, as `poster-collage.tsx` lays them out: the top of each
 * column, and the start of the top row.
 */
export const TOP_SPOTS: ReadonlySet<number> = new Set([0, 3, 5, 6, 13]);

/**
 * The posters for the given start of the app, counted from 0. Each list goes on where
 * the last start stopped. Its length shares no divisor with the number of spots that it
 * fills, so the starts take turns beginning at every one of its posters.
 */
export function collagePosters(start: number): number[] {
  let top = start * TOP_SPOTS.size;
  let other = start * (COLLAGE_SIZE - TOP_SPOTS.size);
  return Array.from({ length: COLLAGE_SIZE }, (_, spot) =>
    TOP_SPOTS.has(spot)
      ? TOP_POSTERS[top++ % TOP_POSTERS.length]!
      : OTHER_POSTERS[other++ % OTHER_POSTERS.length]!
  );
}
