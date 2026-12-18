# Recommend Something

An Android app with one button: tap it and get one movie, series, anime or
manga to try, with a poster, synopsis, rating and where to stream, rent or buy
it. The app (Expo, in `app/`) calls one AWS Lambda (in `api/`), which picks a
random title from TMDB or AniList and keeps the TMDB token off the phone.
Books, comics, taste profiles and feedback are planned; see
[PLAN.md](PLAN.md).

## Prerequisites

| Tool | Version | Used for |
|---|---|---|
| Node.js | 24 (CI and the Lambda runtime) | everything |
| npm | 11 | installs, scripts |
| AWS SAM CLI and AWS CLI | any current | deploy, `npm run smoke` without `API_URL` |
| Expo Go for SDK 58 | from https://expo.dev/go | running the app on a phone |

A TMDB API read access token is needed to deploy the API.

## API (`api/`)

```bash
cd api
npm ci
npm run typecheck   # tsc, strict
npm test            # Vitest: 42 tests in 5 files
npm run build       # esbuild bundle to dist/, same settings as sam build
```

Deploy with SAM. The first deploy asks for the stack name, region and the
`TmdbToken` parameter and saves them to `samconfig.toml`, which is git-ignored.

```bash
sam build
sam deploy --guided
```

After each deploy, run the live smoke test. It posts each type to the real
API, checks a 400 for a bad type and checks the CORS preflight. It reads the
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
```

## CI

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push to
`main` and every pull request: API typecheck, tests and build; app typecheck
and lint. It has no secrets or AWS access, so the smoke test stays a manual
step after deploys.

## API contract

`POST /recommend` with a JSON object body. Every field is optional.

| Field | Values | When invalid |
|---|---|---|
| `type` | `movie`, `series`, `anime`, `manga`, `book`, `any` (default) | 400 `Invalid type` |
| `region` | two-letter country code, used for where-to-watch links | falls back to `US` |
| `genres` | canonical names from `api/src/genres.ts` | unknown names dropped, at most 5 kept |

Responses:

| Status | Meaning |
|---|---|
| 200 | one `MediaItem` (`api/src/sources/types.ts`) |
| 400 | body isn't JSON, isn't an object, has an unknown `type`, or asks for `book` (no source yet) |
| 404 | any other method or path |
| 503 | the source failed or returned nothing |
| 504 | a source call timed out |

`type` is the contract, so a bad value is rejected. `region` and `genres` only
narrow the pick, so bad values fall back instead of failing the request.

## Design decisions

- **One Lambda behind a Function URL.** There is one route, so API Gateway
  would add cost and config without adding anything. The Function URL is
  public (`AuthType: NONE`) because the app has no accounts and so no
  credential to check. The TMDB token is a `NoEcho` stack parameter, passed to
  the function as an environment variable, and never reaches the app.
- **Sources behind one interface.** `Source` in `api/src/sources/types.ts`
  has `fetchPool` (cheap candidates) and `hydrate` (length and links for the
  one item picked). TMDB needs a second call for providers, so it hydrates
  only the pick; AniList returns everything in the pool query. Adding Google
  Books means adding one more `Source`.
- **Canonical genres.** `api/src/genres.ts` maps one genre list to each
  source's own names, so the app can offer the same genres for every type.
- **One time budget per request.** The handler sets a deadline 1 s before the
  Lambda's 10 s timeout, and every upstream call is cut short by it
  (`api/src/http.ts`). The API therefore always answers with its own 503 or
  504, and the app's 12 s timeout only fires if the network itself is slow.
- **Retries.** One retry on a network error, timeout or 5xx, if time is left.
  4xx (including 429) is never retried, so AniList's rate limit (about 30
  requests a minute) isn't made worse.
- **Optional data degrades, it doesn't fail.** The TMDB genre list and the
  details call are optional: if they fail, the item is returned without the
  genre filter or links, and the failure is logged as a warning.
- **Abuse limits.** CORS allows `POST` from any origin, for the web build.
  The template has a `MaxConcurrency` parameter for a reserved-concurrency
  cap. It defaults to 0 (off) because this account's total Lambda quota is 10
  and Lambda won't reserve below that; the plan is to raise the quota and
  deploy with `MaxConcurrency=5` (PLAN.md, Phase 1). Until then, a flood of
  requests is limited by the account quota of 10 concurrent runs.

## Validation and error handling

- **Input validation** is in `parseRequest` in `api/src/handler.ts`. It
  checks the body parses, then that it is an object, then each field.
- **Upstream responses** are mapped field by field in `toItem`
  (`api/src/sources/anilist.ts`) and `fetchPool` (`api/src/sources/tmdb.ts`).
  Items without a synopsis, poster or title are dropped, and AniList items
  with adult genres are dropped.
- **Logging boundary.** Upstream failures are caught once, in `handler`, and
  logged to CloudWatch with `console.error` with the cause and its kind
  (`timeout`, `upstream <status>`, `error`). An empty pool is a
  `console.warn`. The client gets only a status and a retry message.
- **In the app,** `recommend` in `app/src/lib/api.ts` turns every failure
  into one of three kinds (`offline`, `rate_limited`, `server`) and checks the
  response body has the fields the card reads. The home screen shows the
  matching message. Saved titles read back from the phone go through the
  same check, and the trailer screen only plays a valid 11-character
  YouTube id, because its route can be opened by a deep link.

## Layout

```
.github/workflows/ci.yml     CI: typecheck, test, build, lint
PLAN.md                      MVP roadmap, phase by phase
design/DIRECTION.md          target look for the UI redesign (PLAN.md, Phase 3)
api/
  template.yaml              SAM: function, Function URL, CORS, timeout
  package.json               scripts: test, typecheck, build, smoke
  tsconfig.json
  scripts/smoke.ts           live smoke test against the deployed API
  src/
    handler.ts               routing, request validation, error boundary
    http.ts                  fetchJson: deadline, timeout, one retry
    genres.ts                canonical genres and per-source names
    sources/
      types.ts               MediaItem and the Source interface
      tmdb.ts                movies and series
      anilist.ts             anime and manga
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
    app/_layout.tsx          root stack, splash overlay, loads saved titles
    app/(tabs)/_layout.tsx   bottom tabs: discover, saved
    app/(tabs)/index.tsx     home: the recommendation card and "another one"
    app/(tabs)/saved.tsx     saved titles
    app/details.tsx          synopsis, genres and every where-to-find-it link
    app/trailer.tsx          YouTube's embedded player
    app/about.tsx            credits
    components/recommendation-card.tsx, round-button.tsx, type-pill.tsx,
      floating-action.tsx, icon.tsx
    components/animated-icon.tsx, animated-icon.web.tsx, animated-icon.module.css
    lib/api.ts               API client, error messages, response check
    lib/saved.ts             saved titles in AsyncStorage
    lib/current.ts           the title on the home screen, for the details route
    lib/labels.ts            type label (manhwa, manhua) and meta line
    lib/credits.ts           attribution text
    lib/theme.ts             design tokens: colours, spacing, radius, type
```

## Credits

Movie and series data from [TMDB](https://www.themoviedb.org/) (this product
uses the TMDB API but is not endorsed or certified by TMDB), streaming
availability from JustWatch, and anime and manga data from
[AniList](https://anilist.co/).
