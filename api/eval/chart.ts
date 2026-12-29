// Draws the results as an SVG image, so that the chart always matches the numbers.
import { estimate, type Result } from "./replay.ts";

const WIDTH = 760;
const HEIGHT = 470;
const PLOT = { left: 44, right: 736, top: 84, bottom: 400 };
// The shares of picks marked along the bottom and up the side.
const SAME_FILMS_TICKS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
const LIKED_TICKS = [0.7, 0.74, 0.78, 0.82, 0.86];

const BLUE = "#257de0";
const GREY = "#8a8a8a";
const QUIET = 'fill="#666666"';
const BOLD = 'font-weight="600"';
const ENDS_HERE = 'text-anchor="end"';
const CENTERED = 'text-anchor="middle"';
// A white edge around text, which keeps it readable over a line.
const WHITE_EDGE = 'stroke="#ffffff" stroke-width="4" paint-order="stroke"';

/** Turns a share of picks into a place between two edges of the plot. */
function scale(ticks: number[], from: number, to: number): (share: number) => number {
  const first = ticks[0]!;
  const last = ticks.at(-1)!;
  return (share) => Math.round(from + ((share - first) / (last - first)) * (to - from));
}
const across = scale(SAME_FILMS_TICKS, PLOT.left, PLOT.right);
const up = scale(LIKED_TICKS, PLOT.bottom, PLOT.top);

const placeOf = (result: Result) => ({
  x: across(result.mostShownShare),
  y: up(estimate(result.liked).mean),
});

const percent = (share: number) => `${Math.round(100 * share)}%`;

const text = (x: number, y: number, content: string, ...attributes: string[]) =>
  `<text x="${x}" y="${y}" ${attributes.join(" ")}>${content}</text>`;

const level = (liked: number, attributes: string) =>
  `<path d="M${PLOT.left} ${up(liked)}H${PLOT.right}" ${attributes}/>`;

function dot(result: Result, radius: number, color: string): string {
  const { x, y } = placeOf(result);
  const ring = 'stroke="#ffffff" stroke-width="2"';
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" ${ring}/>`;
}

/** Names a dot and gives its variety, this far from its center. */
function label(result: Result, name: string, right: number, down: number): string[] {
  const { x, y } = placeOf(result);
  const attributes = right < 0 ? [WHITE_EDGE, ENDS_HERE] : [WHITE_EDGE];
  const genres = `${estimate(result.genres).mean.toFixed(1)} genres in 30 picks`;
  return [
    text(x + right, y + down, name, BOLD, ...attributes),
    text(x + right, y + down + 16, genres, QUIET, ...attributes),
  ];
}

export interface ChartData {
  /** The app's lottery as ratings count more and more, starting with the app as it is. */
  lotteries: Result[];
  /** The lottery that was chosen. */
  chosen: Result;
  random: Result;
  highestScore: Result;
  thompson: Result;
  /** The share of liked picks that would make a method worth changing the app for. */
  bar: number;
}

export function drawChart(data: ChartData): string {
  const { lotteries, chosen, random, highestScore, thompson, bar } = data;
  const line = lotteries.map(placeOf).map(({ x, y }) => `${x},${y}`);
  const title = "Counting ratings more finds more liked films, but more of the same ones";
  const bottomTitle = "Picks that went to the same 50 films (further right is less varied)";
  const barName = "Bar for changing the app: 3 more liked in every 100";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}"`,
    ` font-family="system-ui, sans-serif" font-size="13" fill="#191919">`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#ffffff"/>`,
    text(16, 30, title, BOLD, 'font-size="17"'),
    text(16, 58, "Picks people liked (4 or 5 stars)", QUIET),
    text(PLOT.right, PLOT.bottom + 48, bottomTitle, QUIET, ENDS_HERE),
    ...LIKED_TICKS.flatMap((share) => [
      level(share, 'stroke="#e7e7e7"'),
      text(PLOT.left - 8, up(share) + 4, percent(share), QUIET, ENDS_HERE),
    ]),
    ...SAME_FILMS_TICKS.map((share) =>
      text(across(share), PLOT.bottom + 22, percent(share), QUIET, CENTERED)
    ),
    level(bar, 'stroke="#666666" stroke-dasharray="4 4"'),
    text(PLOT.right, up(bar) + 18, barName, QUIET, ENDS_HERE),
    `<polyline points="${line.join(" ")}" fill="none" stroke="${BLUE}" stroke-width="2"/>`,
    ...lotteries.map((lottery) => dot(lottery, 5, BLUE)),
    dot(chosen, 9, BLUE),
    ...[random, highestScore, thompson].map((method) => dot(method, 6, GREY)),
    ...label(random, "Random", 12, 14),
    ...label(lotteries[0]!, "The app now", 12, 6),
    ...label(chosen, "Ratings count more", -14, -14),
    ...label(lotteries.at(-1)!, "Ratings count far more", -12, -18),
    ...label(thompson, "Thompson sampling", 12, -10),
    ...label(highestScore, "Highest score", 12, 26),
    "</svg>\n",
  ].join("\n");
}
