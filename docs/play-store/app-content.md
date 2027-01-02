# App content for Google Play

The answers for **Monitor and improve > Policy and programs > App content** in Play
Console, each with its reason and where to check it. They match
[PRIVACY.md](../../PRIVACY.md) and the code, both before and after requests go through
Amazon CloudFront, the server's fixed address. Google's pages were read on January 2,
2027, so the console may word a question differently.

| Declaration | Answer |
|---|---|
| Privacy policy | `https://github.com/Nana-K-Yentumey/unbored/blob/main/PRIVACY.md` |
| [Data safety](#data-safety) | Two types of data are collected, one of them only ephemerally, and none are shared |
| [Content rating](#content-rating) | A questionnaire. The facts for it are below |
| [Target audience](#target-audience) | 18 and over |
| [Ads](#ads) | No |
| [Sign-in details](https://support.google.com/googleplay/android-developer/answer/9859455) | Nothing is restricted, because there is no sign-in |
| [Advertising ID](https://support.google.com/googleplay/android-developer/answer/6048248) | No. Neither the app nor its libraries ask for the permission that it needs |
| [Financial features](https://support.google.com/googleplay/android-developer/answer/13849271) | None |
| [Health](https://support.google.com/googleplay/android-developer/answer/14738291) | None |
| [Government app](https://support.google.com/googleplay/android-developer/answer/9514050) | No |

Google wants the privacy policy [inside the app](https://support.google.com/googleplay/android-developer/answer/10144311)
as well. The app links to it on the "About and credits" screen, under "Your data"
([about.tsx](../../app/src/app/about.tsx)).

## Data safety

Google calls data "collected" as soon as it leaves the phone, even if nobody keeps it.
Its [help page](https://support.google.com/googleplay/android-developer/answer/10787469)
has all the definitions used here.

### Data collection and security

| Question | Answer | Why |
|---|---|---|
| Does the app collect or share any of the listed data types? | Yes | To find a title, the app sends what the person likes and their country |
| Is all of it encrypted in transit? | Yes | The app calls our server at an `https://` address |
| Is there a way to ask for deletion? | Yes | The server's logs are deleted after 14 days ([template.yaml](../../api/template.yaml), `RetentionInDays`). Google accepts automatic deletion within 90 days |
| Can people create an account? | No | There are no accounts |

### Data types

Tick these two and nothing else:

| Data type | What it is here | Where to check it |
|---|---|---|
| Location > **Approximate location** | The country. It comes from the phone's time zone or language, or from the person's own choice. The app never asks for access to the location | `phoneRegion` in [taste.ts](../../app/src/lib/taste.ts) |
| App activity > **Other actions** | The chosen types, genres and streaming services, how much each genre and type seems to be liked, and the ids of up to 500 titles to leave out | `buildRequest` in [ready-picks.ts](../../app/src/lib/ready-picks.ts) |

### Data usage and handling

| Question | Approximate location | Other actions |
|---|---|---|
| Collected, shared or both? | Collected | Collected |
| Processed ephemerally? | No | Yes |
| Required, or can people choose? | Required | Required |
| Purposes | App functionality, Analytics | App functionality, Personalisation |

- **App functionality:** the country decides which streaming services are shown. The
  other choices decide what can come up.
- **Personalisation:** liked genres and types come up more often.
- **Required:** the app sends both whenever it fetches a title, and there is no switch
  for it.
- **Ephemeral** and **Analytics:** see the next section. Google Play doesn't show data
  that is only processed ephemerally, so the store page lists the location alone.

### Where another answer is possible

- **Ephemeral.** Google means kept in memory only, and no longer than the request needs.
  The server doesn't store requests, and its log never holds the genres, streaming
  services or country, not even when one fails ([handler.ts](../../api/src/handler.ts)).
  Two things remain. The log has the type of each title, which the server draws from the
  chosen ones. And a search stays in memory to answer the next ones faster, for about 10
  minutes ([cache.ts](../../api/src/cache.ts)). Neither says who asked, so this is a
  reading of the rule, not a quote. The stricter answer is "No".
- **Analytics, and a location that isn't ephemeral.** The app has no analytics library.
  But once requests go through CloudFront, it shows totals, such as requests per country.
- **No "App interactions".** That is about taps, visits and screens, and the app doesn't
  send any. For choices and likes, Google names "Other actions".
- **Nothing shared.** AWS runs the server for us, which Google calls a service provider.
  TMDB, AniList, Open Library and Google Books get questions from our server that can't
  be tied to a person. Trailers, links and "Share" only start with a tap.
- **Posters.** They load straight from the services that host them. Those see the phone's
  IP address and which picture it asks for, as with any picture on the web. The app tells
  them nothing else.
- **IP address.** Recent requests are counted by address, so that nobody can flood the
  server ([limiter.ts](../../api/src/limiter.ts)). The address isn't stored or logged, and
  only CloudFront's totals per country are worked out from it.
- **Trailers.** Google counts what a web page inside the app collects if the app controls
  the page's code. This player is YouTube's own, and the app only tells it its own id and
  which video to play ([player.tsx](../../app/src/components/player.tsx)). Google's page
  doesn't mention YouTube's player, so this is a reading of the rule, not a quote.

## Content rating

The questionnaire asks for an email address and a category first. Google
[describes it](https://support.google.com/googleplay/android-developer/answer/9859655),
but doesn't publish the questions. These facts should answer them. If one could go either
way, take the stricter answer.

| Topic | Fact |
|---|---|
| Kind of app | Not a game, and not for social contact |
| Violence, fear, sex, strong language, drugs | The app has none of its own. The posters, descriptions and trailers of real titles can show or mention them, for example in horror or crime |
| Erotic titles | Filtered out for movies and series ([tmdb.ts](../../api/src/sources/tmdb.ts)) and for anime and manga ([anilist.ts](../../api/src/sources/anilist.ts)). Most books come from Open Library without such a filter ([books.ts](../../api/src/sources/books.ts)), so an erotic novel could come up |
| Contact between people, content by users | None. "Share" passes a title on to another app that the person chooses |
| Sharing the location with other people | No |
| Gambling, or buying things in the app | Neither. Links can lead to services that cost money |

## Target audience

Only "18 and over". The app has no age filter, so titles for adults can come up, and
PRIVACY.md says that it isn't aimed at children. Younger groups can bring in
[Google's rules for families](https://support.google.com/googleplay/android-developer/answer/9867159).

Google can reject an app for adults whose listing looks made for children. This one shows
no children and no cartoon characters. "Restrict Minor Access" can stay off. It is
optional here, and would hide the app from everyone under 18.

## Ads

No. The app shows no ads of its own and has no library for them
([package.json](../../app/package.json)). YouTube
[may show one](https://support.google.com/youtube/answer/132596) in its player before a
trailer. [Google's examples](https://support.google.com/googleplay/android-developer/answer/9859455)
for "Yes" are ad libraries, ads that look like content, and banners for one's own apps.

## When to check these answers again

- The app sends something new (`buildRequest`).
- The server logs something new ([handler.ts](../../api/src/handler.ts)).
- The app gets a new library ([package.json](../../app/package.json)).

PRIVACY.md has to change at the same time.
