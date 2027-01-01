# Testing the recommender on real ratings

**The question.** Unbored picks by lottery: titles with better ratings and liked
genres get better odds. Would another way find more titles people like, without
showing everyone the same few?

**The answer.** Yes: the same lottery, with ratings counting for more. In a replay of
real ratings, 77 of every 100 picks were liked instead of 72, and just as many genres
came up. The price is some repetition: the 50 films shown most got 32% of everyone's
picks, up from 21%. The app now picks that way.

## How the test works

The app has no tracking, so nobody knows which of its picks were liked. The test
uses [MovieLens 1M](https://grouplens.org/datasets/movielens/1m/) instead: a
million star ratings of films by 6,040 people. Each person is replayed as if they
were using the app:

1. Offer 20 films that this person rated and hasn't been shown yet.
2. Let a method pick one. It sees what the app would see: the genres, the average
   rating and how many people rated it.
3. Look up the stars this person really gave it. 4 or 5 is a like, 1 or 2 is "not
   for me", and 3 says nothing.
4. The method learns from that and picks again, 30 times in all.

| Method | How it picks |
|---|---|
| Random | Any film, all equally likely |
| The app before, learning off | The app's lottery as it was, without what it learned about genres |
| The app before | The lottery as it was: the odds grew with the rating squared |
| The app now | The app's real code, `pickItem` from the API and `genreWeights` from the app: the same lottery, with the rating raised to a higher power |
| Highest score | Always the film with the best odds in the lottery as it was, with no draw |
| Thompson sampling | Tallies likes and dislikes for each genre, guesses from that how much each is liked, and takes the film that would be best if the guesses were right. A short tally makes for wild guesses, so it keeps trying genres it knows little about |

What keeps it fair:

- **No peeking.** A film's rating is the average of everyone else's stars. With
  this person's own stars in it, it would give away part of the answer.
- **Enough films.** Only people with 100 or more to offer take part. With 30, every
  method would end up picking them all, and they would tie. As in the app, a film
  needs a rating of 7 out of 10 or more from enough people, here 50.
- **Settings chosen on other people.** Half of the people are used to choose how
  much ratings count. The results come from the other half.
- **The same luck every time.** The random numbers are seeded, so every run gives
  the same results. The margins of error are 95% ones.
- **A bar set in advance.** Changing the app takes at least 3 more likes in every
  100 picks, beyond the margin of error, with at least 80% as many genres.

The app used to square a title's rating. The test raises that power in steps, from 2
to 64, and chooses the first one that clears the bar: 12 for the app's lottery, and 2
for Thompson sampling. Going further would keep finding more liked films, but more of
the same ones for everyone.

## Results

![Chart of the results. As ratings count more, the app's lottery finds more liked films, but more picks go to the same 50 films. The app now is above the bar. Thompson sampling and the highest score are liked more, but give over half of all picks to the same 50 films.](chart.svg)

On 1,013 people who had no part in choosing the settings:

| Method | Liked, in 100 picks | Against the app before | Genres in 30 picks | Picks from the same 50 films |
|---|---|---|---|---|
| Random | 70.7 | −1.7 ± 0.3 | 13.8 | 17% |
| The app before, learning off | 72.0 | −0.3 ± 0.2 | 13.9 | 21% |
| The app before | 72.3 | | 13.4 | 21% |
| **The app now** | **77.1** | **+4.7 ± 0.4** | **13.5** | **32%** |
| Highest score | 81.4 | +9.0 ± 0.6 | 9.4 | 58% |
| Thompson sampling | 81.5 | +9.1 ± 0.6 | 12.3 | 57% |

- **Ratings deserved to count for more.** With ratings to the power 12 instead of 2,
  the app's lottery found 4.7 more liked films in every 100 picks, and as many
  genres. A film rated 8.5 is then 10 times as likely to be picked as one rated 7,
  instead of 1.5 times.
- **The highest score misses the bar.** It keeps only 70% of the genres.
- **Thompson sampling clears the bar, but at a price.** Of about 1,100 films, the same
  50 got 57% of everyone's picks. The app's own lottery does better for that price:
  at the power 64 it repeats films just as much, and 83.4 picks in 100 were liked.
- **Learning genres added little:** 0.3 likes in every 100 picks. The limits below say
  why this test can't settle what learning is worth.

The result held when only 5 stars counted as a like (+6.4), when people reacted to
only 3 picks in 10 (+4.6) and with 60 films to choose from instead of 20 (+4.9).

The bar doesn't mention the share of picks from the same 50 films. That measure was
added while choosing settings, before the results, because counting genres can't show
that everyone gets the same famous films.

## What changed in the app

The odds now grow with the rating to the power 12 for movies, series, anime and manga
([pick.ts](../src/pick.ts)). Books and comics still use 2, because some of their
ratings come from only a few people. The test covers films alone, so using its result
for series, anime and manga is a judgement: their ratings rest on many votes too.

The change is on the server, so every version of the app gets it, and the phone sends
nothing new.

## Learning types

The replay has only films, so it says nothing about how often each of the six types
should come up. The app learns that too ([type-weights.ts](../../app/src/lib/type-weights.ts)),
and a simulation helped choose its numbers. It runs the app's real code on made-up
people, for 100 picks each, a thousand times:

| Someone who | Liked before | Liked now | Most shown type |
|---|---|---|---|
| Only likes movies and series | 16% | 34% | 44% |
| Only likes manga | 10% | 34% | 53% |
| Would rather watch than read | 21% | 28% | 35% |
| Likes every type equally | 30% | 30% | 27% |
| Likes every type equally, but rarely saves | 5% | 5% | 26% |

"Liked" is the share of the last 50 picks. Before, every type had the same odds. The
last two rows check that luck alone doesn't push the app towards one type: with equal
odds, the most shown type had 21%.

The numbers were chosen by comparing a few formulas on these people. One that compared
plain shares of liked picks learned as fast, but gave 42% to a single type for the
person who rarely saves.

These people are invented, so this shows that the learning works as intended. It can't
show how real tastes differ.

## Limits

- **People rate films they chose to watch.** So even random picks do well, and the
  test can't tell how someone would take a film they would never have chosen. It
  also hides some of what learning is worth: people who dislike horror have mostly
  not watched any.
- **They had seen every film already.** In the app, a famous film is more likely to
  be one you have seen, so showing everyone the same films costs more than this
  test can measure.
- **Only films, up to the year 2000.** The app also picks series, anime, manga,
  comics and books, and gets its ratings from TMDB and other sources. The closer
  together those ratings are, the less this change does.
- **Only 30 picks each, by keen viewers.** Everyone in the test had rated 100 or more
  well-liked films, and 30 picks say little about learning over months.

## Run it

```bash
cd api
npm ci
npm run eval         # the replay, about a minute
npm run eval:types   # the simulation, a few seconds
```

The first run of the replay downloads the ratings (6 MB) to `api/eval/data/`. Git ignores that
folder, because the licence doesn't allow passing the data on. Each run of it prints
the results and redraws the chart.

## Credit

F. Maxwell Harper and Joseph A. Konstan. 2015. The MovieLens Datasets: History and
Context. ACM Transactions on Interactive Intelligent Systems 5, 4, Article 19.
https://doi.org/10.1145/2827872

GroupLens and the University of Minnesota have not endorsed this project. The data
is for research, and using it commercially needs
[their permission](https://files.grouplens.org/datasets/movielens/ml-1m-README.txt).
