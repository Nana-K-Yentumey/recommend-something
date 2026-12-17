# Visual direction

Taken from one reference screenshot: Pillowtalk's iOS home screen, found on
Mobbin. It is kept locally in `design/references/` and is git-ignored,
because it is another app's screenshot. The elements below are adapted to
this app's job: show one recommendation and help you decide on it.

## What the reference does, and what we take from it

| Reference | In this app |
|---|---|
| One large rounded card fills most of the screen | The recommendation is one full-height card with large corner radius |
| Soft, blurred colour wash as the card background | The poster, blurred, fills the card; the sharp poster sits on top. Colours come from the title, not a fixed accent |
| Small translucent pill at the top left with an icon and a label | Type pill: icon plus `movie`, `series`, `anime`, `manga`, `manhwa`, `comic` or `book` |
| Small greeting line above a very large heading | Meta line (`2013 · 8.4 · 25 episodes`) above the title in a large heading |
| Row of three circular translucent buttons with lowercase labels; the middle one larger | `details`, `trailer`, `save`; trailer is the large middle button. With no trailer, `details` and `save` stay as a pair |
| Off-white floating round button at the bottom right | "Another one": the main action after the first pick |
| Next card peeking below the current one | Room to add swipe-for-next later; not in the first pass |
| Bottom tab bar with icon and lowercase label | `discover`, `saved`, `profile`, added as those screens exist (saved and profile come with the taste profile phase) |

## Tokens to define

- **Background:** near-black, with the card as the only large surface.
- **Translucent surfaces:** white at low opacity for pills and the circle
  buttons, so the blurred poster shows through.
- **Floating action:** off-white with a dark icon.
- **Text:** white for headings, white at reduced opacity for secondary
  lines and button labels.
- **Type:** one geometric sans in two weights. A very large title size, a
  mid size for the meta line and small labels. Labels and pills in
  lowercase.
- **Shape:** large radius for the card, full radius for pills and buttons.

## Screens

- **Home:** the card plus the floating "another one" button. Before the
  first pick, the card shows the prompt and the button reads "I'm bored".
- **Details:** opened from `details`. Full synopsis, genres, rating, length,
  every where-to-find-it link grouped by stream, rent, buy or read, the
  source link, and the attribution that source requires.
- **Trailer:** opened from `trailer`, using YouTube's own player.
- **Saved:** list of bookmarked titles; comes with local storage in the
  taste profile phase.
