# Privacy policy

Unbored, last updated January 1, 2027.

There are no accounts, no ads and no analytics in this app, and nothing it
sends says who you are. It never asks for access to anything on your phone, such
as your location, files or contacts.

## What stays on your phone

The titles you save, your history, what you marked as seen or not for you,
your taste (types, genres, streaming services and region), up to two picks
that are fetched ahead of time, and how many times the app was started, which is how
the first card knows what to show next. Uninstalling the app deletes all of it. The
taste tab can reset your taste and clear your history.

In the [web demo](https://nana-k-yentumey.github.io/unbored/), all of this is kept
in your browser instead. Clearing the site's data deletes it.

## What is sent to our server, and why

When the app fetches a pick, it sends:

- the types, genres and streaming services you chose, and your country, so the
  pick fits them. Unless you choose the country, the app goes by your phone's time
  zone or language, not by its location;
- how strongly you seem to like each genre and each type, worked out on your phone
  from what you saved, marked and skipped;
- the ids of up to 500 titles to leave out, so you don't get repeats.

The server uses these to choose one title and doesn't store them. For each
pick, it logs the type, whether one was found, which source it came from and how
long it took. When something goes wrong, it also logs what was being looked for:
the genres and streaming services, or the title whose details didn't load. The
logs never say who asked, and are deleted after 14 days. Like any web server, it
sees your IP address with each request. It counts requests by address, in memory only, to stop one device from flooding it. It
doesn't store or log the address.

## Other services the app contacts

- Posters load straight from the services that host them: TMDB, AniList,
  Open Library and Google Books. They see your IP address, as with any image
  on the web.
- Trailers play in YouTube's own player, using its privacy-enhanced mode.
  [Google's privacy policy](https://policies.google.com/privacy) applies.
- The web demo's pages are hosted on GitHub Pages, so GitHub sees the IP address
  of its visitors.
  [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)
  applies. The phone app only opens GitHub when you tap its link to this policy.
- Links open another website or app, and only when you tap them. A link to a
  streaming service, such as Netflix, searches it for the title, so the title is part
  of the address.

Our server gets title information from TMDB, AniList, Open Library and Google
Books. It sends them the type, genre, region and streaming services being
looked for, never your IP address or history.

## Children

The app isn't aimed at children and collects no personal information from
anyone.

## Questions

Open an issue at
<https://github.com/Nana-K-Yentumey/unbored/issues>.
