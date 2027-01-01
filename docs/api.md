# API

Two routes on one public Function URL. There are no accounts, so there is no key
to send.

## `POST /recommend`

Returns one title. The body is a JSON object, and every field is optional.

```bash
curl -X POST "$API_URL/recommend" \
  -H "content-type: application/json" \
  -d '{ "types": ["comic"], "genres": ["Science Fiction"], "weights": { "Science Fiction": 1.6 } }'
```

```json
{
  "id": "comic:comic:paper-girls",
  "type": "comic",
  "title": "Paper Girls",
  "year": 2016,
  "synopsis": "By Brian K. Vaughan and Cliff Chiang. Early on the morning after Halloween in 1988, four twelve-year-old newspaper carriers run into something that should not exist. Their suburban route turns into a tangle of time travel, warring strangers and unnerving glimpses of who they might become.",
  "posterUrl": "https://covers.openlibrary.org/b/id/12715025-L.jpg",
  "genres": ["Science Fiction", "Mystery", "Adventure"],
  "rating": 7.9,
  "popularity": 32,
  "length": "Volume 1 of 6",
  "links": [
    { "label": "View on Open Library", "url": "https://openlibrary.org/works/OL20026390W", "kind": "info" },
    { "label": "Search the web", "url": "https://www.google.com/search?q=Paper+Girls+2016+comic", "kind": "info" }
  ],
  "origin": null,
  "trailer": null
}
```

`MediaItem` in `api/src/sources/types.ts` describes each field of the answer. A link of
kind `stream`, `rent` or `buy` names a service and opens its search for the title. For a
service whose search page we don't know, it opens TMDB's page about where to watch it.

### Request fields

| Field | Values | When invalid |
|---|---|---|
| `types` | list of `movie`, `series`, `anime`, `manga`, `comic`, `book`; one is picked at random (default all) | 400 `Invalid type` |
| `typeWeights` | how much each type is liked, 0.2 to 4, where 1 is neutral; liked ones are picked more often | unknown names dropped, numbers clamped |
| `type` | one of those or `any`; from before `types`, which wins | 400 `Invalid type` |
| `region` | two-letter country code; movies and series that stream there come first, and their links are for there | falls back to `US` |
| `genres` | canonical names from `api/src/genres.ts`; the pick has one of them, unless its type has no such genre | unknown names dropped |
| `weights` | how much each genre is liked, 0.25 to 2, where 1 is neutral | unknown names dropped, numbers clamped |
| `exclude` | ids of titles never to return | first 500 kept |
| `services` | TMDB provider ids; movies and series must be on one of them in the region, and links to those come first | others dropped, first 30 kept |

The type is the contract, so a bad value is rejected. The other fields only
narrow the pick, so bad values are dropped instead of failing the request.

### Responses

| Status | Meaning |
|---|---|
| 200 | one `MediaItem` |
| 400 | body isn't JSON, isn't an object, or has an unknown type |
| 404 | no title left that fits, or any other method or path |
| 413 | body over 64 KB |
| 429 | more than 300 requests in a minute from one address, or too many at once |
| 503 | a source failed, and no other one had a title |
| 504 | a source call timed out |

Every answer other than 200 is `{ "error": "<message>" }`, except when too many
requests arrive at once: AWS refuses those itself, with its own message.

## `GET /services`

`GET /services?region=GB` lists up to 24 streaming services in a region, the best
known first, with the plans of one service as a single entry. Their ids are what
`services` takes above.

```json
{
  "services": [
    { "id": 8, "name": "Netflix", "logoUrl": "https://image.tmdb.org/t/p/w92/gkBLKY6aHLKHmlyUlZW21l6hW4X.png" }
  ]
}
```

A region without any falls back to `US`.
