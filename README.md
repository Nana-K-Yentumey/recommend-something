# Unbored

An app with one button: tap it and get one movie, series, anime, manga, comic or
book to try, with a poster, a synopsis, its rating and where to find it. Android
comes first; the same code runs on iOS.

- **No setup.** The first tap gives a pick. The taste tab can narrow picks to
  some types, genres and streaming services, but nothing there is required.
- **It learns, on your phone.** Saving a title, "seen it" and "not for me"
  change how often its genres come up. Titles you've marked never come back.
- **It's quick.** Two picks are kept ready, so a tap shows one at once.
- **No accounts, ads or tracking.** See [PRIVACY.md](PRIVACY.md).

The app (Expo, in `app/`) talks to one AWS Lambda (in `api/`), which picks a
title from TMDB, AniList, Open Library, Google Books or our own list of comics,
and keeps the API keys off the phone. [PLAN.md](PLAN.md) has what is done and
what is left before the Play Store.

## Prerequisites

| Tool | Version | Used for |
|---|---|---|
| Node.js | 24 (CI and the Lambda runtime) | everything |
| npm | 11 | installs, scripts |
| AWS SAM CLI and AWS CLI | any current | deploy, `npm run smoke` without `API_URL` |
| Expo Go for SDK 58 | from https://expo.dev/go | running the app on a phone |

A TMDB API read access token and a Google Books API key are needed to deploy the
API. Open Library and AniList need no key, but Open Library asks for a contact
email, and allows 3 requests a second instead of 1 to apps that send one.

## API (`api/`)

```bash
cd api
npm ci
npm run typecheck   # tsc, strict
npm test            # Vitest
npm run build       # esbuild bundle to dist/, same settings as sam build
```

Deploy with SAM. The first deploy asks for the stack name, region and the
`TmdbToken`, `BooksApiKey` and `OpenLibraryContact` parameters, and saves the stack settings to
`samconfig.toml`, which is git-ignored.

```bash
sam build
sam deploy --guided
```

