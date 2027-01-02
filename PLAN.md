# Unbored: MVP plan

Goal: tap one button, get ONE movie, series, anime, manga, comic or book
matched to your taste, plus where to find it. Android on Google Play first.

Stack: Expo SDK 58 + Expo Router on the phone (AsyncStorage for
everything the user saves or chooses), one AWS Lambda (Node 24, Function URL, SAM + esbuild) holding the
API keys. Sources: TMDB (movies, series; JustWatch credit), AniList (anime,
manga, manhwa, manhua; ~30 req/min), Open Library (books, with ratings,
and comic covers), Google Books (fallback for books; ~1,000 req/day reported,
not documented), and our own list of comics.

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
      higher quota in Service Quotas as the root user, then deploy with
      `MaxConcurrency=50`.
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
- [x] Trial the comic sources with real series. Open Library matched 20 of 20
      with covers and ratings; Google Books had large covers for 13. So comics
      use Open Library, and no Google Books client is shared.
- [x] Move `cleanText` to a shared module for Google's HTML synopses.
- [x] Source for `book` behind the `fetchPool`/`hydrate` interface. Changed
      from Google Books to Open Library with Google Books as the fallback,
      because few Google results have ratings.
- [x] Deploy the book source with `BooksApiKey` and rerun `npm run smoke`.
- [x] Give Open Library a contact email in the User-Agent
      (`api/src/sources/books.ts`): it allows identified apps 3 requests a
      second instead of 1. It is a stack parameter read from `.env.local`, so
      the address stays out of this public repository.
- [x] Comic list (`api/src/sources/comics.json`): 102 series and graphic
      novels, each volume 1 or complete, with our own synopses and an Open
      Library work and cover checked by hand. Smaller than the 150 to 300
      first planned, because every entry is reviewed by eye; add more any time.
- [x] Comic source: picks from the list with no network call, so it can't fail
      and takes a few milliseconds.
- [x] Tests that every comic has canonical genres and a unique id, and a manual
      `npm run check-comics` that finds works or covers Open Library has lost.
- [x] Keep two picks ready on the phone, so a tap doesn't wait for the API
      (`app/src/lib/ready-picks.ts`). Tested on a phone.
- [x] In-memory cache of candidate titles (`api/src/cache.ts`): 10 minutes, up
      to 3 pages for each search, never Google Books data. No hit logging: it
      is only worth adding if a source starts limiting us.
- [x] Pick pages within the real page count, to remove the page-1 bias. AniList
      only reports it correctly for a page past the end, so it is learnt there.
- [x] Books in the app: "View on Google Books" link and Google attribution on
      the card, details and About screens, per the Google Books branding
      guidelines.
- [x] Deploy the Open Library contact and rerun `npm run smoke`.
- [x] AniList limit: on a 429, wait as long as `Retry-After` says. When any
      source fails, another of the user's types is served instead.
- [x] Type chips on the home screen: anything, watch (movie, series, anime)
      and read (manga, comic, book). Changing the chip drops ready picks of
      the wrong type.
- [x] "Search the web" link, built from the title and year, for titles with
      nowhere to stream, rent, buy or read.
- [x] Check anime and manga picks for adult titles: none in 92, in a run of 160
      picks of every type on December 26, 2026. Repeat every release.
- [x] Add `comic` to the app's types, as one of the quick ones.
- [x] Skip sequels and later seasons of anime and manga: they are no place to
      start. Now by release date, because a prequel made years later used to
      hide Jujutsu Kaisen, Hunter x Hunter and Dragon Ball.
- [x] Skip film sequels. This plan used to say that TMDB doesn't tell which films
      are sequels, but it lists the films of each series. About 1 in 5 popular
      films was a later part.
- [x] Give books their real genres, from their subjects on Open Library. A book
      used to carry only the genre that was searched for, so saving a Harry
      Potter labelled "Comedy" taught the app that someone likes comedy.
- [x] Skip later books of a series, where Open Library numbers them. In a
      sample of 826 well-rated books, 158 were later parts.
- [x] Fix the lookup of a book's English edition, which never worked: the
      request left out a field Open Library needs, so some books had a foreign
      title.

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
- [x] Service links open the service, looking for the title, instead of TMDB's
      page (`api/src/sources/services.ts`). Each service is listed once, not
      once for every plan and reseller.
- [x] Check on the phone that a tap on a service opens its app (January 1, 2027).
- [x] The card says more: two lines of the synopsis, and the first service that
      streams the title, which a tap opens. On small phones the synopsis makes way
      for the poster.
- [x] Judge the new card on the phone (January 1, 2027).
- [x] Trailer: plays in YouTube's own player (embedded, not downloaded).
- [x] Trailer picture on Android: the player had no height, so only the sound
      came through. Fixed and seen working on the phone on December 26, 2026.
- [x] Save: bookmark button stores the item on the phone (AsyncStorage);
      Saved screen lists and removes them. Pulled forward from Phase 5.
