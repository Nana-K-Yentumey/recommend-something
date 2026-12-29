# Testing the recommender on real ratings

**The question.** Unbored picks by lottery: titles with better ratings and liked
genres get better odds. Would another way find more titles people like, without
showing everyone the same few?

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
| The app, learning off | The app's lottery, without what it learned about genres |
| The app now | The app's real code: `pickItem` from the API and `genreWeights` from the app |
| The app, ratings count more | The same lottery, with the rating raised to a higher power |
| Highest score | The film with the best odds, every time, with no draw |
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

Ratings count more in steps, and the first step that clears the bar is chosen.
Going further would keep finding more liked films, but more of the same ones for
everyone.

## Limits

- **People rate films they chose to watch.** So even random picks do well, and the
  test can't tell how someone would take a film they would never have chosen. It
  also hides some of what learning is worth: people who dislike horror have mostly
  not watched any.
- **They had seen every film already.** In the app, a famous film is more likely to
  be one you have seen, so showing everyone the same films costs more than this
  test can measure.
- **Only films, up to the year 2000.** The app also picks series, anime, manga,
  comics and books, and gets its ratings from TMDB and other sources.
- **Only 30 picks each.** That says little about learning over months.

## Run it

```bash
cd api
npm ci
npm run eval   # just over a minute
```

The first run downloads the ratings (6 MB) to `api/eval/data/`. Git ignores that
folder, because the licence doesn't allow passing the data on. Each run prints the
results and redraws the chart.

## Credit

F. Maxwell Harper and Joseph A. Konstan. 2015. The MovieLens Datasets: History and
Context. ACM Transactions on Interactive Intelligent Systems 5, 4, Article 19.
https://doi.org/10.1145/2827872

GroupLens and the University of Minnesota have not endorsed this project. The data
is for research, and using it commercially needs
[their permission](https://files.grouplens.org/datasets/movielens/ml-1m-README.txt).
