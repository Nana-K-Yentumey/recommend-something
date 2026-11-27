# Recommend Something: MVP plan

Goal: tap one button, get ONE movie, series, anime, manga or book matched to
your taste, plus where to find it. Android on Google Play first.

Stack: Expo SDK 57 (58 from Phase 5) + Expo Router, Zustand + AsyncStorage on
the phone, one AWS Lambda (Node 24, Function URL, SAM + esbuild) holding the
API keys. Sources: TMDB (movies, series; JustWatch credit), AniList (anime,
manga; ~30 req/min), Google Books (~1,000 req/day).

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
- [x] Upgrade to SDK 58 (pulled forward from Phase 5). Expo Go for SDK 58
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

Done when: lint, typecheck and tests pass, and the deployed API returns a card
on the phone.

## Phase 2: Books

- [ ] Retest Google Books with `q=dune`.
- [ ] Google Books source behind the `fetchPool`/`hydrate` interface.
- [ ] In-memory pool cache per source (a few minutes) to protect AniList and
      Books quotas.
- [ ] Pick pages within the real page count (TMDB `total_pages`, AniList
      `pageInfo.lastPage`) to remove the page-1 bias.
- [ ] Google Books credit on the About screen.

Done when: `book` returns a book with cover, synopsis and a buy or preview
link, and "any" can land on all five types.

## Phase 3: Taste profile

- [ ] First-run screen: pick types and 3 to 5 canonical genres.
- [ ] Profile in Zustand + AsyncStorage; settings screen to edit it.
- [ ] API accepts `types: MediaType[]`; app sends the profile with each
      request. Lambda stays stateless; no accounts, no database.

Done when: choosing only anime + Mecha gives only Mecha anime, and choices
survive an app restart.

## Phase 4: Feedback, scoring, no repeats

- [ ] Card buttons: Like, Not for me, Seen it. Each adjusts local genre
      weights.
- [ ] App sends the last ~200 shown IDs; API excludes them from the pool.
- [ ] API scores pool items by genre match, rating and popularity percentile,
      then picks at random among the top few.
- [ ] "Saved for later" list.

Done when: 30 taps in a row give no repeats, and results lean toward liked
genres.

## Phase 5: Release readiness

- [ ] Move to a development build.
- [ ] Real app name, slug, scheme, icon and splash.
- [ ] Privacy policy and Play Data safety form (app collects nothing).
- [ ] Clearer error states, loading skeletons, accessibility labels.
- [ ] EAS build (AAB) to the internal testing track.

Done when: a clean install from internal testing works and Play Console shows
no blocking issues.

## Phase 6: Closed test and production

- [ ] Start the closed test once Phase 4 passes (12+ testers, 14 days).
      Phase 5 polish can ship to testers during the test.
- [ ] Collect feedback; summarize it for the production application.
- [ ] Apply for production access and release.

Done when: the app is live on Google Play.

## Out of scope for the MVP

- Accounts, sync, a backend database (only needed for multi-device profiles).
- iOS (after Android ships; same codebase).
- DynamoDB cache (only if the in-memory cache isn't enough for rate limits).
