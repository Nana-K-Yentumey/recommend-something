# Running, testing and deploying

| Tool | Version | Used for |
|---|---|---|
| Node.js | 24 (CI and the Lambda runtime) | everything |
| npm | 11 | installs, scripts |
| AWS SAM CLI and AWS CLI | any current | deploying, and `npm run smoke` without `API_URL` |
| Expo Go for SDK 58 | from https://expo.dev/go | running the app on a phone |

The tests need no keys and no AWS account. Deploying the API needs a TMDB API read
access token and a Google Books API key. Open Library and AniList need no key, but
Open Library asks for a contact email, and allows 3 requests a second instead of 1
to apps that send one.

## API (`api/`)

```bash
cd api
npm ci
npm run typecheck   # tsc, strict
npm test            # Vitest
npm run build       # esbuild bundle to dist/, same settings as sam build
```

After changing how titles are scored, run `npm run eval`. It replays real film ratings
through the scoring code in about a minute, and downloads 6 MB the first time.
After changing how the app learns which types someone likes, run `npm run eval:types`,
which takes a few seconds. [api/eval/README.md](../api/eval/README.md) explains both
tests and their results.

### Deploy

The first deploy asks for the stack name, region and the `TmdbToken`,
`BooksApiKey` and `OpenLibraryContact` parameters, and saves the stack settings to
`samconfig.toml`, which is git-ignored.

```bash
sam build
sam deploy --guided
```

Later deploys can use `deploy.ps1`, which reads `TMDB_TOKEN`, `BOOKS_API_KEY`
and `OPEN_LIBRARY_CONTACT` from `api/.env.local` (git-ignored) and runs both
commands:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy.ps1
```

After each deploy, run the live smoke test. It asks the real API for each type,
checks that excluded titles stay out, lists the streaming services, and checks a
400 for a bad type and the CORS preflight. It reads the URL from `API_URL`, or from
the stack's `ApiUrl` output (stack `recommender-api` in `eu-west-1`, overridable
with `STACK_NAME` and `AWS_REGION`).

```bash
npm run smoke
```

### What the deploy key may do

Deploys use an access key of the IAM user `recommender-deployer`. Its only policy,
`recommender-api-deploy`, is a copy of [deploy-policy.json](../api/deploy-policy.json).
The key can change what this project already has in AWS, and only through a deploy:

| It can | It can't |
|---|---|
| deploy the stack `recommender-api` | create or delete a stack |
| in a deploy, change the function, its address, the alarm, the dashboard and the alert topic | change those directly, or delete the function or its logs |
| upload code to its own folder in SAM's bucket | download or delete uploads, or use other buckets |
| cap the function at 0 requests in an emergency, and lift that cap | raise AWS's limits for the account |
| send the alerts to an email address | send them anywhere else |
| read the logs, metrics, alarms, budget and free-tier use | use Cost Explorer or `GetMetricData`, which cost money |
| give the function its own role | touch users, roles or policies, so it can't give itself more rights |

Someone who gets hold of the key could still replace or stop the API, run code there
that costs money, and read the keys that the function holds.

**If AWS refuses a deploy** with `not authorized to perform`, it puts the last version
back, and the API keeps running. This happens when a change needs something new, such as
another AWS service, or changes the function's role. After a change to the role, the stack
can get stuck in `UPDATE_ROLLBACK_FAILED`. The key can free it again:

```bash
aws cloudformation continue-update-rollback --region eu-west-1 --stack-name recommender-api --resources-to-skip RecommendFunctionRole
```

Only the account's root user can change the rights:

1. Add the action from the message to `deploy-policy.json`.
2. Sign in at https://console.aws.amazon.com/ with "Sign in using root user email".
3. Open IAM, "Policies", `recommender-api-deploy`, "Permissions", "Edit", "JSON". Paste
   the whole file there, then choose "Next" and "Save changes". AWS can take a few
   minutes to apply it.

For something bigger, such as setting up the API from nothing, give the user all rights
for a moment: IAM, "Users", `recommender-deployer`, "Add permissions", "Attach policies
directly", `AdministratorAccess`. Remove it right after the deploy.

**If the key gets out,** sign in as root, open IAM, "Users", and replace the user, not
only the key. Sign-ins that someone made with the key can last 36 hours, and AWS doesn't
say that they end with it.

1. Deactivate the key under `recommender-deployer`, "Security credentials", and delete
   the user.
2. Create a user with the same name and no console access. Attach the policy
   `recommender-api-deploy`, create an access key, and enter it with `aws configure`.
3. Replace every key in `api/.env.local`, because the function's settings show them.
4. Give `s3_prefix` in `samconfig.toml` a new ending, such as `recommender-api/2`.
   Otherwise AWS may keep code that someone swapped.
5. Deploy and run the smoke test. If AWS refuses every request, someone may have capped
   the function at 0 requests. A deploy doesn't undo that, but this does, with the name
   of `RecommendFunction` from the stack's resources:

```bash
aws lambda delete-function-concurrency --region eu-west-1 --function-name <name>
```

### Dashboard and alerts

Each deploy also makes a CloudWatch dashboard, at the stack's `DashboardUrl`
output: requests, speed and failures, and picks by type and source.

To get an email when at least 5 requests fail within 15 minutes, add `ALERT_EMAIL`
to `api/.env.local`, deploy, and click the link AWS sends to that address.

Without that click AWS deletes the sign-up after 48 hours, and the alarm reaches
nobody. Deploying again doesn't bring it back. This sends a new link, with the ARN of
`AlertTopic` from the stack's resources:

```bash
aws sns subscribe --topic-arn <ARN> --protocol email --notification-endpoint <address>
```

## App (`app/`)

[app/README.md](../app/README.md) has the steps for running it and building it for Android. Checks
(on a fresh clone, run `npx expo start` once first so it generates
`expo-env.d.ts`, which `tsc` needs):

```bash
cd app
npm ci
npx tsc --noEmit
npx expo lint
npm test            # Jest
```

## CI

[ci.yml](../.github/workflows/ci.yml) runs on every push to `main` and every pull
request: API typecheck, tests and build; app typecheck, lint and tests. It has no
secrets or AWS access, so the smoke test stays a manual step after deploys.

## Web demo

[web-demo.yml](../.github/workflows/web-demo.yml) builds the app for the web and
publishes it at https://nana-k-yentumey.github.io/unbored/. It runs when a push to
`main` changes `app/`, or by hand from the Actions tab. It needs two settings on
GitHub, made once:

1. Settings, Pages, Source: "GitHub Actions".
2. A repository variable `EXPO_PUBLIC_API_URL` with the API's Function URL. It is a
   variable and not a secret because the address is in the published page anyway.

A project page is served from `/<repository>/`. The workflow passes that path in
`WEB_BASE_PATH`, and `app/app.config.js` turns it into Expo's `baseUrl`. After
renaming the repository, run the workflow again. There is no `.nojekyll` file: Pages
only runs Jekyll on sites published from a branch, and this one is uploaded.

To build the same site into `app/dist/`:

```bash
cd app
WEB_BASE_PATH=/unbored npx expo export -p web
```

In PowerShell, run `$env:WEB_BASE_PATH = "/unbored"` first. In Git Bash on Windows,
put `MSYS_NO_PATHCONV=1` before it, or the path is rewritten.

## Layout

```
.github/workflows/
  ci.yml                     typecheck, test, build, lint
  web-demo.yml               publishes the web build on GitHub Pages
