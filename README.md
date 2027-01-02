# Unbored

[![CI](https://github.com/Nana-K-Yentumey/unbored/actions/workflows/ci.yml/badge.svg)](https://github.com/Nana-K-Yentumey/unbored/actions/workflows/ci.yml)

Tap once and get one good thing to watch or read: a movie, series, anime, manga,
comic or book, with its rating and where to find it. It's for evenings that would
otherwise go to scrolling through everything.

**[Try it in your browser](https://nana-k-yentumey.github.io/unbored/)**: nothing to
install, no account. Swipe with a mouse or a finger.

<p align="center">
  <img src="docs/images/demo.webp" width="32%" alt="Posters sliding past behind the frosted opening card, tapping for a pick, swiping left to skip The Cameraman, then swiping right to save Frankenstein">
  <img src="docs/images/details.webp" width="32%" alt="The film Wings, with its synopsis and the services that stream it">
  <img src="docs/images/taste.webp" width="32%" alt="The taste screen, for choosing types, genres and streaming services">
</p>

<sub>Recorded from the app's web build. The demo sticks to old titles, whose artwork is
in the public domain in the US; the app picks from any year.</sub>

**Status:** the API is live on AWS, the web demo is published from `main`, and the app
runs on Android as its own install. It isn't in the Play Store yet. [PLAN.md](PLAN.md) has what is done and what is left.

## What it does

- **One title at a time.** Swipe left to skip and right to save, or use the buttons at
  the sides of the card. The card says what the title is about and which service
  streams it, and a tap opens that service. The details list every place to stream,
  rent, buy or read it.
- **It learns, on your phone.** Saving a title, "Seen it" and "Not for me" change how
  often its genres come up, and types you keep skipping get rare. Titles you've marked
  never come back.
- **No setup.** The first tap gives a pick. You can also limit picks to some types,
  genres or the streaming services you have.
- **No accounts, no tracking and no ads of its own.** Your list, history and taste are
  kept on the phone. See [PRIVACY.md](PRIVACY.md).

## How it works

```mermaid
flowchart LR
    subgraph phone["Phone: Expo, React Native"]
        direction TB
        taste[("Saved titles,<br>marks and taste")] --> ready["Two picks<br>kept ready"] --> deck["Cards to swipe"]
    end
    subgraph lambda["API: AWS Lambda, TypeScript"]
        direction TB
        pool["1. Get well-rated<br>candidates"] --> draw["2. Draw one<br>by lottery"] --> details["3. Look up<br>its details"]
    end
    subgraph sources["Sources"]
        direction LR
        tmdb["TMDB<br>movies, series"]
        anilist["AniList<br>anime, manga"]
        books["Open Library,<br>Google Books"]
        comics["Own list of<br>102 comics"]
    end
    phone <-- "sends liked types, genres<br>and titles to skip,<br>gets one title" --> lambda
    lambda <--> sources
    style phone fill:none,stroke:#8b949e
    style lambda fill:none,stroke:#8b949e
    style sources fill:none,stroke:#8b949e
```

The phone asks for one title, and says how much each type and genre is liked and which
titles to leave out. The API gets cheap candidates first, draws one, and only then does the
slower lookups, for that one title. It keeps the API keys off the phone and stores
nothing about who asked.

## Interesting problems

### Hiding a four-second wait

Books come from Open Library, whose search is slow. In a sample of 48 live picks, a
book took about 4 seconds and anything else about 1. So the phone keeps two picks
ready, covers included, and the next card shows at once. Two is enough to hide a slow
book. More would spend data on picks nobody sees.
([ready-picks.ts](app/src/lib/ready-picks.ts))

### Answering when a source hangs

Every request has one time budget. If the first source hasn't answered 2.75 seconds
before it runs out, the API gives up on it and tries another type of title, from a
different source where it can. Someone gets an anime instead of an error message.
([handler.ts](api/src/handler.ts), [http.ts](api/src/http.ts))

### Choosing by lottery, not by rank

Always showing the best match would give everyone the same few titles. Here, a better
rating and a better fit only raise a title's odds in a draw. The effect of likes and
dislikes is capped, so a few of them can't make a genre disappear or take over.

[A test on real ratings](api/eval/README.md) set how much the rating should count. In a
replay of 1,013 people's film ratings, the picks they liked went from 72 to 77 in every
100, with as many genres. The price is that the same films come up more often.
([pick.ts](api/src/pick.ts), [genre-weights.ts](app/src/lib/genre-weights.ts),
[type-weights.ts](app/src/lib/type-weights.ts))

### Catching failures that AWS counts as successes

When a source fails, the API answers with its own 503 or 504. Lambda sees a run that
finished normally, so its error count stays at zero. The alarm watches the responses
people got instead, and a dashboard shows speed and failures by source.
([template.yaml](api/template.yaml))

### Never losing what someone saved

Reading a phone's storage can be slow or fail. An app that writes before it has read
can replace a full list with an empty one. This one never writes first: changes made
early are applied again to the stored list once it has loaded.
([stored.ts](app/src/lib/stored.ts))

[docs/architecture.md](docs/architecture.md) has every decision, and what happens when
something fails.

## Built with

| Part | Choice | Why |
|---|---|---|
| App | Expo SDK 58, React Native, TypeScript | one codebase for Android, iOS and the web demo |
| Swiping | Reanimated, Gesture Handler | the card follows the finger without waiting for JavaScript |
| API | AWS Lambda with a Function URL, Node 24, TypeScript | free at this size, and two routes don't need API Gateway |
| Infrastructure | AWS SAM, CloudWatch | the function, dashboard and alarm are one template |
| Web demo | GitHub Actions, GitHub Pages | a static export of the same app, at no cost |
| Tests | Vitest, Jest, React Native Testing Library | over 200 tests, run with the type checks and lint on every pull request |

## Running and testing

The tests need Node 24, but no keys and no AWS account:

```bash
git clone https://github.com/Nana-K-Yentumey/unbored.git
cd unbored/api
npm ci
npm test
cd ../app
npm ci
npm test
```

To use the app on a phone, deploy the API to your own AWS account with a TMDB token
and a Google Books key, then start the app in Expo Go.
[docs/development.md](docs/development.md) has the steps.

## Limits and what's next

- **The picks were tested on films only.** The test can't tell how well series, anime,
  manga, comics and books fit. It also can't settle how much learning someone's genres
  helps, because people mostly rate films they chose to watch.
- **Someone who wants only books can still wait** about 4 seconds, if they swipe faster
  than books load.
- **iOS is untested.** The code is shared, but Android comes first.

## Documentation

| Page | What's in it |
|---|---|
| [docs/architecture.md](docs/architecture.md) | how a pick is made, every decision, errors, monitoring |
| [api/eval/README.md](api/eval/README.md) | how the picks were tested on real ratings: method, results, limits |
| [docs/api.md](docs/api.md) | the API's fields, answers and status codes |
| [docs/development.md](docs/development.md) | setup, tests, deploying, the folder layout |
| [docs/play-store/listing.md](docs/play-store/listing.md) | the Google Play listing, with its pictures and the answers on data safety |
| [design/DIRECTION.md](design/DIRECTION.md) | the look and motion, with the [research](design/RESEARCH.md) behind it |
| [PLAN.md](PLAN.md) | the roadmap, phase by phase |

## Credits

Movie and series data from [TMDB](https://www.themoviedb.org/) (this product
uses the TMDB API but is not endorsed or certified by TMDB), streaming
availability from JustWatch, anime and manga data from
[AniList](https://anilist.co/), and comic and book data from
[Open Library](https://openlibrary.org/) and
[Google Books](https://books.google.com/). The typeface is
[Gabarito](https://fonts.google.com/specimen/Gabarito) (SIL Open Font License). The
Frankenstein cover in the demo is from [Standard Ebooks](https://standardebooks.org/).
The posters behind the opening card are in the public domain, and
[each has its source](app/assets/posters/README.md).

## Licence

The code is under the [MIT licence](LICENSE). Titles, ratings and artwork belong to the
sources above and keep their own terms.
