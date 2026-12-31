const TMDB = "https://image.tmdb.org/t/p/w185/";
const ANILIST = "https://s4.anilist.co/file/anilistcdn/media/";

/**
 * The posters behind the opening message, from the services that also supply the
 * picks. In an order that mixes types and colours, because neighbours in this
 * list are neighbours on the card. No books: Open Library's covers can take
 * longer to load than anyone looks at the first card.
 */
const POSTERS = [
  `${ANILIST}anime/cover/medium/bx21-ELSYx3yMPcKM.jpg`, // ONE PIECE
  `${TMDB}63N9uy8nd9j7Eog2axPQ8lbr3Wj.jpg`, // Blade Runner
  `${ANILIST}manga/cover/medium/bx30021-FE6kmrfpuKyb.jpg`, // Death Note
  `${TMDB}uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg`, // La La Land
  `${TMDB}oJdVHUYrjdS2IqiNztVIP4GPB1p.jpg`, // Loki
  `${ANILIST}anime/cover/medium/bx47-4CR68arv452h.jpg`, // Akira
  `${TMDB}onTSipZ8R3bliBdKfPtsDuHTdlL.jpg`, // Home Alone
  `${ANILIST}manga/cover/medium/bx30051-5KJyPlO7z5F4.png`, // Slam Dunk
  `${TMDB}u68AjlvlutfEIcpmbYpKcdi09ut.jpg`, // Everything Everywhere All at Once
  `${TMDB}anFx9aTOOYqgS3v7x3R84Kz67ly.jpg`, // Breaking Bad
  `${ANILIST}anime/cover/medium/bx21507-6YUSbh2m0N1p.jpg`, // Mob Psycho 100
  `${TMDB}zT7Lhw3BhJbMkRqm9Zlx2YGMsY0.jpg`, // KPop Demon Hunters
  `${ANILIST}manga/cover/medium/bx136807-KNfQQTRD4HUK.jpg`, // Look Back
  `${TMDB}qhb1qOilapbapxWQn9jtRCMwXJF.jpg`, // Wonka
  `${ANILIST}anime/cover/medium/bx131518-RU7RoUmGb2sP.jpg`, // Dr. STONE New World
  `${TMDB}vkLzXddgUKH5VcpnYiRzpJFrZhz.jpg`, // Star Trek: The Next Generation
  `${TMDB}7BsvSuDQuoqhWmU2fL7W2GOcZHU.jpg`, // Green Book
  `${ANILIST}manga/cover/medium/bx30002-Cul4OeN7bYtn.jpg`, // Berserk
  `${TMDB}nrmXQ0zcZUL8jFLrakWc90IR8z9.jpg`, // Shutter Island
  `${TMDB}g6TidT7be954rrzPPBTIXkSmfXj.jpg`, // Phineas and Ferb
  `${ANILIST}anime/cover/medium/bx113717-9sNnN8WRgK15.jpg`, // Ranking of Kings
  `${TMDB}nzlv62aC0octS5AklAiWpXLX9Z0.jpg`, // Memento
  `${ANILIST}manga/cover/medium/bx74489-5HtDCFfut8Be.jpg`, // Land of the Lustrous
  `${TMDB}lA9CNSdo50iQPZ8A2fyVpMvJZAf.jpg`, // Twin Peaks
];

/** How many posters one collage uses. */
export const COLLAGE_SIZE = 15;

// Shares no divisor with the number of posters, so every start begins elsewhere.
const STEP = 7;

/** The posters for the given start of the app, counted from 0. */
export function collagePosters(start: number): string[] {
  return Array.from(
    { length: COLLAGE_SIZE },
    (_, index) => POSTERS[(start * STEP + index) % POSTERS.length]!
  );
}