- [x] Restyle the About screen to match.
- [x] Second pass, with Phase 4: a deck of cards with the next picks' colours
      showing underneath, the front card tossed away by "another one", the
      Gabarito typeface, and colour from the poster kept visible.
- [x] Third pass, from [design/RESEARCH.md](design/RESEARCH.md): a visible
      label on the main button, genres on the card, a back arrow that says
      `undo` after a mark, a quicker card toss, buttons that give when pressed,
      one vibration per tap, and no two picks of one type in a row.
- [x] Judge that pass on the phone: the toss was too fast, and the cards should
      be swipeable (December 26, 2026).
- [x] Swiping: left skips, right saves and moves on, and `undo` takes that save
      back. The buttons stay, for one-handed use and screen readers. The next
      card is fully drawn underneath, and cards leave more slowly.
- [x] Judge the swiping and the new speed on the phone (December 26, 2026).
- [x] Swipe hints: quiet icons at the sides of the card that respond to the
      swipe, in place of the `skip` and `save` words on the poster.
- [x] Judge the hints on the phone (December 26, 2026).
- [x] Side buttons: the hints became the skip and save buttons, in place of
      `another` and `save` in the bottom row. Every button gives and springs back.
- [x] Labels and headings start with a capital, like a sentence.
- [x] Judge the side buttons and the press on the phone (December 30, 2026).
- [x] Opening message: the first card shows a different one of ten at each start,
      and none comes back before the others were shown.
- [x] Moving posters behind the opening message, in two scenes that take turns:
      columns sliding past each other, and rows doing the same. The card
      is frosted glass in front of them, and the posters themselves stay sharp. Both
      pause off screen and stand still when the phone asks for less motion.
- [x] Judge the opening messages and the posters on the phone, also for speed
      (January 1, 2027).
- [x] Old posters in the public domain behind the opening message, in place of
      modern ones that belong to studios and publishers. They are packed into the
      app, so they show at once and without a connection.

Done when: every screen uses the tokens and shared components, with no
one-off colours or sizes left in screen files; the card renders correctly
for all six types on the phone; a trailer plays when the title has one;
and saved titles survive an app restart.

## Phase 4: Taste profile

- [x] Taste tab: types, favourite genres, streaming services and region, saved
      as they are tapped, with a reset that asks first. It replaces the
      first-run screens: the first tap gives a pick with no questions, and
      everything here is optional. One list of genres covers all types, instead
      of at least 3 for each.
- [x] Types that have none of the chosen genres are left out, so choosing only
      Mecha gives only anime and manga.
- [x] "Where do you watch?": movies and series only from the chosen services.
      New, because picks on services you don't have are the most common
      complaint about similar apps. Needs `GET /services` in the API.
- [x] Region: the country of the phone's time zone, changeable in the taste tab.
      At first it was the country of the phone's language, which put every phone
      set to US English in the US. The list of countries is in the app
      (`app/src/lib/regions.ts`), so no `GET /regions`.
- [x] Movies and series that stream in the region come first, also without chosen
      services. In smaller markets, half the picks had nowhere to watch them.
- [x] Editing the taste drops ready picks that no longer fit.
- [x] API accepts `types`; the app sends the taste with each request. The
      Lambda stays stateless; no accounts, no database.
- [x] Keep the app's own small store (`app/src/lib/stored.ts`) instead of adding
      Zustand, whose storage add-on can lose a change made before it has read
      what is stored.

Cut: the favourites search. It needed a search of every source and a screen of
its own, and saving a title already does its job: a saved title's genres come up
more often.

Done when: choosing only anime + Mecha gives only Mecha anime, and choices
survive an app restart.

## Phase 5: Feedback, scoring, no repeats

- [x] Card feedback: "seen it" and "not for me". Each moves on to the next pick
      and adjusts genre weights, within limits so no genre disappears or takes
      over. No "starting it": save already covers it.
- [x] A back button for the pick before, which also undoes its mark.
- [x] History, next to saved titles: the last 100 picks, with an undo that makes
      a title available again and takes back its effect on the weights.
- [x] Titles marked seen or not for me never come back. Others stay away for
      the next 100 picks. The app sends up to 500 ids to leave out, and checks
      the answer itself.
- [x] API picks at random, weighted by rating, genre weights and a little by
      popularity (`api/src/pick.ts`). Simpler than the ranked score first
      planned: there is too little feedback per person to tune one.
- [x] When filtering leaves nothing: another page, then a lower rating floor,
      then titles that don't stream, then another type. Chosen genres, services
      and hidden titles are never dropped silently; the app says to choose fewer
      limits.
- [x] Tests for the scoring: excluded titles never return, a heavier genre wins
      more often, and the fallback runs.
- [x] Test the picks on real film ratings (`npm run eval` in `api/`), against a
      bar for changing the app that was set first. Ratings now count for more in
      picks of movies, series, anime and manga: in the test, 77 of every 100 picks
      were liked instead of 72, with as many genres. Thompson sampling cleared the
      bar too, but gave over half of all picks to the same 50 films. The method and
      its limits are in [api/eval/README.md](api/eval/README.md).

