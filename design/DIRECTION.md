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
| Small translucent pill at the top left with an icon and a label | Type pill: icon plus `movie`, `series`, `anime`, `manga`, `manhwa`, `comic` or `book` |
| Small greeting line above a very large heading | Two genres (left out on short screens) and a meta line (`2013, rated 8.4, 25 episodes`) above the title in a large heading |
| Row of three circular translucent buttons with lowercase labels; the middle one larger | `save`, `seen it`, `not for me`: what you decide about the title. The poster and title open the details, and `trailer` is a pill at the top right |
| Off-white floating round button at the bottom right | The main action, in the same place before and after the first pick. The largest button, and labelled like the others: `pick one`, then `another` |
| Next card peeking below the current one | The deck: the edges of the next two picks show under the card, in their own colours. Swiping left skips the front card and swiping right saves it. The buttons do the same, so swiping is never the only way |
| Bottom tab bar with icon and lowercase label | `discover`, `saved` (with history) and `taste` |

## Tokens (`app/src/lib/theme.ts`)

- **Background:** near-black, with the card as the only large surface.
- **Colour:** comes only from the posters. The blurred poster is darkened just
  enough for white text to stay readable over a white one, and more towards
  the bottom, where the text is. The first card has the colour of the pick
  waiting behind it.
- **Translucent surfaces:** white at low opacity for the circle buttons, black
  for pills, so the blurred poster shows through.
- **Action:** off-white with a dark icon, also for whatever is switched on.
- **Text:** white for headings, white at reduced opacity for secondary
  lines and button labels.
- **Type:** Gabarito, a rounded geometric sans, in two weights. A very large title size, a
  mid size for the meta line and small labels. Labels and pills in
  lowercase.
- **Shape:** large radius for the card, full radius for pills and buttons.
- **Motion:** one moment, the front card leaving. It follows the finger and
  tilts a little; let go past a quarter of the screen, or flick it, and it goes
  (300 ms). A button sends it off in 450 ms. The next card
  grows into place as it leaves. Round buttons give a little when pressed;
  rows and chips only change colour. It is off when the phone asks for less motion.
- **Swipe hints:** a faint icon at each side of the card, skip on the left and
  save on the right, the same icons as on the buttons. They stay put while the
  card moves. The one swiped towards grows and gets a dark circle, and turns
  solid when letting go will do it; the other one fades. No words on the poster.
- **Vibration:** one per tap, never the only sign that something happened.
- **Icon:** three fanned cards, the front one off-white.

## Screens

- **Home:** the chips `anything`, `watch` and `read`, then the deck. Before the
  first pick the front card is the prompt, and the whole card is the button. A
  back arrow returns to the pick before; it says `undo` when that also takes back
  a mark. An error is a message over the card,
  which stays.
- **Details:** opened from the poster or title. Full synopsis, genres, rating,
  length, every where-to-find-it link grouped by stream, rent, buy or read, the
  source link, and the attribution that source requires.
- **Trailer:** opened from `trailer`, using YouTube's own player.
- **Saved:** bookmarked titles, and history with an undo for each mark.
- **Taste:** three questions answered with chips: what you like, favourite
  genres, where you watch. Every tap is saved; there is no save button.
