# Recommend Something: MVP plan

Goal: tap one button, get ONE movie, series, anime, manga, comic or book
matched to your taste, plus where to find it. Android on Google Play first.

Stack: Expo SDK 58 + Expo Router on the phone (AsyncStorage for saved titles
and ready picks; Zustand joins in Phase 4), one AWS Lambda (Node 24, Function URL, SAM + esbuild) holding the
API keys. Sources: TMDB (movies, series; JustWatch credit), AniList (anime,
manga, manhwa, manhua; ~30 req/min), Open Library (books, with ratings),
Google Books (fallback for books, and comic details; ~1,000 req/day reported,
not documented).

## In parallel, start now

- [ ] Create the Play Console account ($25, ID and device verification).
      Personal accounts must run a closed test with 12+ testers opted in for
      14 continuous days before applying for production
      (https://support.google.com/googleplay/android-developer/answer/14151465).

## Phase 1: Lock in the current state

- [x] Review fixes: card separator, JustWatch credit only for TMDB types,
      CORS, concurrency cap, Lambda timeout, dark-only UI, API URL check.
- [x] Deploy (`sam build`, `sam deploy`) and test on the phone in Expo Go.
      Concurrency cap is off: the account's Lambda quota is 10. Request a
      higher quota in Service Quotas, then deploy with `MaxConcurrency=5`.
- [x] Upgrade to SDK 58 (pulled forward from release readiness). Expo Go for SDK 58
      is installed from expo.dev/go, because the Play Store version was
      still on 57.
- [x] Delete unused Expo starter files and dependencies (clears the last lint
      error).
- [x] Add Vitest to `api/` with tests for genre mapping, `cleanText`,
      `formatLength`.

- [x] Live smoke test (`npm run smoke` in `api/`); run it after every
      deploy.
- [x] GitHub Actions CI: typecheck, test and build the API; typecheck and
      lint the app, on every push to main and every pull request.
- [x] Redeploy with the request validation and 504 timeout changes, rerun
      `npm run smoke`, and check a card on the phone.

Done when: lint, typecheck and tests pass, and the deployed API returns a card
on the phone.

## Phase 2: Books and comics

`comic` means Western and European comics and graphic novels, recommended
as a series from volume 1. Korean and Chinese comics stay under `manga`
(AniList), labelled by country. Comics come from a curated list because no
usable Western comics source has a reliable quality signal: Metron needs
one account per app user, Comic Vine is non-commercial only, and Open
Library's subject tags are unreliable.

- [x] Manhwa label: return AniList's `countryOfOrigin` and show MANHWA or
      MANHUA on the card instead of MANGA. Can ship first.
- [x] Create a Google Books API key (anonymous requests get 429) and add it
      as a `NoEcho` SAM parameter, like `TmdbToken`.
- [ ] Trial with the key: retest `q=dune`; check ISBN lookups for about 30
      comic series return large covers and synopses; check whether a country
      parameter fixes region-specific buy links (the Lambda runs in
      eu-west-1); measure how often ratings are present. If ISBN lookups
      fail, rethink the comic source before building it.
- [x] Move `cleanText` to a shared module for Google's HTML synopses.
- [x] Source for `book` behind the `fetchPool`/`hydrate` interface. Changed
      from Google Books to Open Library with Google Books as the fallback,
      because few Google results have ratings.
- [x] Deploy the book source with `BooksApiKey` and rerun `npm run smoke`.
- [ ] Give Open Library a contact in the User-Agent
      (`api/src/sources/books.ts`): it allows identified apps more requests.
      Needs an address that can be public.
- [ ] Google Books client shared by books and comics (split it out of
      `books.ts` when comics need it).
- [ ] Comic seed list (`api/src/sources/comics.json`, 150 to 300 series):
      title, creators, year, canonical genres, ISBN-13 of volume 1. Start
      from award winners (Eisner, Harvey) and well-known classics.
- [ ] Comic source: `fetchPool` filters the seed by genre with no network
      call; `hydrate` looks up the ISBN on Google Books for cover, synopsis,
      buy, preview and Google Books links.
- [ ] Tests that every seed entry has a valid ISBN-13 checksum, known
      canonical genres and a unique id; manual `npm run check-comics` that
      flags seed entries Google Books no longer resolves or that lack a cover.
- [x] Keep two picks ready on the phone, so a tap doesn't wait for the API
      (`app/src/lib/ready-picks.ts`).
- [ ] In-memory cache per source (a few minutes) to protect AniList and
      Books quotas.
- [ ] Pick pages within the real page count (TMDB `total_pages`, AniList
      `pageInfo.lastPage`) to remove the page-1 bias.
- [x] Books in the app: "View on Google Books" link and Google attribution on
      the card, details and About screens, per the Google Books branding
      guidelines.
- [ ] Add `comic` to the app's types, with its link labels, and to
      `QUICK_TYPES` in `ready-picks.ts` if it is fast.

Done when: `book` and `comic` each return an item with cover, synopsis and a
link to its source; a comic is always volume 1 of its series; and "any" can
land on all six types.

## Phase 3: UI redesign

Can start while Phase 2's API work is under way; must be finished before
Phase 4 builds new screens, so those screens use the new components from
the start. Store-facing polish (icon, splash, skeletons) stays in Phase 6.

Target look: [design/DIRECTION.md](design/DIRECTION.md), from a reference
screenshot kept locally in `design/references/` (git-ignored). One
full-height card over a blurred poster, a type pill, a large title, and
three round buttons: `details`, `trailer` (only when there is one) and
`save`.

- [x] Collect reference images and write down the visual direction.
- [x] Design tokens in `app/src/lib/theme.ts`: colour palette, type scale,
      spacing, corner radius, translucent surfaces.
- [x] Decide on a component library or stay with React Native primitives.
      Any library must work in Expo Go until the development build in
      Phase 6. Decided: React Native primitives, `expo-image` blur for the
      backdrop, `expo-symbols` icons, `react-native-webview` for trailers.
- [x] Shared components: type pill, round icon button with label, floating
      action button, full-height card.
- [x] API: optional `trailer` on `MediaItem` (site, video id, thumbnail),
      from TMDB `videos` in the existing details call and AniList's
      `trailer` field. Prefer an official trailer, then a teaser; none for
      manga, comics and books. Tests for the choice.
- [x] Home screen: the card and the floating "another one" button; "I'm
      bored" prompt before the first pick.
- [x] Details screen: full synopsis, genres, rating, length, every link
      grouped by stream, rent, buy or read, the source link and its
      attribution.
- [x] Trailer: plays in YouTube's own player (embedded, not downloaded).
- [x] Save: bookmark button stores the item on the phone (AsyncStorage);
      Saved screen lists and removes them. Pulled forward from Phase 5.
- [x] Restyle the About screen to match.

Done when: every screen uses the tokens and shared components, with no
one-off colours or sizes left in screen files; the card renders correctly
for all six types on the phone; a trailer plays when the title has one;
and saved titles survive an app restart.

## Phase 4: Taste profile

- [ ] First-run screen: pick types and 3 to 5 canonical genres.
- [ ] Profile in Zustand + AsyncStorage; settings screen to edit it. Editing
      it drops the ready picks.
- [ ] API accepts `types: MediaType[]`; app sends the profile with each
      request. Lambda stays stateless; no accounts, no database.

Done when: choosing only anime + Mecha gives only Mecha anime, and choices
survive an app restart.

## Phase 5: Feedback, scoring, no repeats

- [ ] Card feedback: Like, Not for me, Seen it, in the Phase 3 card style.
      Each adjusts local genre weights.
- [ ] App sends the last ~200 shown IDs; API excludes them from the pool. The
      ready picks count as shown, or two could repeat.
- [ ] API scores pool items by genre match, rating and popularity percentile,
      then picks at random among the top few.
Done when: 30 taps in a row give no repeats, and results lean toward liked
genres.

## Phase 6: Release readiness

- [ ] Move to a development build.
- [ ] Real app name, slug, scheme, icon and splash.
- [ ] Privacy policy and Play Data safety form. The app has no accounts, but it
      does send data to our API: the region and the requested type today, the
      taste profile (Phase 4) and shown IDs (Phase 5) later.
- [ ] Decide how long a saved Google Books title may be kept: its terms limit
      storage to the response's cache header, and saved titles have no expiry.
- [ ] Clearer error states, loading skeletons, accessibility labels.
- [ ] EAS build (AAB) to the internal testing track.

Done when: a clean install from internal testing works and Play Console shows
no blocking issues.

## Phase 7: Closed test and production

- [ ] Start the closed test once Phase 5 passes (12+ testers, 14 days).
      Phase 6 polish can ship to testers during the test.
- [ ] Collect feedback; summarize it for the production application.
- [ ] Apply for production access and release.

Done when: the app is live on Google Play.

## Out of scope for the MVP

- Accounts, sync, a backend database (only needed for multi-device profiles).
- iOS (after Android ships; same codebase).
- DynamoDB cache (only if the in-memory cache isn't enough for rate limits).
- A separate `webtoon` type (manhwa stays under `manga` until users ask).
- Single comic issues and story arcs (would need a source like Metron).
