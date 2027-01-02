# How Unbored works

The [README](../README.md) has the short version. This page has the detail: what
happens to one request, why each part is the way it is, and what happens when
something fails. The API's fields and status codes are in [api.md](api.md).

## One pick, from start to finish

1. **The phone asks early.** `app/src/lib/ready-picks.ts` keeps two picks ready.
   When one is used, it asks for another. It sends the types, genres, region and
   services to pick from, how much each type and genre is liked, and up to 500
   ids of titles to leave out.
2. **The Lambda checks the request** (`api/src/request.ts`) and picks one of the
   types at random, liked ones more often.
3. **It gets candidates.** That type's source returns well-rated titles from a
   search (`fetchPool`), or from memory if the same search ran in the last 10
   minutes.
4. **It draws one** (`api/src/pick.ts`). Titles to leave out are removed first.
5. **It looks up the details of that one title** (`hydrate`): length, trailer and
   where to watch, or a book's English edition and description.
6. **The phone stores the pick** and loads its cover, so both are there when the
   next card is asked for.

## Decisions

### Server

- **One Lambda behind a Function URL.** There are two routes, so API Gateway
  would add cost and config without adding anything. The Function URL is
  public (`AuthType: NONE`) because the app has no accounts and so no
  credential to check. The TMDB token and the Google Books key are `NoEcho`
  stack parameters, passed to the function as environment variables, and never
  reach the app.
- **One time budget per request.** The handler sets a deadline 1 s before the
  Lambda's 10 s timeout, and every upstream call is cut short by it
  (`api/src/http.ts`). The API therefore always answers with its own 503 or
  504, and the app's 12 s timeout only fires if the network itself is slow.
- **Another type when a source fails.** The first source is cut off 2.75 s before
  the deadline, so one that hangs doesn't cost the user the pick.
- **Retries.** One retry on a network error, timeout or 5xx, if time is left.
  4xx (including 429) is never retried. After a 429, AniList isn't called again
  until the time it gives has passed.
- **Abuse limits.** Each address gets 300 requests a minute, bodies are capped at
  64 KB, and logs are deleted after 14 days. People on one Wi-Fi or mobile network
  often share an address: with 60 a minute, a simulated ten people on one network
  had a third of their requests refused. The count is kept in each Lambda's own
  memory, so it blunts a flood rather than stopping one. CORS allows `GET` and
  `POST` from any origin, for the web build.
- **How many people at once.** AWS lets this account run 10 requests at the same
  moment and refuses the rest, which also limits what a flood can cost. A request
  takes half a second on average, so about 40 people can take a card every 5 seconds
  before 1 in 100 requests is refused. The app loads picks ahead of time and tries a
  refused one again by itself. To grow, raise the account's quota and deploy with
  `MaxConcurrency=50`, which keeps a limit on the cost ([PLAN.md](../PLAN.md),
  Phase 1). It is 0 (off) until then, because Lambda sets nothing aside for one
  function while the whole account has only 10. After that, the sources' own limits
  come first, such as 3 requests a second for Open Library. Each Lambda keeps its own
  candidates in memory, so the next step would be a cache that they share.
