# Visual direction

Taken from one reference screenshot: Pillowtalk's iOS home screen, found on
Mobbin. It is kept locally in `design/references/` and is git-ignored,
because it is another app's screenshot. The elements below are adapted to
this app's job: show one recommendation and help you decide on it.
[RESEARCH.md](RESEARCH.md) has the evidence behind the rules, and the tools we
compared.

## What the reference does, and what we take from it

| Reference | In this app |
|---|---|
| One large rounded card fills most of the screen | The recommendation is one full-height card with large corner radius |
| Soft, blurred colour wash as the card background | The poster, blurred, fills the card; the sharp poster sits on top. Colours come from the title, not a fixed accent |
| Small translucent pill at the top left with an icon and a label | Type pill: `Movie`, `Series`, `Anime`, `Manga`, `Manhwa`, `Comic` or `Book`. Beside it, in off-white, the service that streams it: `On Netflix`. A tap opens the service |
| Small greeting line above a very large heading | Two genres and a meta line (`2013, rated 8.4, 25 episodes`) above the title in a large heading, and two lines of the synopsis below it |
| Row of three circular translucent buttons with lowercase labels; the middle one larger | `Seen it` and `Not for me` at the bottom of the card, `Skip` and `Save` at its sides, all the same size. The poster and title open the details, and `Trailer` is a pill at the top right |
| Off-white floating round button at the bottom right | `Pick one`, on the first card only. After that the buttons at the sides deal the next card |
| Next card peeking below the current one | The deck: the edges of the next two picks show under the card, in their own colours. Swiping left skips the front card and swiping right saves it. The buttons at the sides do the same, so swiping is never the only way |
| Bottom tab bar with icon and lowercase label | `Discover`, `Saved` (with history) and `Taste` |

## Tokens (`app/src/lib/theme.ts`)

- **Background:** near-black, with the card as the only large surface.
- **Colour:** comes only from the posters. The blurred poster is darkened just
  enough for white text to stay readable over a white one, and more towards
  the bottom, where the text is. The first card has the colour of the pick
  waiting behind it.
- **Translucent surfaces:** white at low opacity for the circle buttons, black
  for pills, so the blurred poster shows through.
- **Action:** off-white with a dark icon or text, also for whatever is switched on.
- **Text:** white for headings, white at reduced opacity for secondary
  lines and button labels.
- **Type:** Gabarito, a rounded geometric sans, in two weights. A very large title size, a
  mid size for the meta line and small labels. Every label
  starts with a capital and goes on in lowercase (`Not for me`), like a sentence.
  Genres keep their usual spelling (`Science Fiction`).
- **Room:** the poster keeps its place, and the text makes way. On a smaller phone the
  title is smaller, then the synopsis goes, then the genres. Larger text counts as
  less room, and so do the phone's own bars (`app/src/lib/room.ts`).
- **Shape:** large radius for the card, full radius for pills and buttons.
- **Motion:** one moment, the front card leaving. It follows the finger and
  tilts a little; let go past a quarter of the screen, or flick it, and it goes
  (300 ms). A button sends it off in 450 ms. The next card
  grows into place as it leaves. Everything that can be tapped gives
  when pressed (110 ms) and springs back slightly (260 ms), wide rows less than
  small buttons. Only opening the details from the card doesn't, because every
  swipe starts there. It is off when the phone asks for less motion.
- **Opening card:** a window of dark, frosted glass, with fifteen old posters moving
  behind it: films, comics, prints and books in the public domain, packed into the app
  (`app/assets/posters/README.md`). Bright film posters take the spots that show first,
  because dark pictures look muddy there, and each start shows other ones.
  The blur belongs to the glass and covers the whole scene, so the
  posters are never blurred one by one and the text always comes first. Android 11
  and older can't draw the frost and show clear glass. Two scenes take
  turns: three columns, or three rows, slide into place and keep drifting past
  each other. The middle one goes the other way. A poster only appears once it has
  loaded. It stops on other tabs, and stands still with reduced motion.
- **Side buttons:** skip at the left side of the card and save at the right. A tap
  does what a swipe that way does, and sends the card off to that side. They stay
  put while the card moves. The one swiped towards grows, and turns solid when
  letting go will do it; the other one fades. A tap fills it the same way. The
  poster keeps clear of them, so their captions stay readable. Saving without
  moving on is on the details screen.
- **Vibration:** one per tap, never the only sign that something happened.
- **Icon:** three fanned cards, the front one off-white.

## Screens

- **Home:** the chips `Anything`, `Watch` and `Read`, then the deck. Before the
  first pick the front card is the prompt, with one of ten short opening lines in
  turn, a different one at each start (`app/src/lib/opening.ts`), and the whole card is the button. A
  back arrow returns to the pick before; it says `Undo` when that also takes back
  a mark or a save. An error is a message over the card,
  which stays.
- **Details:** opened from the poster or title. Full synopsis, genres, rating,
  length, every where-to-find-it link grouped by stream, rent, buy or read, the
  source link, and the attribution that source requires.
- **Trailer:** opened from `Trailer`, using YouTube's own player.
- **Saved:** bookmarked titles, and history with an undo for each mark.
- **Taste:** three questions answered with chips: what you like, favourite
  genres, where you watch. Every tap is saved; there is no save button.