- [x] Learn which types someone likes (`app/src/lib/type-weights.ts`). Before, all
      six came up equally often, however often one was skipped. In a simulation,
      someone who only likes movies and series went from 16 liked picks in 100
      to 34.

Done when: 30 taps in a row give no repeats, and results lean toward liked
types and genres.

## Phase 6: Release readiness

- [x] Build setup: `expo-dev-client` and the profiles in `app/eas.json`.
- [x] First preview APK, which runs without Expo Go: built, installed and
      working on the phone on December 30, 2026. A second one, for testers, passed
      its check there on January 1, 2027.
- [ ] Development build, for working on the app without Expo Go.
- [x] App name, slug, scheme, icon and splash. Renamed from Recommend Something
      to Unbored on December 28, 2026, and the GitHub repo after it.
- [x] Android package ID: `com.nanakyentumey.unbored`. It can't change after the
      first Play upload.
- [x] Android's Google Drive backup is off, so what the privacy policy says
      stays on the phone does.
- [x] The app has no permission that it doesn't use. Expo's Android template adds
      drawing over other apps and, up to Android 12, storage, so both are blocked.
- [x] Privacy policy: [PRIVACY.md](PRIVACY.md).
- [x] Link the privacy policy on the app's About screen. Google wants it there as well
      as on the listing.
- [x] Play Data safety form, matching the privacy policy. Every answer, with its reason
      and where to check it, is in
      [docs/play-store/app-content.md](docs/play-store/app-content.md), together with
      the other declarations. They can be entered once there is a Play Console account.
- [x] Saved Google Books titles are stored as little more than a title and a
      link, because Google limits how long its results may be kept.
- [x] Errors keep the card on screen and say what to do; accessibility labels
      and announcements; 48 dp touch targets; haptics on Android. No loading
      skeleton: a pick is nearly always ready, and otherwise the last card stays.
- [x] API hardening: reject bodies over 64 KB, cap the ids to leave out, limit
      each address to 300 requests a minute, and delete logs after 14 days. It
      was 60 at first, which refused people who share a network.
- [x] The server's logs never hold the genres, streaming services or country of a
      request, not even when it fails. It needs a deploy.
- [x] The AWS key for deploys can only change this project's own parts, and only
      through a deploy (`api/deploy-policy.json`). Before, it controlled the whole
      AWS account.
- [x] App tests (`npm test` in `app/`), run by CI.
- [x] Update the build tools with known problems (`npm audit fix` in `app/`). On
      January 1, 2027, that cleared 21 of the 26 on GitHub's list, among them all
      11 rated high. The other 5, in `glob` and `minimatch`, wait for newer versions
      of Jest and Expo. None of these packages is in the Android app or web demo.
- [x] Monitoring: a CloudWatch dashboard and an email when requests fail. User
      counts and crashes come from Play Console. Nothing new is sent from the
      app; sharing what people save or skip was considered and left out.
- [x] The alert counts only real failures. In the soak test a small streaming
      service ran out of titles, and that set off a false alarm. It also took 45
      minutes to end instead of 15, and no other problem could send an email until
      then.
- [x] README for people new to the project: a recorded demo, how it works, the
      problems worth talking about and what isn't done, with the detail moved to
      [docs/](docs/).
- [x] Web demo, so anyone can try the app without installing Expo Go: mouse
      swipes, a phone-width column in wide windows, and a workflow that
      publishes the web build on GitHub Pages.
- [x] Switch the demo on: live since December 30, 2026, at
      https://nana-k-yentumey.github.io/unbored/, and tested there in Edge.
- [ ] Soak test: 50 taps on Wi-Fi and 50 on mobile data, with no crashes or
      repeats. Mobile data passed on January 1, 2027, with 56 titles in about a
      minute. Wi-Fi is open.
- [x] Play listing: icon, feature graphic, screenshots and descriptions are in
      [docs/play-store/listing.md](docs/play-store/listing.md), ready to upload. The
      email address that Play shows to everyone is still to be chosen.
- [ ] Compare the listing's screenshots with the app on the phone. They come from the
      web build.
- [ ] EAS build (AAB) to the internal testing track. Check that it targets
      Android 16 (API 36), which Play requires.

Done when: a clean install from internal testing works and Play Console shows
no blocking issues.

## Phase 7: Closed test and production

- [ ] Start the closed test once Phase 5 passes (12+ testers, 14 days;
      recruit 15 to 20, because some will leave).
      Phase 6 polish can ship to testers during the test.
- [ ] Collect feedback; summarize it for the production application.
- [ ] Apply for production access and release in stages, starting with a small
      share of users.
- [ ] In the first month, check the AWS budget, API errors and source quotas
      every week.

Done when: the app is live on Google Play.

## Out of scope for the MVP

- Accounts, sync, a backend database (only needed for multi-device profiles).
- iOS (after Android ships; same codebase).
- DynamoDB cache (only if the in-memory cache isn't enough for rate limits).
- A separate `webtoon` type (manhwa stays under `manga` until users ask).
- Single comic issues and story arcs (would need a source like Metron).