- **A deploy key with few rights.** The AWS key for deploys is on a developer's computer
  and never expires. So it can only change what this project already has in AWS, and only
  through a deploy ([development.md](development.md#what-the-deploy-key-may-do)). AWS
  compares a deploy with the one before, not with what is really there, so it wouldn't
  undo a change made directly. The key can't make or change any role, because a new role
  is the usual way around such limits. AWS can also allow new roles up to a set limit,
  but the API has never needed a second one. The price is a visit with the root user when
  the project needs something new.

### Choosing a title

- **Weighted chance, not a ranking.** A ranking would show everyone the same few
  titles. Instead, each title's odds are its rating to a power, times how much its
  genres are liked on average, times up to 20% either way for popularity. If you've
  chosen favourite genres, the one to search for is drawn by the same weights. Books
  are always searched by genre, so theirs is drawn that way every time.
- **Ratings count most where many people rate.** The power is 12 for movies, series,
  anime and manga, so a title rated 8.5 is 10 times as likely to come up as one
  rated 7. [A test on real film ratings](../api/eval/README.md) chose it. Books and
  comics use 2, because some of their ratings come from only a few people.
- **Types follow what you save.** Over the last 100 titles, each type's saves and
  "Seen it" marks are compared with what it would have if all types were liked
  equally. A type's odds grow with the square of that, and stay between 0.2 and 4
  times normal, so none disappears. Here a skip counts: skip every manga and
  manga get rare. [A simulation](../api/eval/README.md#learning-types) chose the
  numbers. Two picks in a row are of different types, unless one is a clear
  favourite.
- **Genre weights with limits.** Every genre starts at 1. Saving a title adds 0.3
  to its genres, "seen it" adds 0.2, and "not for me" takes away 0.3. A weight
  stays between 0.25 and 2, so no genre disappears or takes over. Skipping
  changes no genre, because it doesn't say what was wrong with the title.
- **Titles you can watch now come first.** Movies and series are searched among those
  that stream in the region, with a subscription or free. Others come up only when
  that leaves nothing. Before this, 15 of 30 picks for Ghana had nowhere to watch
  them, and now none do. The price is that a film you could only rent hardly ever
  comes up.
- **Your choices are never dropped quietly.** When genres, services and hidden
  titles leave nothing, the API tries another page, then a lower rating floor,
  then titles that don't stream (unless you chose services), then another of the
  chosen types, and then says so.
- **Canonical genres.** `api/src/genres.ts` maps one genre list to each
  source's own names, so the app can offer the same genres for every type. Open
  Library has free-form subjects instead, up to a hundred for one book, so
  `api/src/sources/subjects.ts` counts which genres they name and keeps the top
  three. A book is passed over when the genre searched for isn't among them.
- **Sequels are skipped where the source says so.** AniList links a title to its
  prequel. It only counts when it was released first: Hunter x Hunter got one years
  later, and is still the place to start. TMDB lists the films of a series, so a
  film with an earlier part is passed over, unless it has at least 1.5 times the
  votes of every part before it. Those are the ones people watch on their own, such
  as The Dark Knight. About 1 in 5 popular films was a later part. Open Library
  numbers some of the books in a series, and only first ones are kept. That also
  loses a few that stand on their own, such as Murder on the Orient Express, and
  lets through later ones that have no number.

### Sources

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
- **Service buttons open the service.** TMDB says where a title streams, but links
  only to its own page about it. So `api/src/sources/services.ts` knows the search
  pages of 20 services, and a tap on `Netflix` opens Netflix, looking for the title.
  That is in its app if the phone has it and it takes the link, or else in the
  browser. Other services keep TMDB's page, and come after those that open. For 300
  popular titles in 12 countries, the first service was one that opens 83 to 100% of
  the time. The table also joins the plans of a service, which TMDB lists one by one
  (`Netflix Standard with Ads`), so each service is there once. A link to the title
  itself would be better, but Wikidata, the free source of those, refused after a
  handful of lookups.
- **Comics: our own list.** `api/src/sources/comics.json` holds 102 series and
  graphic novels, always volume 1 or complete, with synopses we wrote and
  covers from Open Library. No free source of Western comics has a signal of
  quality to filter on. It needs no network call, so it always works.
- **Candidates cached for 10 minutes.** `api/src/cache.ts` holds up to 3 pages
  for each search in the Lambda's memory. That is short and small on purpose:
  AniList forbids building a copy of its data, and Google's terms don't clearly
  allow caching, so Google results are never held. The app leaves out titles
  already shown, so one page can serve many picks.

### Phone

- **Taste and history live on the phone.** `app/src/lib/stored.ts` is a small
  store, used for everything the app keeps. It never writes before it has read,
  so a slow or failed read can't wipe what was stored. What is sent about genres
  and types is worked out from the marks each time, so undoing a mark undoes its
  effect.
- **Two picks kept ready.** `app/src/lib/ready-picks.ts` fetches picks and their
  covers ahead of time, so a tap doesn't wait for the API. It keeps two: enough
  to hide a slow book, without spending data and requests on picks nobody sees.
  They are stored on the phone, so the first tap after a restart is quick too,
  and dropped after 7 days or when they no longer fit the taste. Google Books
  picks stay in memory only, because Google's terms limit how long its results
  can be kept; a saved Google book is stored as little more than its title and
  link. When nothing is ready, a type other than books is fetched, since books
  take several times longer.
- **A button for every swipe.** The buttons on the card do what the swipes do, so
  the app works with one hand and with a screen reader.
- **The country comes from the phone's time zone.** What streams where depends on it.
  Android's own answer is the country of the phone's language, so a phone set to
  English (United States) was in the US wherever it was. The time zone needs no
  permission, and phones set it by themselves. `app/src/lib/time-zones.ts` knows the
  zones of the 139 countries with streaming information. For any other zone, the
  language's country still counts. GPS was left out: a permission to see someone's
  exact location is too much to ask for a country. Only the country's two letters are
  sent, and another one can be chosen on the taste tab.
- **The card only names a service that has the title in your country.** For movies and
  series, TMDB says which ones do, and a service you chose comes before the others.
  AniList knows that a service has an anime, but not in which countries, so those cards
  name none. The links are on the details screen.

The look of the app has its own page: [design/DIRECTION.md](../design/DIRECTION.md).

## When something fails

- **Bad input** is caught in `api/src/request.ts`. It checks that the body
  parses, then that it is an object, then each field.
- **Upstream responses** are mapped field by field in `toItem`
  (`api/src/sources/tmdb.ts` and `anilist.ts`) and in `openLibraryItem` and
  `googleItem` (`books.ts`). Items without a poster or title are dropped, as are
  those without a synopsis (except from Open Library, whose descriptions come
  later) and AniList items with adult genres.
- **Optional data degrades, it doesn't fail.** The TMDB calls for a picked title and
  the Open Library lookups for a picked book are optional: if they fail, the item is
  returned without that data, and the failure is logged as a warning.
- **Upstream failures** are caught once, in `handler`, and logged to CloudWatch
  with the cause and its kind (`timeout`, `upstream <status>`, `error`). A search
  that leaves nothing to pick from isn't a failure: only its line per pick says so,
  and the answer is a 404. The client gets only a status and a retry message.
- **In the app,** `recommend` in `app/src/lib/api.ts` turns every failure into one
  of three kinds (`offline`, `rate_limited`, `server`) and checks that the
  response has the fields the card reads. The home screen shows a message over
  the card, which stays. A pick that fails to load ahead of time is only retried,
  since nobody is waiting for it. Everything read back from the phone goes
  through the same check, and the trailer screen only plays a valid 11-character
  YouTube id, because its route can be opened by a deep link.

## Monitoring

- **One line per pick** is logged: the type, how it went, which source answered
  and how long it took. Never the title or who asked. No line, not even for a
  failure, holds the genres, streaming services or country of a request.
  [PRIVACY.md](../PRIVACY.md) lists everything the server logs.
- **A CloudWatch dashboard** shows requests, response times, picks by type and
  source, and attempts that gave nothing. It is part of the stack
  (`api/template.yaml`), so a new deployment has it from the start.
- **An email when at least 5 requests fail within 15 minutes.** It watches the
  Function URL's 5xx responses instead of Lambda's own error count. The handler
  turns upstream failures into a 503 or 504 itself, and Lambda counts those runs
  as a success. Someone who has seen everything on the services they chose gets a
  404, which doesn't count. Lambda never reports that there were no failures, so the
  alarm fills in zeros. Without them it ended 30 minutes late, and a new problem in
  that time sent no email.
