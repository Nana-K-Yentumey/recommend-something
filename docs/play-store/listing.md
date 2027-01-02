# Google Play listing

The texts to paste and the pictures to upload for Unbored's page on Google Play. The
answers for "App content", such as Data safety, are in [app-content.md](app-content.md).
Everything was checked against [Google's rules](#googles-rules) on January 2, 2027.

## Creating the app

| Play Console asks for | Answer |
|---|---|
| App name | Unbored |
| Package name | `com.nanakyentumey.unbored` |
| Default language | English (United Kingdom), because the texts use British spelling |
| App or game | App |
| Free or paid | Free |
| Email address for users | *Still to be chosen. Google Play shows it to everyone.* |

## Texts

They go under **Grow users > Store presence > Store listings**. Each block can be pasted
as it is.

### App name

7 of 30 characters, the same name as on the phone.

```text
Unbored
```

### Short description

71 of 80 characters.

```text
One thing to watch or read, picked for your taste, and where to find it
```

Two other versions that would fit as well, with 78 and 74 characters:

```text
One movie, series, anime, manga, comic or book at a time, and where to find it
```

```text
Less scrolling: one title at a time to watch or read, and where to find it
```

### Full description

1,969 of 4,000 characters.

```text
Unbored gives you one title at a time instead of an endless list: a movie, series, anime, manga, comic or book, and where to watch or read it. For movies and series, you see who has them in your country.
There's no account, and Unbored doesn't track you. Your taste and the titles you save are kept on your phone.

How it works
Tap once and a title appears, with its rating and what it's about. Swipe left to skip it, or right to save it for later. Tap the card for the full description, where to find it and, if there is one, the trailer.
Only want to watch something, or only read? Choose that above the card.

Where to find it
Movies and series come with the services that stream, rent or sell them in your country, if there are any. This works in 139 countries and territories, and you can limit them to the streaming services you have.
Anime and manga come with links to services that have them, if any are known. Comics and books come with a page where you can read more about them.

Your taste
Save a title, or mark it "Seen it" or "Not for me", and its genres come up more or less often. Titles you've marked don't come back. You can also switch off whole types, such as manga, or choose your favourite genres.

Good to know
Unbored doesn't play movies or hold books itself. It sends you to the services and pages that have them, and some of those cost money.
There's no age filter, so titles for adults, such as horror movies, can come up.
The app itself shows no ads. YouTube may show one before a trailer.

What leaves your phone
To find a title, the app sends our server what you like, your country and which titles to leave out, but nothing that says who you are. The privacy policy explains what is sent and how long anything is kept. The code is public, so anyone can check: github.com/Nana-K-Yentumey/unbored

Information about the titles comes from TMDB, JustWatch, AniList, Open Library and Google Books. Unbored isn't made or endorsed by any of them.
```

The last paragraph is there as a credit. It can go without changing the rest, because the
app's "About and credits" screen names the sources as well.

## Category, tags and contact

They go under **Grow users > Store presence > Store settings**.

| Field | Answer |
|---|---|
| Category | Entertainment |
| Tags, at most five | Entertainment, Movie, TV, Comics, Books & reference |
| Email address | *Still to be chosen, and shown to everyone* |
| Website | `https://github.com/Nana-K-Yentumey/unbored` |
| Phone number | Leave it empty. It's optional. |

Google doesn't publish its list of tags. These names come from
[a copy from 2020](https://appradar.com/blog/google-play-store-tag-list-2020-how-and-why-to-use),
so take the closest ones that the console offers.

## Pictures

<p align="center">
  <img src="feature-graphic.png" width="74%" alt="Feature graphic">
  <img src="icon-512.png" width="24%" alt="App icon">
</p>
<p align="center">
  <img src="screenshots/1-opening.png" width="16%" alt="Screenshot 1">
  <img src="screenshots/2-pick.png" width="16%" alt="Screenshot 2">
  <img src="screenshots/3-where.png" width="16%" alt="Screenshot 3">
  <img src="screenshots/4-save.png" width="16%" alt="Screenshot 4">
  <img src="screenshots/5-taste.png" width="16%" alt="Screenshot 5">
  <img src="screenshots/6-saved.png" width="16%" alt="Screenshot 6">
</p>

Upload the screenshots as phone screenshots, in this order. The places for tablets,
foldables and a video are optional and can stay empty. Play also asks for a description of
each picture for people who can't see it, with at most 140 characters.

| File | Words in the picture | Description for screen readers |
|---|---|---|
| [icon-512.png](icon-512.png) | none | Three overlapping cards in teal, wine red and off-white on a black background |
| [feature-graphic.png](feature-graphic.png) | Too many choices? Have one. | The words "Too many choices? Have one." next to the 1925 poster of The Phantom of the Opera |
| [1-opening.png](screenshots/1-opening.png) | One title instead of endless lists | Opening card saying "Bored? Here's one good thing." in front of blurred posters, with a "Pick one" button |
| [2-pick.png](screenshots/2-pick.png) | A movie, series, anime, manga, comic or book | Card for the 1925 movie The Phantom of the Opera: poster, rating, what it's about, and buttons to skip or save it |
| [3-where.png](screenshots/3-where.png) | Where to watch it in your country | Details of The Phantom of the Opera, with its description and a list of the services that stream it |
| [4-save.png](screenshots/4-save.png) | Swipe right to save, left to skip | Card for the book Dracula being swiped to the right to save it, with the movie Faust underneath |
| [5-taste.png](screenshots/5-taste.png) | Picks that fit your taste | Taste screen with buttons for six kinds of titles and for favourite genres, some of them chosen |
| [6-saved.png](screenshots/6-saved.png) | Saved on your phone, with no account | List of six saved movies and books, such as Dracula and Faust, each with its year, rating and length |

### How they were made

The screens come from the app's web build in a window the size of a phone, not from a
phone. Both are built from the same code and have the same layout. Some things were set
up for the pictures:

- The titles were chosen for their artwork (see below). The app picks from any year.
- Behind the opening card, the first picture shows other old posters than
  [the app's own](../../app/assets/posters/README.md).
- The saved titles and the favourite genres were filled in by a script.

Ratings, descriptions and the list of services are real. They come from the app's own
server code, and the services are those in the US around January 1, 2027.

Compare the pictures with the app on a phone before the release, above all the opening
card. Its frosted glass needs Android 12 or later, and older versions show clear glass.

### Why these posters

Google lists posters and book covers among the
[common copyright violations](https://support.google.com/googleplay/android-developer/answer/9888072),
so the pictures only show artwork that is in the public domain in the US.

| Artwork | In pictures | Why it can be used |
|---|---|---|
| Poster of *The Phantom of the Opera* (1925) | feature graphic, 1, 2, 3, 6 | [published over 95 years ago](https://commons.wikimedia.org/wiki/File:The_Phantom_of_the_Opera_(1925_film).jpg) |
| Poster of *Faust* (1926) | 1, 4, 6 | [published over 95 years ago](https://commons.wikimedia.org/wiki/File:Faust-1926-Poster-MGM.jpg) |
| Poster of *The Cabinet of Dr. Caligari* (1920) | 1, 6 | [published over 95 years ago](https://commons.wikimedia.org/wiki/File:Das_Kabinett_des_Doktor_Caligari_1920_Poster.jpg), here with the title in English |
| Covers of *Dracula*, *Around the World in Eighty Days* and *The Time Machine* | 1, 4, 6 | made by [Standard Ebooks](https://standardebooks.org/about) from old paintings, and given to the public domain |
| Nine more covers by Standard Ebooks | 1, blurred | the same |

## Google's rules

| Rule | Google's limit | This listing |
|---|---|---|
| [Texts](https://support.google.com/googleplay/android-developer/answer/9859152) | 30, 80 and 4,000 characters | 7, 71 and 1,969 |
| [Icon](https://developer.android.com/distribute/google-play/resources/icon-design-specifications) | 512 × 512 px, 32-bit PNG, up to 1 MB, a full square | 512 × 512 px, 29 KB |
| [Feature graphic](https://support.google.com/googleplay/android-developer/answer/9866151) | 1024 × 500 px, JPEG or 24-bit PNG | 1024 × 500 px, 239 KB |
| [Phone screenshots](https://support.google.com/googleplay/android-developer/answer/9866151) | 2 to 8, 24-bit, up to 8 MB each | six of 1080 × 1920 px, up to 0.5 MB |

For some of its recommendations, Google Play needs at least four screenshots of
1080 × 1920 px or more. Google also asks for these things, and the listing keeps to them:

- Real screens from the app, with words on at most a fifth of the picture.
- No "best", "new" or "free", no prices, no reviews, and no call to install
  ([best practices](https://support.google.com/googleplay/android-developer/answer/13393723)).
- No lists of keywords and no other brands to attract searches
  ([metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842)).