.easignore                   what an Android build leaves out of the upload
README.md                    what it is, and the main decisions
PLAN.md                      MVP roadmap, phase by phase
PRIVACY.md                   what leaves the phone, and why
LICENSE                      MIT, for the code
docs/
  architecture.md            how a pick is made, every decision, errors
  api.md                     the API's fields and status codes
  development.md             this page
  images/                    pictures in the README
  play-store/                the Google Play listing
    listing.md               texts and pictures, and where they go
    app-content.md           Data safety and the other declarations
design/
  DIRECTION.md               the look: layout, colour, type, motion
  RESEARCH.md                evidence for it, and the design tools compared
api/
  template.yaml              SAM: function, Function URL, dashboard, alarm
  package.json               scripts: test, typecheck, build, smoke, eval
  deploy-policy.json         what the AWS key for deploys may do
  deploy.ps1                 build and deploy with the keys from .env.local
  tsconfig.json
  vitest.config.ts           one setting, for the tests in eval/
  scripts/smoke.ts           live smoke test against the deployed API
  scripts/check-comics.ts    checks the comics list against Open Library
  eval/                      offline tests of how titles and types are picked
    README.md, chart.svg     its question, method, results and limits
    run.ts                   the settings, the bar and the comparison
    movielens.ts             downloads the ratings and reads them
    methods.ts               the ways to pick that are compared
    replay.ts                replays one person, and measures the picks
    types.ts                 learning types, on made-up people
    random.ts                seeded random numbers
    chart.ts                 draws chart.svg
    *.test.ts
  src/
    handler.ts               routing, fallback to another type, error boundary
    request.ts               request validation
    pick.ts                  the weighted draws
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
      subjects.ts            Open Library's subjects to canonical genres
      services.ts            names and search pages of streaming services
      comics.ts, comics.json our own list of comics
    *.test.ts, sources/*.test.ts
app/
  app.json                   Expo config (dark-only, Android icons, plugins)
  app.config.js              adds the web build's base path to it
  package.json
  tsconfig.json
  eas.json                   Android build profiles
  eslint.config.js
  jest.setup.js              stand-ins the app tests need
  README.md                  running the app
  AGENTS.md                  Expo's guidance file from the project template
  LICENSE                    Expo template licence
  .vscode/                   recommended extension and on-save actions
  assets/                    icons, splash, TMDB logo, posters of the opening card
  src/
    app/+html.tsx            the page around the web build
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
    lib/genre-weights.ts     how much each genre is liked, from saves and marks
    lib/type-weights.ts      how much each type is liked, from the last 100 titles
    lib/regions.ts           countries with streaming information
    lib/time-zones.ts        the time zones of those countries
    lib/column.ts            the app's width in a wide browser window
    lib/room.ts              how much height the home screen has
    lib/covers.ts            how each cover is cached
    lib/current.ts           opens the details screen for a title
    lib/links.ts             opens pages on top of the app, and services outside it
    lib/labels.ts            type label (manhwa, manhua) and meta line
    lib/credits.ts           attribution text
    lib/drag-click.ts        ignores the click a browser adds after a drag
    lib/haptics.ts           vibration on Android
    lib/theme.ts             design tokens: colours, spacing, radius, type
    **/*.test.ts(x)
```