Later deploys can use `deploy.ps1`, which reads `TMDB_TOKEN`, `BOOKS_API_KEY`
and `OPEN_LIBRARY_CONTACT` from `api/.env.local` (git-ignored) and runs both commands:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy.ps1
```

To get an email when at least 5 requests fail within 15 minutes, add
`ALERT_EMAIL` to `api/.env.local`, deploy, and click the link AWS sends to that
address. The deploy also makes a CloudWatch dashboard, at the stack's
`DashboardUrl` output: requests, speed and failures, and picks by type and
source.

After each deploy, run the live smoke test. It asks the real API
for each type, checks that excluded titles stay out, lists the streaming
services, and checks a 400 for a bad type and the CORS preflight. It reads the
URL from `API_URL`, or from the stack's `ApiUrl` output (stack
`recommender-api` in `eu-west-1`, overridable with `STACK_NAME` and
`AWS_REGION`).

```bash
npm run smoke
```

## App (`app/`)

See [app/README.md](app/README.md) for running it in Expo Go. Checks (on a
fresh clone, run `npx expo start` once first so it generates
`expo-env.d.ts`, which `tsc` needs):

```bash
cd app
npm ci
npx tsc --noEmit
npx expo lint
npm test            # Jest
```

## CI

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push to
`main` and every pull request: API typecheck, tests and build; app typecheck,
lint and tests. It has no secrets or AWS access, so the smoke test stays a manual
step after deploys.

## API contract

`POST /recommend` with a JSON object body. Every field is optional.

| Field | Values | When invalid |
|---|---|---|
| `types` | list of `movie`, `series`, `anime`, `manga`, `comic`, `book`; one is picked at random (default all) | 400 `Invalid type` |
| `type` | one of those or `any`; from before `types`, which wins | 400 `Invalid type` |
| `region` | two-letter country code, used for where-to-watch links | falls back to `US` |
| `genres` | canonical names from `api/src/genres.ts`; the pick has one of them, unless its type has no such genre | unknown names dropped |
| `weights` | how much each genre is liked, 0.25 to 2, where 1 is neutral | unknown names dropped, numbers clamped |
| `exclude` | ids of titles never to return | first 500 kept |
| `services` | TMDB provider ids; movies and series must be on one of them in the region | others dropped, first 30 kept |

Responses:

| Status | Meaning |
|---|---|
| 200 | one `MediaItem` (`api/src/sources/types.ts`) |
| 400 | body isn't JSON, isn't an object, or has an unknown type |
| 404 | any other method or path |
| 413 | body over 64 KB |
| 429 | more than 60 requests in a minute from one address |
| 503 | the sources tried failed or had nothing left |
| 504 | a source call timed out |

The type is the contract, so a bad value is rejected. The other fields only
narrow the pick, so bad values are dropped instead of failing the request.

`GET /services?region=GB` lists up to 24 streaming services in a region as
`{ "services": [{ "id", "name", "logoUrl" }] }`, the best known first.

## Design decisions

- **One Lambda behind a Function URL.** There are two routes, so API Gateway
  would add cost and config without adding anything. The Function URL is
  public (`AuthType: NONE`) because the app has no accounts and so no
  credential to check. The TMDB token and the Google Books key are `NoEcho`
  stack parameters, passed to the function as environment variables, and never
  reach the app.
- **Sources behind one interface.** `Source` in `api/src/sources/types.ts`
  has `fetchPool` (cheap candidates) and `hydrate` (length and links for the
  one item picked). TMDB needs a second call for providers, so it hydrates
  only the pick; AniList returns everything in the pool query. `hydrate` can
  also reject a pick, and another is tried.
- **Books: Open Library first, Google Books as the fallback.** Open Library has
  ratings to filter on; few Google Books results do. Its search is slow (1 to
  4 s, sometimes more), so it gets 5 s before Google is asked, and the English
  title, cover and description are looked up only for the one book picked.
  Asking for editions in the search itself makes it 2 to 3 times slower.
- **Comics: our own list.** `api/src/sources/comics.json` holds 102 series and
  graphic novels, always volume 1 or complete, with synopses we wrote and
  covers from Open Library. No free source of Western comics has a signal of
  quality to filter on. It needs no network call, so it always works.
- **Weighted chance, not a ranking.** `api/src/pick.ts` draws at random, with
  better odds for higher ratings and liked genres. A ranking would show everyone
  the same few titles. Excluded titles are removed first, always.
- **Your choices are never dropped quietly.** When genres, services and hidden
  titles leave nothing, the API tries another page, then lower rating floors,
  then another of the chosen types, and then says so.
- **Another type when a source fails.** The first source is cut off 2.75 s before
  the deadline, so one that hangs doesn't cost the user the pick.
- **Candidates cached for 10 minutes.** `api/src/cache.ts` holds up to 3 pages
  for each search in the Lambda's memory. That is short and small on purpose:
  AniList forbids building a copy of its data, and Google's terms don't clearly
  allow caching, so Google results are never held. The app leaves out titles
  already shown, so one page can serve many picks.
- **Sequels are skipped where the source says so.** AniList links a title to the
  one before it. TMDB and Open Library don't in the calls we make.
- **Taste and history live on the phone.** `app/src/lib/stored.ts` is a small
  store, used for everything the app keeps. It never writes before it has read,
  so a slow or failed read can't wipe what was stored. Genre weights are worked
  out from the marks each time, so undoing a mark undoes its effect.
- **Two picks kept ready on the phone.** `app/src/lib/ready-picks.ts` fetches
  picks and their covers ahead of time, so a tap doesn't wait for the API. It
  keeps two: enough to hide a slow book, without spending data and requests on
  picks nobody sees. They are stored on the phone, so the first tap after a
  restart is quick too, and dropped after 7 days or when they no longer fit the taste.
  Google Books picks stay in memory only, because Google's terms limit how
  long its results can be kept; a saved Google book is stored as little more than
  its title and link. When nothing is ready, a type other than books
  is fetched, since books take several times longer.
- **Canonical genres.** `api/src/genres.ts` maps one genre list to each
  source's own names, so the app can offer the same genres for every type.
- **One time budget per request.** The handler sets a deadline 1 s before the
  Lambda's 10 s timeout, and every upstream call is cut short by it
  (`api/src/http.ts`). The API therefore always answers with its own 503 or
  504, and the app's 12 s timeout only fires if the network itself is slow.
- **Retries.** One retry on a network error, timeout or 5xx, if time is left.
  4xx (including 429) is never retried. After a 429, AniList isn't called again
  until the time it gives has passed.
- **Optional data degrades, it doesn't fail.** The TMDB
  details call and the Open Library lookups for a picked book are optional: if
  they fail, the item is returned without that data, and the failure is logged
  as a warning.
- **Abuse limits.** Each address gets 60 requests a minute, bodies are capped at
  64 KB, and logs are deleted after 14 days. The count is kept in each Lambda's
  own memory, so it blunts a flood rather than stopping one. CORS allows `GET`
  and `POST` from any origin, for the web build.
  The template has a `MaxConcurrency` parameter for a reserved-concurrency
  cap. It defaults to 0 (off) because this account's total Lambda quota is 10
  and Lambda won't reserve below that; the plan is to raise the quota and
  deploy with `MaxConcurrency=5` (PLAN.md, Phase 1). Until then, a flood of
  requests is limited by the account quota of 10 concurrent runs.

## Validation and error handling

- **Input validation** is in `api/src/request.ts`. It
  checks the body parses, then that it is an object, then each field.
- **Upstream responses** are mapped field by field in `toItem`
  (`api/src/sources/anilist.ts`), `openLibraryItem` and `googleItem`
  (`api/src/sources/books.ts`) and `fetchPool` (`api/src/sources/tmdb.ts`).
  Items without a poster or title are dropped, as are those without a synopsis
  (except from Open Library, whose descriptions come later) and AniList items
  with adult genres.
- **Logging boundary.** Upstream failures are caught once, in `handler`, and
  logged to CloudWatch with `console.error` with the cause and its kind
  (`timeout`, `upstream <status>`, `error`). An empty pool is a
  `console.warn`. The client gets only a status and a retry message.
- **One line per pick** is logged for the dashboard: the type, how it went,
  which source answered and how long it took. Never the title or who asked.
- **In the app,** `recommend` in `app/src/lib/api.ts` turns every failure
  into one of three kinds (`offline`, `rate_limited`, `server`) and checks the
  response body has the fields the card reads. The home screen shows the
  matching message over the card, which stays. A pick that fails to load ahead of time is only
  retried, since nobody is waiting for it. Everything read
  back from the phone go through the same check, and the trailer screen only plays a valid 11-character
  YouTube id, because its route can be opened by a deep link.

## Layout

```
.github/workflows/ci.yml     CI: typecheck, test, build, lint
PLAN.md                      MVP roadmap, phase by phase
PRIVACY.md                   what leaves the phone, and why
design/DIRECTION.md          the look: layout, colour, type, motion
design/RESEARCH.md           evidence for it, and the design tools compared
api/
  template.yaml              SAM: function, Function URL, CORS, timeout
  package.json               scripts: test, typecheck, build, smoke
  deploy.ps1                 build and deploy with the keys from .env.local
  tsconfig.json
  scripts/smoke.ts           live smoke test against the deployed API
  scripts/check-comics.ts    checks the comics list against Open Library
  src/
    handler.ts               routing, fallback to another type, error boundary
    request.ts               request validation
    pick.ts                  the weighted draw
    cache.ts                 candidate titles held for 10 minutes
    limiter.ts               requests per address
    http.ts                  fetchJson: deadline, timeout, one retry
    text.ts                  cleanText: source HTML to plain text
    trailers.ts              checks YouTube ids, builds the trailer
    genres.ts                canonical genres and per-source names
    sources/
      types.ts               MediaItem and the Source interface
      tmdb.ts                movies and series
      anilist.ts             anime and manga
      books.ts               books: Open Library, then Google Books
      comics.ts, comics.json our own list of comics
    *.test.ts, sources/*.test.ts
app/
  app.json                   Expo config (dark-only, Android icons, plugins)
  package.json
  tsconfig.json
  eslint.config.js
  README.md                  running the app
  AGENTS.md                  Expo's guidance file from the project template
  LICENSE                    Expo template licence
  .vscode/                   recommended extension and on-save actions
  assets/                    icons, splash, TMDB logo
  src/
    app/_layout.tsx          root stack, fonts, splash, keeps picks ready
    app/(tabs)/_layout.tsx   bottom tabs: discover, saved, taste
    app/(tabs)/index.tsx     home: the deck, marks, back, errors
    app/(tabs)/saved.tsx     saved titles and history
    app/(tabs)/taste.tsx     types, genres, streaming services, resets
    app/details.tsx          synopsis, genres and every where-to-find-it link
    app/region.tsx           country picker
    app/trailer.tsx          YouTube's embedded player
    app/about.tsx            credits and what the app does with data
    components/              deck, cards, buttons, chips, list rows, player
    lib/api.ts               API client, error messages, response checks
    lib/stored.ts            the store behind the next four
    lib/saved.ts, history.ts, taste.ts, ready-picks.ts
    lib/regions.ts           countries with streaming information
    lib/covers.ts            how each cover is cached
    lib/current.ts           opens the details screen for a title
    lib/links.ts             opens a web page in the in-app browser
    lib/labels.ts            type label (manhwa, manhua) and meta line
    lib/credits.ts           attribution text
    lib/haptics.ts           vibration on Android
    lib/theme.ts             design tokens: colours, spacing, radius, type
    **/*.test.ts(x)
```

## Credits

Movie and series data from [TMDB](https://www.themoviedb.org/) (this product
uses the TMDB API but is not endorsed or certified by TMDB), streaming
availability from JustWatch, anime and manga data from
[AniList](https://anilist.co/), and comic and book data from
[Open Library](https://openlibrary.org/) and
[Google Books](https://books.google.com/). The typeface is
[Gabarito](https://fonts.google.com/specimen/Gabarito) (SIL Open Font License).
