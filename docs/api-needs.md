# What the interface needs from the API

For the backend team. Written 2026-12-23 against the round 2 screens. Nothing here
is wired up yet: the pages run on sample data in `src/fixtures/travel/`, and every
example below is made from that data by `bun scripts/api-examples.ts`. A test fails
if the examples or their quote offsets go stale. The types are in
`src/lib/api/travel-types.ts`.

"Must" is what a screen breaks without. "May" is optional.

## Rules for every reply

- JSON, `snake_case`, UTF-8. Times are ISO 8601 with a zone. Errors are
  `application/problem+json` as in go-boilerplate, with a stable `code`.
- Unknown is `null`, never a missing key, an empty string or a guess. The screens
  have a sentence for each unknown.
- **Months are 1 to 12** in `month`. `climate.months` is always twelve entries,
  January first. Temperatures are Celsius; the interface shows Fahrenheit.
- **All text is plain text.** No wiki markup, HTML, footnote marks or template
  leftovers. The interface never renders markup from the API.
- Links must be `https` addresses on `en.wikivoyage.org` or `travel.state.gov`.
- `id` values are opaque and stable, except a place's, which is its page address:
  lower-case ASCII with hyphens (`waterval-boven`).
- The browser calls the API directly with cookies, so every route below needs CORS
  with credentials for the site's origin. Every `POST` and `DELETE` sends
  `X-CSRF-Token`, signed in or not. `Retry-After` must be in the exposed headers.

## Quotes: the part that must be exact

Every claim shows its source with the supporting words marked. A cite is:

| Field          | Meaning                                                                                                                                                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `passage_id`   | A key in the same reply's `passages`                                                                                                                                                    |
| `start`, `end` | Offsets into `passages[passage_id].text`. They count **Unicode code points** (what Python's `text[start:end]` counts; not bytes, and not JavaScript's UTF-16 units). `end` is exclusive |
| `quote`        | The same words again: `text[start:end] == quote`, character for character                                                                                                               |

- `text` must be exactly the string the offsets were counted in. Normalise first,
  then count, then send.
- If `quote` and the offsets disagree, the interface will drop the marker and log it. It
  never marks the wrong words, so a mistake shows as a claim without a marker.
- One cite is one unbroken stretch, best at 5 to 40 words. If a claim needs two
  stretches, send two claims.
- A passage should be one paragraph or list item, at most about 1,200 characters, so
  it fits the panel on a phone.
- A segment of the opening paragraph may have `cite: null` only when it states no
  fact ("Ton Sai fits best. ", ", and "). Anything a reader could check has a cite.

## 1. Ask a question

`POST /v1/answers` with `{"question": "…"}`, 1 to 400 characters after trimming.
Open to visitors who are not signed in.

Reply: `200`, `content-type: text/event-stream`, `cache-control: no-store`. Each
event has `id` (1, 2, 3…), `event`, and `data` as one line of JSON. The interface
reads it with `fetch`, because `EventSource` cannot send a `POST`.

### Events, in this order

| #   | Event    | How many                             | Carries                                                                                  | What the screen does                                                  |
| --- | -------- | ------------------------------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1   | `answer` | exactly 1, within about 300 ms       | id, question, mode, month, phrases, needs                                                | Draws the question and the empty table                                |
| 2   | `places` | 1, or 0 when there is no information | Ranked places with climate and advisory, and **every passage** any later event will cite | Fills places, weather and advisories. The page is useful from here on |
| 3   | `lead`   | 0 or more, `index` 0, 1, 2…          | One segment of the opening paragraph                                                     | Adds it to the paragraph                                              |
| 4   | `claim`  | 0 or more                            | One finding for one place and one need                                                   | Fills that cell                                                       |
| 5   | `done`   | exactly 1, last                      | `outcome`, `not_checked`                                                                 | Shows Save and what was not checked                                   |

- All `lead` events come before the first `claim`. Claims come grouped by place in
  rank order, because the reader sees the top of the table first. Inside a place the
  `caution` comes last.
- **Send only what has passed the citation check.** A segment or claim cannot be
  taken back. So these are whole segments and whole claims, not tokens; the
  interface animates the words itself.
- `places` must not wait for the model. Search, climate and advisories are enough.
- If the model fails after `places`, send `mode` (below), then `done`. The interface
  drops what was written and shows the search-only page.
- `error` may replace any later event and ends the stream. Before `places` the page
  shows "could not be loaded" with a retry. After `places` it keeps the places.
- Send a comment line (`: keep-alive`) at least every 15 seconds, so no proxy closes
  a quiet stream. Nothing between may buffer: `x-accel-buffering: no`.
- There is no resume. If the connection drops, the interface reads
  `GET /v1/answers/{id}`, and asks again only if that is `404`.

`mode` is `{"mode": "search_only", "reason": "model_unavailable", "resets_at": null}`.

### Fields of `answer`

| Field       | Notes                                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`      | `written` or `search_only`                                                                                                                              |
| `reason`    | `null` when written. Otherwise `model_unavailable`, `visitor_limit` or `daily_limit`                                                                    |
| `resets_at` | When written answers return. Must be set for both limits, `null` otherwise                                                                              |
| `month`     | The month asked about, or `null` when the question names none. `null` shows the whole year and frames nothing. Do not fall back to the current month    |
| `phrases`   | The question cut into pieces. **Joined together they must equal `question` exactly.** A piece with a `need_id` becomes a link to that column            |
| `needs`     | The table's columns, at most 1 `weather` and 4 others. `label` is at most about 20 characters. At most one `weather` need, and only when `month` is set |

A `needs[].kind` of `weather` is answered by `climate`, `safety` also shows the
advisory in its column, and `guide` shows claims only.

One need is fine: the column takes the whole width. A need with no claims for a place
shows "No passage found.", so send nothing for it.

### Places

3 to 5, best first. `kind` is `town`, `region` or `country`. For a country, `region`
is `null` and `name` equals `country`.

- `climate` is means over whole years: daytime high, night low, and days with 1 mm of
  rain or more. `null` when unknown.
- `climate.at` names the spot the numbers were read at. It **must** be set when the
  place is larger than a town, and is best chosen to suit the question (for surfing in
  Costa Rica: Jacó, on the coast). `null` for a town.
- `advisory` is `null` for places in the United States and for places without one.
  `reason` is the short cause ("crime and terrorism"), `null` at level 1.
- `matches` are the 1 to 3 passages that made search pick the place, best first. They
  must be there in **both** modes, because the written page can turn into the
  search-only page at any moment. A match may leave out `start`, `end` and `quote`
  when search knows the passage but not the words: the interface then shows the first
  180 characters and marks nothing.

### Search only

The same stream with `mode: "search_only"`: `answer`, `places`, `done`. No `lead` and
no `claim` events.

| Must be there                                                                              | May be left empty                                                        |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `id`, `question`, `reason`, `places` with `matches`, `climate`, `advisory`, and `passages` | `phrases` (`[]`), `needs` (`[]`), `month` (`null`), offsets in `matches` |

The page then has one column, "What the guide says", instead of one for each need. If
simple word matching can find the month in the question, please send it: the
temperatures are much more useful with it.

**The daily limit is not an error.** It is a `200` in this mode with a `reason`.

### No information

Send `answer`, then `done` with `outcome: "no_information"`. No `places` event. Use it
when no passage clears the bar, in either mode. One weak place is worse than none.

### Refusals before the stream starts

| Status | `code`                                      | The page says                                             |
| ------ | ------------------------------------------- | --------------------------------------------------------- |
| 400    | `validation_failed`, with `fields.question` | The message, under the question box                       |
| 429    | `rate_limited`, with `Retry-After`          | Too many questions in a short time, and when to ask again |
| 503    | `search_unavailable`                        | The answer could not be loaded, with a retry              |

### Example stream

The `places` event is shortened here. It is written out in the next example.

<!-- example:stream -->

```text
id: 1
event: answer
data: {"id":"ans_climbing","question":"Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone","mode":"written","reason":null,"resets_at":null,"month":2,"phrases":[{"text":"Somewhere ","need_id":null},{"text":"warm in February","need_id":"warm"},{"text":" with ","need_id":null},{"text":"good climbing","need_id":"climbing"},{"text":", ","need_id":null},{"text":"under $1,500 for a week","need_id":"budget"},{"text":", ","need_id":null},{"text":"safe to go alone","need_id":"alone"}],"needs":[{"id":"warm","label":"Warm in February","kind":"weather"},{"id":"climbing","label":"Good climbing","kind":"guide"},{"id":"budget","label":"Cost","kind":"guide"},{"id":"alone","label":"Going alone","kind":"safety"}],"created_at":"2026-12-23T14:00:00Z"}

id: 2
event: places
data: {"places":[…],"passages":{…}}

id: 3
event: lead
data: {"index":0,"text":"Ton Sai fits best. ","cite":null}

id: 4
event: lead
data: {"index":1,"text":"Winter is probably the best time to climb there","cite":{"passage_id":"tonsai-season","start":0,"end":75,"quote":"The best time to climb is probably during the winter months when its cooler"}}

id: 5
event: lead
data: {"index":2,"text":", and ","cite":null}

id: 6
event: lead
data: {"index":3,"text":"it is easy to turn up alone and meet a partner","cite":{"passage_id":"tonsai-partner","start":280,"end":388,"quote":"It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone"}}

id: 7
event: lead
data: {"index":4,"text":". ","cite":null}

id: 8
event: lead
data: {"index":5,"text":"Rai Leh is five minutes away by longtail boat","cite":{"passage_id":"tonsai-getin","start":570,"end":608,"quote":"Rai Leh is a five minute longtail ride"}}

id: 9
event: lead
data: {"index":6,"text":" and has ","cite":null}

id: 10
event: lead
data: {"index":7,"text":"over seven hundred bolted routes","cite":{"passage_id":"raileh-climb","start":79,"end":130,"quote":"over seven hundred bolted routes up limestone faces"}}

id: 11
event: lead
data: {"index":8,"text":".","cite":null}

id: 12
event: claim
data: {"place_id":"ton-sai","need_id":"climbing","kind":"support","text":"As many routes as Rai Leh, with a number of climbing schools and guide companies.","cite":{"passage_id":"tonsai-routes","start":36,"end":140,"quote":"Ton Sai offering as many routes as Rai Leh, and hosting a number of climbing schools and guide companies"}}

id: 13
event: claim
data: {"place_id":"ton-sai","need_id":"budget","kind":"support","text":"Rooms can be had for a few hundred baht a night.","cite":{"passage_id":"raileh-budget","start":136,"end":260,"quote":"try neighbouring Ton Sai Beach, a ten min walk or one min longtail ride, where rooms can be had for a few hundred baht/night"}}

id: 14
event: claim
data: {"place_id":"ton-sai","need_id":"budget","kind":"support","text":"A gear package with rope, shoes, harnesses and guidebook usually costs around 800 baht.","cite":{"passage_id":"tonsai-partner","start":108,"end":279,"quote":"Shops usually give you a package consisting of a guidebook, 14 quickdraws, a 60 m rope, 2 harnesses, 2 chalk bags and 2 pairs of shoes. This usually costs around 800 baht."}}

id: 15
event: claim
data: {"place_id":"ton-sai","need_id":"alone","kind":"support","text":"Partners are easy to find, so you can turn up alone. Be careful who you climb with.","cite":{"passage_id":"tonsai-partner","start":280,"end":432,"quote":"It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone but do be careful about who you climb with."}}

id: 16
event: claim
data: {"place_id":"ton-sai","need_id":"warm","kind":"support","text":"Winter is cooler than the rest of the year and probably the best time to climb.","cite":{"passage_id":"tonsai-season","start":0,"end":75,"quote":"The best time to climb is probably during the winter months when its cooler"}}

id: 17
event: claim
data: {"place_id":"ton-sai","need_id":"climbing","kind":"caution","text":"Bolts rust near the sea. Stick to new or rebolted routes.","cite":{"passage_id":"tonsai-bolts","start":90,"end":200,"quote":"Because of the proximity of the sea, the bolts tend to rust, so it's worth sticking to new or rebolted routes."}}

id: 18
event: claim
data: {"place_id":"rai-leh","need_id":"climbing","kind":"support","text":"Over seven hundred bolted limestone routes, perhaps the best winter sport climbing in the world.","cite":{"passage_id":"raileh-climb","start":11,"end":130,"quote":"perhaps the best winter sport rock climbing area in the world, with over seven hundred bolted routes up limestone faces"}}

id: 19
event: claim
data: {"place_id":"rai-leh","need_id":"budget","kind":"support","text":"Room prices typically double from November to April.","cite":{"passage_id":"raileh-sleep","start":204,"end":273,"quote":"Prices typically double during high season (November-April inclusive)"}}

id: 20
event: claim
data: {"place_id":"rai-leh","need_id":"alone","kind":"support","text":"Guide operators run introductory courses and rent out belay partners.","cite":{"passage_id":"raileh-guides","start":54,"end":134,"quote":"services ranging from introductory rock climbing courses to rent-a-belay partner"}}

id: 21
event: claim
data: {"place_id":"rai-leh","need_id":"climbing","kind":"caution","text":"Most climbing is steep, with few options for beginners.","cite":{"passage_id":"raileh-grade","start":40,"end":115,"quote":"most is steep and challenging with only limited possibilities for beginners"}}

id: 22
event: claim
data: {"place_id":"tenerife","need_id":"climbing","kind":"support","text":"Villa de Arico is the climbing capital: two hostels for climbers, a gear shop and routes close to town.","cite":{"passage_id":"tenerife-climb","start":0,"end":233,"quote":"Villa de Arico is the climbing capital of the island with two hostels catering for international climbing enthusiasts. There is a local climbing shop for all necessary equipment and numerous climbing routes in close range of the town"}}

id: 23
event: claim
data: {"place_id":"tenerife","need_id":"budget","kind":"support","text":"Hotels in Puerto de la Cruz are the more budget friendly choice.","cite":{"passage_id":"tenerife-hotels","start":274,"end":357,"quote":"more budget friendly alternative is searching for a hotel room in Puerto de la Cruz"}}

id: 24
event: claim
data: {"place_id":"tenerife","need_id":"alone","kind":"support","text":"Generally a safe place to visit. Beware of pickpockets.","cite":{"passage_id":"tenerife-safe","start":0,"end":81,"quote":"Tenerife is generally a safe place to visit but as always, beware of pickpockets."}}

id: 25
event: claim
data: {"place_id":"tenerife","need_id":"warm","kind":"support","text":"Temperatures are mild from fall to spring.","cite":{"passage_id":"tenerife-climate","start":270,"end":307,"quote":"mild temperatures from fall to spring"}}

id: 26
event: claim
data: {"place_id":"tenerife","need_id":"climbing","kind":"caution","text":"The rock is very sharp. Get professional advice before you climb.","cite":{"passage_id":"tenerife-rock","start":0,"end":117,"quote":"Get some professional advice before heading out anywhere for climbing. The rocks on the Canary Islands are very sharp"}}

id: 27
event: claim
data: {"place_id":"waterval-boven","need_id":"climbing","kind":"support","text":"Over 600 sport routes and 150 traditional lines on quartzite cliffs.","cite":{"passage_id":"waterval-climb","start":175,"end":229,"quote":"With over 600 sport routes and a 150 traditional lines"}}

id: 28
event: claim
data: {"place_id":"waterval-boven","need_id":"budget","kind":"support","text":"Places to stay range from luxury lodges to backpacker style.","cite":{"passage_id":"waterval-sleep","start":23,"end":89,"quote":"ranges from luxury lodges to backpacker style budget accommodation"}}

id: 29
event: claim
data: {"place_id":"hampi","need_id":"climbing","kind":"support","text":"Millions of boulders, many of them scaled by climbers from all over the world.","cite":{"passage_id":"hampi-lead","start":98,"end":201,"quote":"millions of boulders surrounding the area, many of which are scaled by climbers from all over the world"}}

id: 30
event: claim
data: {"place_id":"hampi","need_id":"budget","kind":"support","text":"Bungalows that climbers favour, close to the boulders, are listed at ₹1500 a cottage.","cite":{"passage_id":"hampi-stay","start":83,"end":179,"quote":"Close to the stream and boulder areas. Favourite hangout place for climbers. [₹1500 per cottage]"}}

id: 31
event: claim
data: {"place_id":"hampi","need_id":"warm","kind":"support","text":"There is little shade, so walking around means a lot of direct sun.","cite":{"passage_id":"hampi-weather","start":433,"end":517,"quote":"So walking or cycling around the area involves a lot of exposure to direct sunlight."}}

id: 32
event: claim
data: {"place_id":"hampi","need_id":"alone","kind":"caution","text":"The US advisory says violent crime, including sexual assault, happens at tourist sites.","cite":{"passage_id":"adv-india","start":0,"end":86,"quote":"Violent crimes, including sexual assault, happen at tourist sites and other locations."}}

id: 33
event: done
data: {"outcome":"answered","not_checked":"Flight prices are not in these sources, so the $1,500 limit is not checked."}
```

<!-- /example -->

## 2. Read an answer again

`GET /v1/answers/{id}` returns the whole answer as one object: the fields of the
`answer` event, plus `outcome`, `places`, `passages`, `lead`, `claims` and
`not_checked`. It serves reloads, shared links and dropped streams. Keep answers for
at least a day, matching the answer cache. After that, `404` with `answer_not_found`.

### Complete example

<!-- example:answer -->

```json
{
  "id": "ans_climbing",
  "question": "Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone",
  "mode": "written",
  "reason": null,
  "resets_at": null,
  "month": 2,
  "phrases": [
    {
      "text": "Somewhere ",
      "need_id": null
    },
    {
      "text": "warm in February",
      "need_id": "warm"
    },
    {
      "text": " with ",
      "need_id": null
    },
    {
      "text": "good climbing",
      "need_id": "climbing"
    },
    {
      "text": ", ",
      "need_id": null
    },
    {
      "text": "under $1,500 for a week",
      "need_id": "budget"
    },
    {
      "text": ", ",
      "need_id": null
    },
    {
      "text": "safe to go alone",
      "need_id": "alone"
    }
  ],
  "needs": [
    {
      "id": "warm",
      "label": "Warm in February",
      "kind": "weather"
    },
    {
      "id": "climbing",
      "label": "Good climbing",
      "kind": "guide"
    },
    {
      "id": "budget",
      "label": "Cost",
      "kind": "guide"
    },
    {
      "id": "alone",
      "label": "Going alone",
      "kind": "safety"
    }
  ],
  "created_at": "2026-12-23T14:00:00Z",
  "outcome": "answered",
  "places": [
    {
      "rank": 1,
      "place": {
        "id": "ton-sai",
        "name": "Ton Sai",
        "kind": "town",
        "region": "Krabi Province",
        "country": "Thailand",
        "article_url": "https://en.wikivoyage.org/wiki/Ton_Sai",
        "revised_at": "2026-11-05T17:26:09Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": 31.1,
              "low_c": 23.1,
              "wet_days": 13
            },
            {
              "high_c": 32.4,
              "low_c": 23.3,
              "wet_days": 12
            },
            {
              "high_c": 32.9,
              "low_c": 24,
              "wet_days": 15
            },
            {
              "high_c": 31.7,
              "low_c": 24.8,
              "wet_days": 23
            },
            {
              "high_c": 30.9,
              "low_c": 25.3,
              "wet_days": 27
            },
            {
              "high_c": 30,
              "low_c": 25.4,
              "wet_days": 23
            },
            {
              "high_c": 29.8,
              "low_c": 25.3,
              "wet_days": 23
            },
            {
              "high_c": 29.5,
              "low_c": 24.8,
              "wet_days": 25
            },
            {
              "high_c": 29.1,
              "low_c": 24.7,
              "wet_days": 24
            },
            {
              "high_c": 29.4,
              "low_c": 24.1,
              "wet_days": 27
            },
            {
              "high_c": 29.2,
              "low_c": 23.6,
              "wet_days": 27
            },
            {
              "high_c": 30.2,
              "low_c": 23.1,
              "wet_days": 18
            }
          ]
        },
        "advisory": {
          "country": "Thailand",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-07-06T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.tha.html"
        }
      },
      "matches": [
        {
          "passage_id": "tonsai-routes",
          "start": 36,
          "end": 140,
          "quote": "Ton Sai offering as many routes as Rai Leh, and hosting a number of climbing schools and guide companies"
        },
        {
          "passage_id": "raileh-budget",
          "start": 136,
          "end": 260,
          "quote": "try neighbouring Ton Sai Beach, a ten min walk or one min longtail ride, where rooms can be had for a few hundred baht/night"
        },
        {
          "passage_id": "tonsai-partner",
          "start": 108,
          "end": 279,
          "quote": "Shops usually give you a package consisting of a guidebook, 14 quickdraws, a 60 m rope, 2 harnesses, 2 chalk bags and 2 pairs of shoes. This usually costs around 800 baht."
        }
      ]
    },
    {
      "rank": 2,
      "place": {
        "id": "rai-leh",
        "name": "Rai Leh",
        "kind": "town",
        "region": "Krabi Province",
        "country": "Thailand",
        "article_url": "https://en.wikivoyage.org/wiki/Rai_Leh",
        "revised_at": "2026-12-14T03:26:34Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": 31.2,
              "low_c": 23.1,
              "wet_days": 13
            },
            {
              "high_c": 32.4,
              "low_c": 23.4,
              "wet_days": 12
            },
            {
              "high_c": 33,
              "low_c": 24,
              "wet_days": 15
            },
            {
              "high_c": 31.8,
              "low_c": 24.9,
              "wet_days": 23
            },
            {
              "high_c": 31,
              "low_c": 25.4,
              "wet_days": 27
            },
            {
              "high_c": 30.1,
              "low_c": 25.4,
              "wet_days": 23
            },
            {
              "high_c": 29.8,
              "low_c": 25.4,
              "wet_days": 23
            },
            {
              "high_c": 29.6,
              "low_c": 24.9,
              "wet_days": 25
            },
            {
              "high_c": 29.1,
              "low_c": 24.7,
              "wet_days": 24
            },
            {
              "high_c": 29.5,
              "low_c": 24.2,
              "wet_days": 27
            },
            {
              "high_c": 29.2,
              "low_c": 23.7,
              "wet_days": 27
            },
            {
              "high_c": 30.3,
              "low_c": 23.2,
              "wet_days": 18
            }
          ]
        },
        "advisory": {
          "country": "Thailand",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-07-06T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.tha.html"
        }
      },
      "matches": [
        {
          "passage_id": "raileh-climb",
          "start": 11,
          "end": 130,
          "quote": "perhaps the best winter sport rock climbing area in the world, with over seven hundred bolted routes up limestone faces"
        },
        {
          "passage_id": "raileh-sleep",
          "start": 204,
          "end": 273,
          "quote": "Prices typically double during high season (November-April inclusive)"
        },
        {
          "passage_id": "raileh-guides",
          "start": 54,
          "end": 134,
          "quote": "services ranging from introductory rock climbing courses to rent-a-belay partner"
        }
      ]
    },
    {
      "rank": 3,
      "place": {
        "id": "tenerife",
        "name": "Tenerife",
        "kind": "region",
        "region": "Canary Islands",
        "country": "Spain",
        "article_url": "https://en.wikivoyage.org/wiki/Tenerife",
        "revised_at": "2026-08-20T05:02:31Z",
        "climate": {
          "at": "the south coast",
          "months": [
            {
              "high_c": 21.6,
              "low_c": 16,
              "wet_days": 2
            },
            {
              "high_c": 21.7,
              "low_c": 15.3,
              "wet_days": 1
            },
            {
              "high_c": 21.8,
              "low_c": 15.4,
              "wet_days": 2
            },
            {
              "high_c": 22.7,
              "low_c": 16.3,
              "wet_days": 2
            },
            {
              "high_c": 23.3,
              "low_c": 16.9,
              "wet_days": 1
            },
            {
              "high_c": 24.3,
              "low_c": 18.1,
              "wet_days": 1
            },
            {
              "high_c": 25.9,
              "low_c": 19.4,
              "wet_days": 0
            },
            {
              "high_c": 27.5,
              "low_c": 20.9,
              "wet_days": 1
            },
            {
              "high_c": 26.7,
              "low_c": 20.7,
              "wet_days": 1
            },
            {
              "high_c": 26.6,
              "low_c": 20.4,
              "wet_days": 0
            },
            {
              "high_c": 25,
              "low_c": 18.9,
              "wet_days": 2
            },
            {
              "high_c": 22.7,
              "low_c": 17.1,
              "wet_days": 3
            }
          ]
        },
        "advisory": {
          "country": "Spain",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "terrorism and unrest",
          "issued_at": "2026-07-31T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.esp.html"
        }
      },
      "matches": [
        {
          "passage_id": "tenerife-climb",
          "start": 0,
          "end": 233,
          "quote": "Villa de Arico is the climbing capital of the island with two hostels catering for international climbing enthusiasts. There is a local climbing shop for all necessary equipment and numerous climbing routes in close range of the town"
        },
        {
          "passage_id": "tenerife-hotels",
          "start": 274,
          "end": 357,
          "quote": "more budget friendly alternative is searching for a hotel room in Puerto de la Cruz"
        },
        {
          "passage_id": "tenerife-safe",
          "start": 0,
          "end": 81,
          "quote": "Tenerife is generally a safe place to visit but as always, beware of pickpockets."
        }
      ]
    },
    {
      "rank": 4,
      "place": {
        "id": "waterval-boven",
        "name": "Waterval Boven",
        "kind": "town",
        "region": "Mpumalanga",
        "country": "South Africa",
        "article_url": "https://en.wikivoyage.org/wiki/Waterval_Boven",
        "revised_at": "2026-11-11T21:48:10Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": 24.1,
              "low_c": 13.9,
              "wet_days": 17
            },
            {
              "high_c": 23.9,
              "low_c": 14.3,
              "wet_days": 18
            },
            {
              "high_c": 23.2,
              "low_c": 12.8,
              "wet_days": 13
            },
            {
              "high_c": 21.1,
              "low_c": 10.1,
              "wet_days": 9
            },
            {
              "high_c": 19.7,
              "low_c": 7.2,
              "wet_days": 4
            },
            {
              "high_c": 17,
              "low_c": 3.9,
              "wet_days": 1
            },
            {
              "high_c": 17.6,
              "low_c": 3.2,
              "wet_days": 2
            },
            {
              "high_c": 20.9,
              "low_c": 5.9,
              "wet_days": 2
            },
            {
              "high_c": 23.8,
              "low_c": 8.8,
              "wet_days": 5
            },
            {
              "high_c": 23.8,
              "low_c": 10.5,
              "wet_days": 11
            },
            {
              "high_c": 23.7,
              "low_c": 12.2,
              "wet_days": 17
            },
            {
              "high_c": 23.8,
              "low_c": 13.8,
              "wet_days": 22
            }
          ]
        },
        "advisory": {
          "country": "South Africa",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "crime, terrorism, unrest, and kidnapping",
          "issued_at": "2025-05-26T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.zaf.html"
        }
      },
      "matches": [
        {
          "passage_id": "waterval-climb",
          "start": 175,
          "end": 229,
          "quote": "With over 600 sport routes and a 150 traditional lines"
        },
        {
          "passage_id": "waterval-sleep",
          "start": 23,
          "end": 89,
          "quote": "ranges from luxury lodges to backpacker style budget accommodation"
        }
      ]
    },
    {
      "rank": 5,
      "place": {
        "id": "hampi",
        "name": "Hampi",
        "kind": "town",
        "region": "Karnataka",
        "country": "India",
        "article_url": "https://en.wikivoyage.org/wiki/Hampi",
        "revised_at": "2026-11-30T01:45:52Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": 31.1,
              "low_c": 18.8,
              "wet_days": 1
            },
            {
              "high_c": 34,
              "low_c": 20.2,
              "wet_days": 0
            },
            {
              "high_c": 37.2,
              "low_c": 23.1,
              "wet_days": 0
            },
            {
              "high_c": 38.9,
              "low_c": 25.3,
              "wet_days": 2
            },
            {
              "high_c": 36.4,
              "low_c": 25,
              "wet_days": 10
            },
            {
              "high_c": 33.1,
              "low_c": 24.2,
              "wet_days": 14
            },
            {
              "high_c": 30.2,
              "low_c": 23.3,
              "wet_days": 23
            },
            {
              "high_c": 30.9,
              "low_c": 23,
              "wet_days": 19
            },
            {
              "high_c": 30.7,
              "low_c": 22.8,
              "wet_days": 18
            },
            {
              "high_c": 31.1,
              "low_c": 22.1,
              "wet_days": 14
            },
            {
              "high_c": 30.3,
              "low_c": 20.3,
              "wet_days": 7
            },
            {
              "high_c": 29.8,
              "low_c": 18.7,
              "wet_days": 3
            }
          ]
        },
        "advisory": {
          "country": "India",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "crime and terrorism",
          "issued_at": "2025-06-15T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.ind.html"
        }
      },
      "matches": [
        {
          "passage_id": "hampi-lead",
          "start": 98,
          "end": 201,
          "quote": "millions of boulders surrounding the area, many of which are scaled by climbers from all over the world"
        },
        {
          "passage_id": "hampi-stay",
          "start": 83,
          "end": 179,
          "quote": "Close to the stream and boulder areas. Favourite hangout place for climbers. [₹1500 per cottage]"
        },
        {
          "passage_id": "hampi-weather",
          "start": 433,
          "end": 517,
          "quote": "So walking or cycling around the area involves a lot of exposure to direct sunlight."
        }
      ]
    }
  ],
  "passages": {
    "tonsai-routes": {
      "id": "tonsai-routes",
      "source": "wikivoyage",
      "article": "Ton Sai",
      "section": "Rock climbing",
      "url": "https://en.wikivoyage.org/wiki/Ton_Sai#Rock_climbing",
      "revision_id": 5420328,
      "revised_at": "2026-11-05T17:26:09Z",
      "text": "The primary draw for visitors, with Ton Sai offering as many routes as Rai Leh, and hosting a number of climbing schools and guide companies."
    },
    "raileh-budget": {
      "id": "raileh-budget",
      "source": "wikivoyage",
      "article": "Rai Leh",
      "section": "Budget",
      "url": "https://en.wikivoyage.org/wiki/Rai_Leh#Budget",
      "revision_id": 5459177,
      "revised_at": "2026-12-14T03:26:34Z",
      "text": "Most Rai Leh budget accommodation is found on the east side of Rai Leh. For the best variety of budget accommodation (wooden bungalows) try neighbouring Ton Sai Beach, a ten min walk or one min longtail ride, where rooms can be had for a few hundred baht/night."
    },
    "tonsai-partner": {
      "id": "tonsai-partner",
      "source": "wikivoyage",
      "article": "Ton Sai",
      "section": "Rock climbing",
      "url": "https://en.wikivoyage.org/wiki/Ton_Sai#Rock_climbing",
      "revision_id": 5420328,
      "revised_at": "2026-11-05T17:26:09Z",
      "text": "If you want to climb independently, it's easy to either rent gear from one of the shops, or bring your own. Shops usually give you a package consisting of a guidebook, 14 quickdraws, a 60 m rope, 2 harnesses, 2 chalk bags and 2 pairs of shoes. This usually costs around 800 baht. It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone but do be careful about who you climb with."
    },
    "raileh-climb": {
      "id": "raileh-climb",
      "source": "wikivoyage",
      "article": "Rai Leh",
      "section": "Climbing",
      "url": "https://en.wikivoyage.org/wiki/Rai_Leh#Climbing",
      "revision_id": 5459177,
      "revised_at": "2026-12-14T03:26:34Z",
      "text": "Rai Leh is perhaps the best winter sport rock climbing area in the world, with over seven hundred bolted routes up limestone faces with breathtaking views over the ocean. If you are an avid rock climber, chances are you already know about this place and the spectacular cliffs are the reason you are here."
    },
    "raileh-sleep": {
      "id": "raileh-sleep",
      "source": "wikivoyage",
      "article": "Rai Leh",
      "section": "Sleep",
      "url": "https://en.wikivoyage.org/wiki/Rai_Leh#Sleep",
      "revision_id": 5459177,
      "revised_at": "2026-12-14T03:26:34Z",
      "text": "Rai Leh primarily caters to two groups: honeymooners/families and rock climbing backpackers. Fortunately, there is accommodation to suit both ranging from bamboo bungalows to concrete three story hotels. Prices typically double during high season (November-April inclusive)"
    },
    "raileh-guides": {
      "id": "raileh-guides",
      "source": "wikivoyage",
      "article": "Rai Leh",
      "section": "Climbing",
      "url": "https://en.wikivoyage.org/wiki/Rai_Leh#Climbing",
      "revision_id": 5459177,
      "revised_at": "2026-12-14T03:26:34Z",
      "text": "Rai Leh and Ton Sai have several guide operators with services ranging from introductory rock climbing courses to rent-a-belay partner."
    },
    "tenerife-climb": {
      "id": "tenerife-climb",
      "source": "wikivoyage",
      "article": "Tenerife",
      "section": "Climbing",
      "url": "https://en.wikivoyage.org/wiki/Tenerife#Climbing",
      "revision_id": 5331441,
      "revised_at": "2026-08-20T05:02:31Z",
      "text": "Villa de Arico is the climbing capital of the island with two hostels catering for international climbing enthusiasts. There is a local climbing shop for all necessary equipment and numerous climbing routes in close range of the town, like along the Barranco La Puente just behind the town."
    },
    "tenerife-hotels": {
      "id": "tenerife-hotels",
      "source": "wikivoyage",
      "article": "Tenerife",
      "section": "Hotels",
      "url": "https://en.wikivoyage.org/wiki/Tenerife#Hotels",
      "revision_id": 5331441,
      "revised_at": "2026-08-20T05:02:31Z",
      "text": "Tenerife is an immensely popular holiday destination for many continental Europeans, and therefore hotel accommodation is in high demand. Expect to pay hefty rates for a nice room close to the historic centre of San Cristóbal de La Laguna or La Orotava. A less glorious but more budget friendly alternative is searching for a hotel room in Puerto de la Cruz, where high rise hotel blocks were built in the 1960s and 1970s to accommodate for slob tourists."
    },
    "tenerife-safe": {
      "id": "tenerife-safe",
      "source": "wikivoyage",
      "article": "Tenerife",
      "section": "Pickpocketing",
      "url": "https://en.wikivoyage.org/wiki/Tenerife#Pickpocketing",
      "revision_id": 5331441,
      "revised_at": "2026-08-20T05:02:31Z",
      "text": "Tenerife is generally a safe place to visit but as always, beware of pickpockets. Do not take electrical devices, credit cards or large amounts of cash to the beach if you plan to leave your goods unattended while swimming. Take note that when walking through Playas De Las Americas, there is a lot of clubs round here and some drunkenness in the night hours. Many mobile phones have already been snatched around the island from drunken lads, especially at night. Taxis are widely available, and not too badly priced."
    },
    "waterval-climb": {
      "id": "waterval-climb",
      "source": "wikivoyage",
      "article": "Waterval Boven",
      "section": "Do",
      "url": "https://en.wikivoyage.org/wiki/Waterval_Boven#Do",
      "revision_id": 5427994,
      "revised_at": "2026-11-11T21:48:10Z",
      "text": "Rock climbers discovered the quartzite cliffs of the area in 1991 and Waterval Boven has since become a major attraction to the domestic and international climbing community. With over 600 sport routes and a 150 traditional lines there is enough climbing to make you come back for more."
    },
    "waterval-sleep": {
      "id": "waterval-sleep",
      "source": "wikivoyage",
      "article": "Waterval Boven",
      "section": "Sleep",
      "url": "https://en.wikivoyage.org/wiki/Waterval_Boven#Sleep",
      "revision_id": 5427994,
      "revised_at": "2026-11-11T21:48:10Z",
      "text": "Accommodation on offer ranges from luxury lodges to backpacker style budget accommodation."
    },
    "hampi-lead": {
      "id": "hampi-lead",
      "source": "wikivoyage",
      "article": "Hampi",
      "section": "Understand",
      "url": "https://en.wikivoyage.org/wiki/Hampi#Understand",
      "revision_id": 5444433,
      "revised_at": "2026-11-30T01:45:52Z",
      "text": "Hampi is well worth at least one visit. The area is simply stunning and you will be in awe of the millions of boulders surrounding the area, many of which are scaled by climbers from all over the world. Within this landscape lies a little oasis with lush palm, banana, and mango trees and rice paddies nestled near the river."
    },
    "hampi-stay": {
      "id": "hampi-stay",
      "source": "wikivoyage",
      "article": "Hampi",
      "section": "Sleep",
      "url": "https://en.wikivoyage.org/wiki/Hampi#Sleep",
      "revision_id": 5444433,
      "revised_at": "2026-11-30T01:45:52Z",
      "text": "Wanderlust: Nice, well-maintained and clean bungalows, each with their own toilet. Close to the stream and boulder areas. Favourite hangout place for climbers. [₹1500 per cottage]"
    },
    "hampi-weather": {
      "id": "hampi-weather",
      "source": "wikivoyage",
      "article": "Hampi",
      "section": "Get around",
      "url": "https://en.wikivoyage.org/wiki/Hampi#Get_around",
      "revision_id": 5444433,
      "revised_at": "2026-11-30T01:45:52Z",
      "text": "Do note that the weather in Hampi can be a big factor. With all the boulders, big and small around, with soil from years of erosion, there is a lot of dust that blows in the air. There are open spaces with strong winds and while the wind keeps you pleasant, you can have a lot of dust blowing into your nose and mouth. In many of the monument areas, there are no trees or anything to provide shade (except the monuments themselves). So walking or cycling around the area involves a lot of exposure to direct sunlight. Keep your sunblock creams, hats, wet towels around your neck and bottles of water with you all the time."
    },
    "tonsai-season": {
      "id": "tonsai-season",
      "source": "wikivoyage",
      "article": "Ton Sai",
      "section": "Rock climbing",
      "url": "https://en.wikivoyage.org/wiki/Ton_Sai#Rock_climbing",
      "revision_id": 5420328,
      "revised_at": "2026-11-05T17:26:09Z",
      "text": "The best time to climb is probably during the winter months when its cooler, but it can get crowded, especially at Christmas. The rest of the year its either very hot or raining, and many places shut down in low season. However there are often windows of beautiful weather during the monsoon and the rock usually dries quickly."
    },
    "tonsai-getin": {
      "id": "tonsai-getin",
      "source": "wikivoyage",
      "article": "Ton Sai",
      "section": "Get in",
      "url": "https://en.wikivoyage.org/wiki/Ton_Sai#Get_in",
      "revision_id": 5420328,
      "revised_at": "2026-11-05T17:26:09Z",
      "text": "There's no easy overland access to Ton Sai, so all visitors arrive by boat. There is however a difficult trek that will take 1.5 hours from Ao Nang, but it's not recommended when you are carrying luggage, and people using this route are regularly attacked by gangs of wild monkeys. There is a half-hour trail from east Rai Leh, also not recommended when carrying luggage, but without gangs of wild monkeys to worry about. At low tide, there is a somewhat difficult scramble between the north end of West Rail Leh Beach through to Ton Sai's easternmost stretch of beach. Rai Leh is a five minute longtail ride, necessary at high tide, while longtails from Ao Nang to Rai Leh will also stop at Ton Sai. Boats between Ton Sai and Rai Leh generally don't run at night."
    },
    "tonsai-bolts": {
      "id": "tonsai-bolts",
      "source": "wikivoyage",
      "article": "Ton Sai",
      "section": "Rock climbing",
      "url": "https://en.wikivoyage.org/wiki/Ton_Sai#Rock_climbing",
      "revision_id": 5420328,
      "revised_at": "2026-11-05T17:26:09Z",
      "text": "Almost all the routes are sport climbs on limestone rock, and are usually well-protected. Because of the proximity of the sea, the bolts tend to rust, so it's worth sticking to new or rebolted routes. There are some climbs that are entirely protected by slings and sometimes these are worn through, so bring some extra slings or buy some. You can also buy an excellent guidebook for the whole of Thailand at any of the climbing shops. It has dates and safety ratings for each climb, which is very useful. Beware of local copies with inaccurate info."
    },
    "raileh-grade": {
      "id": "raileh-grade",
      "source": "wikivoyage",
      "article": "Rai Leh",
      "section": "Climbing",
      "url": "https://en.wikivoyage.org/wiki/Rai_Leh#Climbing",
      "revision_id": 5459177,
      "revised_at": "2026-12-14T03:26:34Z",
      "text": "Climbing is graded on the French scale, most is steep and challenging with only limited possibilities for beginners. Due to the corrosive nature of the seaside location, the steel bolts may be of questionable integrity, bolt failure is not uncommon here, and threads (rope tied through holes in the rock) may be of questionable integrity as well. Overall the rock quality is superb; however, like everywhere else, you will find the occasional loose section including the famed Rai Leh stalactites."
    },
    "tenerife-climate": {
      "id": "tenerife-climate",
      "source": "wikivoyage",
      "article": "Tenerife",
      "section": "Climate",
      "url": "https://en.wikivoyage.org/wiki/Tenerife#Climate",
      "revision_id": 5331441,
      "revised_at": "2026-08-20T05:02:31Z",
      "text": "The Atlantic ocean absorbs heat in summer and releases it in winter, granting Tenerife fairly constant temperatures throughout the year, with typically less than 10° difference between summer and winter. In combination with its proximity to the equator, this results in mild temperatures from fall to spring, and hot temperatures in summer (June to September). Fortunately the ocean winds cool the island down, and at higher elevations the temperatures are very mild even when the low laying parts of the island succumb under a scorching heat."
    },
    "tenerife-rock": {
      "id": "tenerife-rock",
      "source": "wikivoyage",
      "article": "Tenerife",
      "section": "Climbing",
      "url": "https://en.wikivoyage.org/wiki/Tenerife#Climbing",
      "revision_id": 5331441,
      "revised_at": "2026-08-20T05:02:31Z",
      "text": "Get some professional advice before heading out anywhere for climbing. The rocks on the Canary Islands are very sharp, even the sandy ones. Some people have lost their finger tips due to going out too carelessly. Loose rocks and boulders can also be a problem within the local environment."
    },
    "adv-india": {
      "id": "adv-india",
      "source": "advisory",
      "article": "India travel advisory",
      "section": "Advisory summary",
      "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.ind.html",
      "revision_id": null,
      "revised_at": "2025-06-15T20:00:00-04:00",
      "text": "Violent crimes, including sexual assault, happen at tourist sites and other locations."
    }
  },
  "lead": [
    {
      "index": 0,
      "text": "Ton Sai fits best. ",
      "cite": null
    },
    {
      "index": 1,
      "text": "Winter is probably the best time to climb there",
      "cite": {
        "passage_id": "tonsai-season",
        "start": 0,
        "end": 75,
        "quote": "The best time to climb is probably during the winter months when its cooler"
      }
    },
    {
      "index": 2,
      "text": ", and ",
      "cite": null
    },
    {
      "index": 3,
      "text": "it is easy to turn up alone and meet a partner",
      "cite": {
        "passage_id": "tonsai-partner",
        "start": 280,
        "end": 388,
        "quote": "It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone"
      }
    },
    {
      "index": 4,
      "text": ". ",
      "cite": null
    },
    {
      "index": 5,
      "text": "Rai Leh is five minutes away by longtail boat",
      "cite": {
        "passage_id": "tonsai-getin",
        "start": 570,
        "end": 608,
        "quote": "Rai Leh is a five minute longtail ride"
      }
    },
    {
      "index": 6,
      "text": " and has ",
      "cite": null
    },
    {
      "index": 7,
      "text": "over seven hundred bolted routes",
      "cite": {
        "passage_id": "raileh-climb",
        "start": 79,
        "end": 130,
        "quote": "over seven hundred bolted routes up limestone faces"
      }
    },
    {
      "index": 8,
      "text": ".",
      "cite": null
    }
  ],
  "claims": [
    {
      "place_id": "ton-sai",
      "need_id": "climbing",
      "kind": "support",
      "text": "As many routes as Rai Leh, with a number of climbing schools and guide companies.",
      "cite": {
        "passage_id": "tonsai-routes",
        "start": 36,
        "end": 140,
        "quote": "Ton Sai offering as many routes as Rai Leh, and hosting a number of climbing schools and guide companies"
      }
    },
    {
      "place_id": "ton-sai",
      "need_id": "budget",
      "kind": "support",
      "text": "Rooms can be had for a few hundred baht a night.",
      "cite": {
        "passage_id": "raileh-budget",
        "start": 136,
        "end": 260,
        "quote": "try neighbouring Ton Sai Beach, a ten min walk or one min longtail ride, where rooms can be had for a few hundred baht/night"
      }
    },
    {
      "place_id": "ton-sai",
      "need_id": "budget",
      "kind": "support",
      "text": "A gear package with rope, shoes, harnesses and guidebook usually costs around 800 baht.",
      "cite": {
        "passage_id": "tonsai-partner",
        "start": 108,
        "end": 279,
        "quote": "Shops usually give you a package consisting of a guidebook, 14 quickdraws, a 60 m rope, 2 harnesses, 2 chalk bags and 2 pairs of shoes. This usually costs around 800 baht."
      }
    },
    {
      "place_id": "ton-sai",
      "need_id": "alone",
      "kind": "support",
      "text": "Partners are easy to find, so you can turn up alone. Be careful who you climb with.",
      "cite": {
        "passage_id": "tonsai-partner",
        "start": 280,
        "end": 432,
        "quote": "It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone but do be careful about who you climb with."
      }
    },
    {
      "place_id": "ton-sai",
      "need_id": "warm",
      "kind": "support",
      "text": "Winter is cooler than the rest of the year and probably the best time to climb.",
      "cite": {
        "passage_id": "tonsai-season",
        "start": 0,
        "end": 75,
        "quote": "The best time to climb is probably during the winter months when its cooler"
      }
    },
    {
      "place_id": "ton-sai",
      "need_id": "climbing",
      "kind": "caution",
      "text": "Bolts rust near the sea. Stick to new or rebolted routes.",
      "cite": {
        "passage_id": "tonsai-bolts",
        "start": 90,
        "end": 200,
        "quote": "Because of the proximity of the sea, the bolts tend to rust, so it's worth sticking to new or rebolted routes."
      }
    },
    {
      "place_id": "rai-leh",
      "need_id": "climbing",
      "kind": "support",
      "text": "Over seven hundred bolted limestone routes, perhaps the best winter sport climbing in the world.",
      "cite": {
        "passage_id": "raileh-climb",
        "start": 11,
        "end": 130,
        "quote": "perhaps the best winter sport rock climbing area in the world, with over seven hundred bolted routes up limestone faces"
      }
    },
    {
      "place_id": "rai-leh",
      "need_id": "budget",
      "kind": "support",
      "text": "Room prices typically double from November to April.",
      "cite": {
        "passage_id": "raileh-sleep",
        "start": 204,
        "end": 273,
        "quote": "Prices typically double during high season (November-April inclusive)"
      }
    },
    {
      "place_id": "rai-leh",
      "need_id": "alone",
      "kind": "support",
      "text": "Guide operators run introductory courses and rent out belay partners.",
      "cite": {
        "passage_id": "raileh-guides",
        "start": 54,
        "end": 134,
        "quote": "services ranging from introductory rock climbing courses to rent-a-belay partner"
      }
    },
    {
      "place_id": "rai-leh",
      "need_id": "climbing",
      "kind": "caution",
      "text": "Most climbing is steep, with few options for beginners.",
      "cite": {
        "passage_id": "raileh-grade",
        "start": 40,
        "end": 115,
        "quote": "most is steep and challenging with only limited possibilities for beginners"
      }
    },
    {
      "place_id": "tenerife",
      "need_id": "climbing",
      "kind": "support",
      "text": "Villa de Arico is the climbing capital: two hostels for climbers, a gear shop and routes close to town.",
      "cite": {
        "passage_id": "tenerife-climb",
        "start": 0,
        "end": 233,
        "quote": "Villa de Arico is the climbing capital of the island with two hostels catering for international climbing enthusiasts. There is a local climbing shop for all necessary equipment and numerous climbing routes in close range of the town"
      }
    },
    {
      "place_id": "tenerife",
      "need_id": "budget",
      "kind": "support",
      "text": "Hotels in Puerto de la Cruz are the more budget friendly choice.",
      "cite": {
        "passage_id": "tenerife-hotels",
        "start": 274,
        "end": 357,
        "quote": "more budget friendly alternative is searching for a hotel room in Puerto de la Cruz"
      }
    },
    {
      "place_id": "tenerife",
      "need_id": "alone",
      "kind": "support",
      "text": "Generally a safe place to visit. Beware of pickpockets.",
      "cite": {
        "passage_id": "tenerife-safe",
        "start": 0,
        "end": 81,
        "quote": "Tenerife is generally a safe place to visit but as always, beware of pickpockets."
      }
    },
    {
      "place_id": "tenerife",
      "need_id": "warm",
      "kind": "support",
      "text": "Temperatures are mild from fall to spring.",
      "cite": {
        "passage_id": "tenerife-climate",
        "start": 270,
        "end": 307,
        "quote": "mild temperatures from fall to spring"
      }
    },
    {
      "place_id": "tenerife",
      "need_id": "climbing",
      "kind": "caution",
      "text": "The rock is very sharp. Get professional advice before you climb.",
      "cite": {
        "passage_id": "tenerife-rock",
        "start": 0,
        "end": 117,
        "quote": "Get some professional advice before heading out anywhere for climbing. The rocks on the Canary Islands are very sharp"
      }
    },
    {
      "place_id": "waterval-boven",
      "need_id": "climbing",
      "kind": "support",
      "text": "Over 600 sport routes and 150 traditional lines on quartzite cliffs.",
      "cite": {
        "passage_id": "waterval-climb",
        "start": 175,
        "end": 229,
        "quote": "With over 600 sport routes and a 150 traditional lines"
      }
    },
    {
      "place_id": "waterval-boven",
      "need_id": "budget",
      "kind": "support",
      "text": "Places to stay range from luxury lodges to backpacker style.",
      "cite": {
        "passage_id": "waterval-sleep",
        "start": 23,
        "end": 89,
        "quote": "ranges from luxury lodges to backpacker style budget accommodation"
      }
    },
    {
      "place_id": "hampi",
      "need_id": "climbing",
      "kind": "support",
      "text": "Millions of boulders, many of them scaled by climbers from all over the world.",
      "cite": {
        "passage_id": "hampi-lead",
        "start": 98,
        "end": 201,
        "quote": "millions of boulders surrounding the area, many of which are scaled by climbers from all over the world"
      }
    },
    {
      "place_id": "hampi",
      "need_id": "budget",
      "kind": "support",
      "text": "Bungalows that climbers favour, close to the boulders, are listed at ₹1500 a cottage.",
      "cite": {
        "passage_id": "hampi-stay",
        "start": 83,
        "end": 179,
        "quote": "Close to the stream and boulder areas. Favourite hangout place for climbers. [₹1500 per cottage]"
      }
    },
    {
      "place_id": "hampi",
      "need_id": "warm",
      "kind": "support",
      "text": "There is little shade, so walking around means a lot of direct sun.",
      "cite": {
        "passage_id": "hampi-weather",
        "start": 433,
        "end": 517,
        "quote": "So walking or cycling around the area involves a lot of exposure to direct sunlight."
      }
    },
    {
      "place_id": "hampi",
      "need_id": "alone",
      "kind": "caution",
      "text": "The US advisory says violent crime, including sexual assault, happens at tourist sites.",
      "cite": {
        "passage_id": "adv-india",
        "start": 0,
        "end": 86,
        "quote": "Violent crimes, including sexual assault, happen at tourist sites and other locations."
      }
    }
  ],
  "not_checked": "Flight prices are not in these sources, so the $1,500 limit is not checked."
}
```

<!-- /example -->

### Complete example, search only

A question without a month, on a day when the limit is reached.

<!-- example:search-only -->

```json
{
  "id": "ans_aurora_search",
  "question": "Where can I see the northern lights?",
  "mode": "search_only",
  "reason": "daily_limit",
  "resets_at": "2026-12-24T00:00:00Z",
  "month": null,
  "phrases": [],
  "needs": [],
  "created_at": "2026-12-23T14:00:00Z",
  "outcome": "answered",
  "places": [
    {
      "rank": 1,
      "place": {
        "id": "tromso",
        "name": "Tromsø",
        "kind": "town",
        "region": "Troms",
        "country": "Norway",
        "article_url": "https://en.wikivoyage.org/wiki/Troms%C3%B8",
        "revised_at": "2026-12-18T00:59:38Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": -2.9,
              "low_c": -7.9,
              "wet_days": 16
            },
            {
              "high_c": -1.6,
              "low_c": -6.5,
              "wet_days": 15
            },
            {
              "high_c": -0.1,
              "low_c": -5.3,
              "wet_days": 18
            },
            {
              "high_c": 2.3,
              "low_c": -3.7,
              "wet_days": 19
            },
            {
              "high_c": 8.1,
              "low_c": 1.8,
              "wet_days": 17
            },
            {
              "high_c": 14.5,
              "low_c": 7.8,
              "wet_days": 18
            },
            {
              "high_c": 17.9,
              "low_c": 10.8,
              "wet_days": 14
            },
            {
              "high_c": 16.8,
              "low_c": 10.4,
              "wet_days": 18
            },
            {
              "high_c": 11.9,
              "low_c": 6.5,
              "wet_days": 17
            },
            {
              "high_c": 4.7,
              "low_c": 0.5,
              "wet_days": 20
            },
            {
              "high_c": -0.2,
              "low_c": -4.3,
              "wet_days": 17
            },
            {
              "high_c": -3.2,
              "low_c": -8.2,
              "wet_days": 13
            }
          ]
        },
        "advisory": {
          "country": "Norway",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-07-05T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.nor.html"
        }
      },
      "matches": [
        {
          "passage_id": "tromso-lead",
          "start": 0,
          "end": 72,
          "quote": "one of the best places to view the spectacular Northern Lights in winter"
        },
        {
          "passage_id": "tromso-hours",
          "start": 0,
          "end": 52,
          "quote": "The aurora is visible mostly between 18:00 and 00:00"
        }
      ]
    },
    {
      "rank": 2,
      "place": {
        "id": "abisko",
        "name": "Abisko",
        "kind": "town",
        "region": "Swedish Lapland",
        "country": "Sweden",
        "article_url": "https://en.wikivoyage.org/wiki/Abisko_and_Bj%C3%B6rkliden",
        "revised_at": "2026-12-16T06:00:21Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": -5.9,
              "low_c": -12,
              "wet_days": 14
            },
            {
              "high_c": -4.5,
              "low_c": -10.2,
              "wet_days": 16
            },
            {
              "high_c": -2.4,
              "low_c": -8.2,
              "wet_days": 18
            },
            {
              "high_c": 0.3,
              "low_c": -5.2,
              "wet_days": 16
            },
            {
              "high_c": 6.5,
              "low_c": 0.5,
              "wet_days": 15
            },
            {
              "high_c": 13.7,
              "low_c": 6.6,
              "wet_days": 14
            },
            {
              "high_c": 17.3,
              "low_c": 9.9,
              "wet_days": 13
            },
            {
              "high_c": 15.1,
              "low_c": 8.7,
              "wet_days": 16
            },
            {
              "high_c": 10.4,
              "low_c": 5.2,
              "wet_days": 17
            },
            {
              "high_c": 3.5,
              "low_c": -0.3,
              "wet_days": 19
            },
            {
              "high_c": -0.9,
              "low_c": -5.2,
              "wet_days": 15
            },
            {
              "high_c": -5.2,
              "low_c": -10.9,
              "wet_days": 15
            }
          ]
        },
        "advisory": {
          "country": "Sweden",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "terrorism",
          "issued_at": "2026-05-17T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.swe.html"
        }
      },
      "matches": [
        {
          "passage_id": "abisko-see",
          "start": 0,
          "end": 148,
          "quote": "Abisko is a great place to observe Northern lights thanks to the location within the Auroral belt and its relatively dry climate and low cloudiness."
        }
      ]
    },
    {
      "rank": 3,
      "place": {
        "id": "fairbanks",
        "name": "Fairbanks",
        "kind": "town",
        "region": "Alaska",
        "country": "United States",
        "article_url": "https://en.wikivoyage.org/wiki/Fairbanks",
        "revised_at": "2026-10-25T08:45:25Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": -12.8,
              "low_c": -19.7,
              "wet_days": 6
            },
            {
              "high_c": -11.3,
              "low_c": -19.8,
              "wet_days": 8
            },
            {
              "high_c": -3.6,
              "low_c": -14.6,
              "wet_days": 4
            },
            {
              "high_c": 4.6,
              "low_c": -7,
              "wet_days": 7
            },
            {
              "high_c": 14.7,
              "low_c": 3.2,
              "wet_days": 8
            },
            {
              "high_c": 22.2,
              "low_c": 11,
              "wet_days": 8
            },
            {
              "high_c": 22.4,
              "low_c": 12.7,
              "wet_days": 12
            },
            {
              "high_c": 18,
              "low_c": 9.9,
              "wet_days": 18
            },
            {
              "high_c": 11.5,
              "low_c": 3.9,
              "wet_days": 12
            },
            {
              "high_c": 2.1,
              "low_c": -3.7,
              "wet_days": 10
            },
            {
              "high_c": -9.1,
              "low_c": -15,
              "wet_days": 8
            },
            {
              "high_c": -15.4,
              "low_c": -22.8,
              "wet_days": 10
            }
          ]
        },
        "advisory": null
      },
      "matches": [
        {
          "passage_id": "fairbanks-lights",
          "start": 64,
          "end": 151,
          "quote": "The northern lights are best seen between September and Mid-April on cold clear nights."
        }
      ]
    },
    {
      "rank": 4,
      "place": {
        "id": "yellowknife",
        "name": "Yellowknife",
        "kind": "town",
        "region": "Northwest Territories",
        "country": "Canada",
        "article_url": "https://en.wikivoyage.org/wiki/Yellowknife",
        "revised_at": "2026-11-07T04:32:10Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": -19.5,
              "low_c": -25.4,
              "wet_days": 5
            },
            {
              "high_c": -21.6,
              "low_c": -28,
              "wet_days": 4
            },
            {
              "high_c": -13.2,
              "low_c": -21.1,
              "wet_days": 3
            },
            {
              "high_c": -0.9,
              "low_c": -8.8,
              "wet_days": 3
            },
            {
              "high_c": 12,
              "low_c": 1.6,
              "wet_days": 6
            },
            {
              "high_c": 18.8,
              "low_c": 8.7,
              "wet_days": 5
            },
            {
              "high_c": 22,
              "low_c": 14,
              "wet_days": 6
            },
            {
              "high_c": 20.1,
              "low_c": 12.7,
              "wet_days": 8
            },
            {
              "high_c": 14.1,
              "low_c": 8,
              "wet_days": 7
            },
            {
              "high_c": 4.3,
              "low_c": -0.2,
              "wet_days": 9
            },
            {
              "high_c": -7.2,
              "low_c": -12.6,
              "wet_days": 10
            },
            {
              "high_c": -18.9,
              "low_c": -24.8,
              "wet_days": 7
            }
          ]
        },
        "advisory": {
          "country": "Canada",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-06-04T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.can.html"
        }
      },
      "matches": [
        {
          "passage_id": "yellowknife-see",
          "start": 303,
          "end": 492,
          "quote": "There are many tour companies that offer different ways of seeing the Aurora Borealis, such as by snowmobile, sled dog expedition, photography workshops and tractor rides to various lodges."
        }
      ]
    },
    {
      "rank": 5,
      "place": {
        "id": "rovaniemi",
        "name": "Rovaniemi",
        "kind": "town",
        "region": "Finnish Lapland",
        "country": "Finland",
        "article_url": "https://en.wikivoyage.org/wiki/Rovaniemi",
        "revised_at": "2026-11-23T03:19:37Z",
        "climate": {
          "at": null,
          "months": [
            {
              "high_c": -6.4,
              "low_c": -12.2,
              "wet_days": 11
            },
            {
              "high_c": -5.3,
              "low_c": -10.8,
              "wet_days": 9
            },
            {
              "high_c": -0.8,
              "low_c": -8,
              "wet_days": 9
            },
            {
              "high_c": 4.2,
              "low_c": -4.4,
              "wet_days": 9
            },
            {
              "high_c": 11.7,
              "low_c": 1.9,
              "wet_days": 9
            },
            {
              "high_c": 18.7,
              "low_c": 9.8,
              "wet_days": 12
            },
            {
              "high_c": 21.3,
              "low_c": 12.8,
              "wet_days": 13
            },
            {
              "high_c": 18.7,
              "low_c": 11,
              "wet_days": 15
            },
            {
              "high_c": 13.1,
              "low_c": 6.9,
              "wet_days": 12
            },
            {
              "high_c": 4.8,
              "low_c": 0.2,
              "wet_days": 15
            },
            {
              "high_c": -2,
              "low_c": -6.9,
              "wet_days": 10
            },
            {
              "high_c": -4.8,
              "low_c": -10.4,
              "wet_days": 14
            }
          ]
        },
        "advisory": {
          "country": "Finland",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-03-12T20:00:00-04:00",
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.fin.html"
        }
      },
      "matches": [
        {
          "passage_id": "rovaniemi-see",
          "start": 0,
          "end": 62,
          "quote": "In winter auroras are seen on most nights if the sky is clear."
        }
      ]
    }
  ],
  "passages": {
    "tromso-lead": {
      "id": "tromso-lead",
      "source": "wikivoyage",
      "article": "Tromsø",
      "section": "Introduction",
      "url": "https://en.wikivoyage.org/wiki/Troms%C3%B8",
      "revision_id": 5462987,
      "revised_at": "2026-12-18T00:59:38Z",
      "text": "one of the best places to view the spectacular Northern Lights in winter."
    },
    "tromso-hours": {
      "id": "tromso-hours",
      "source": "wikivoyage",
      "article": "Tromsø",
      "section": "Aurora",
      "url": "https://en.wikivoyage.org/wiki/Troms%C3%B8#Aurora",
      "revision_id": 5462987,
      "revised_at": "2026-12-18T00:59:38Z",
      "text": "The aurora is visible mostly between 18:00 and 00:00, occasionally between 16:00 and 02:00."
    },
    "abisko-see": {
      "id": "abisko-see",
      "source": "wikivoyage",
      "article": "Abisko and Björkliden",
      "section": "See",
      "url": "https://en.wikivoyage.org/wiki/Abisko_and_Bj%C3%B6rkliden#See",
      "revision_id": 5461171,
      "revised_at": "2026-12-16T06:00:21Z",
      "text": "Abisko is a great place to observe Northern lights thanks to the location within the Auroral belt and its relatively dry climate and low cloudiness. Aurora Sky Station (a part of STF Abisko Mountain Station) is located on the top of the mountain Nuolja and can be reached by a 10 min walk from STF Mountain Station and from there by a chair-lift."
    },
    "fairbanks-lights": {
      "id": "fairbanks-lights",
      "source": "wikivoyage",
      "article": "Fairbanks",
      "section": "Activities",
      "url": "https://en.wikivoyage.org/wiki/Fairbanks#Activities",
      "revision_id": 5401868,
      "revised_at": "2026-10-25T08:45:25Z",
      "text": "Fairbanks is one of the best places to see the northern lights. The northern lights are best seen between September and Mid-April on cold clear nights."
    },
    "yellowknife-see": {
      "id": "yellowknife-see",
      "source": "wikivoyage",
      "article": "Yellowknife",
      "section": "See",
      "url": "https://en.wikivoyage.org/wiki/Yellowknife#See",
      "revision_id": 5422897,
      "revised_at": "2026-11-07T04:32:10Z",
      "text": "This is the one thing that you must see (however, it is best seen in wintertime, when the nights are long, and they cannot be seen at all during the short \"white nights\" around the summer solstice when the sun never dips far enough below the horizon for long enough for it to get darker than twilight). There are many tour companies that offer different ways of seeing the Aurora Borealis, such as by snowmobile, sled dog expedition, photography workshops and tractor rides to various lodges."
    },
    "rovaniemi-see": {
      "id": "rovaniemi-see",
      "source": "wikivoyage",
      "article": "Rovaniemi",
      "section": "See",
      "url": "https://en.wikivoyage.org/wiki/Rovaniemi#See",
      "revision_id": 5438205,
      "revised_at": "2026-11-23T03:19:37Z",
      "text": "In winter auroras are seen on most nights if the sky is clear."
    }
  },
  "lead": [],
  "claims": [],
  "not_checked": null
}
```

<!-- /example -->

## 3. A place

`GET /v1/places/{id}?answer={answer_id}` returns:

| Field      | Notes                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------- |
| `place`    | As above                                                                                  |
| `passages` | An array, in the article's order: the 5 to 12 most useful, introduction first             |
| `cites`    | The cites of that answer that fall in these passages, to mark them. `[]` without `answer` |
| `question` | The answer's question, or `null`                                                          |

`404` with `place_not_found` for an unknown place. An unknown or expired `answer` is
not an error: send the place with `cites: []` and `question: null`.

## 4. Home page

`GET /v1/places/featured` returns `{"places": [{"id", "name", "climate"}]}`: 10 to 14
places over a wide spread of climates, each with a non-null `climate`. The visitor
re-orders them by month in the browser. It changes rarely, so
`cache-control: public, max-age=3600` is good.

## 5. Recently changed places

`GET /v1/changes?limit=50&cursor=…`, newest first. The home page asks for 5.

- `note` is the editor's own summary, cleaned. `null` when there is none: the page then
  says which section changed, or only the size.
- `bytes` is the change in length and may be negative.
- `place_id` is set when we have a page for the article, otherwise `null`.
- The page groups by day in UTC and does not poll. One `GET` for each visit.

<!-- example:changes -->

```json
{
  "items": [
    {
      "id": "5470143",
      "article": "Bacolor",
      "place_id": null,
      "section": "Eat",
      "note": "Added listing for Granda's Sweets & Delicacies",
      "bytes": 410,
      "edited_at": "2026-12-23T08:38:24Z",
      "url": "https://en.wikivoyage.org/w/index.php?diff=5470143"
    },
    {
      "id": "5470136",
      "article": "Bacolor",
      "place_id": null,
      "section": "Sleep",
      "note": "Added listing for Vicsville Private Villas & Resort",
      "bytes": 329,
      "edited_at": "2026-12-23T08:30:38Z",
      "url": "https://en.wikivoyage.org/w/index.php?diff=5470136"
    },
    {
      "id": "5470111",
      "article": "Căușeni",
      "place_id": null,
      "section": "Drink",
      "note": null,
      "bytes": 3894,
      "edited_at": "2026-12-23T08:14:06Z",
      "url": "https://en.wikivoyage.org/w/index.php?diff=5470111"
    }
  ],
  "next_cursor": "opaque"
}
```

<!-- /example -->

## 6. Saved trips

Signed in only; `401` otherwise.

| Call                                  | Reply                                                                                                                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/trips?cursor=…`              | A page of summaries, newest first                                                                                                                                            |
| `POST /v1/trips` with `{"answer_id"}` | `201` with the summary. `200` with the existing one if that answer is saved already, so a double press is harmless. `409` with `answer_not_written` for a search-only answer |
| `GET /v1/trips/{id}`                  | `{"id", "saved_at", "answer"}`, where `answer` is the complete answer                                                                                                        |
| `DELETE /v1/trips/{id}`               | `204`                                                                                                                                                                        |
| `POST /v1/trips/{id}/restore`         | `200` with the summary and its old `saved_at`, for the Undo button. It has to work for at least 1 minute after the delete                                                    |

**A trip keeps the answer as it was that day**, passages included. The guide changes
about 650 times a day, so reading passages live would move the marked words. The page
says "This is the answer as it was that day."

`high_c` is the daytime high for the asked month, `null` when `month` is.

<!-- example:trips -->

```json
{
  "items": [
    {
      "id": "trip-climbing",
      "saved_at": "2026-12-22T18:40:00Z",
      "answer_id": "ans_climbing",
      "question": "Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone",
      "month": 2,
      "places": [
        {
          "id": "ton-sai",
          "name": "Ton Sai",
          "high_c": 32.4
        },
        {
          "id": "rai-leh",
          "name": "Rai Leh",
          "high_c": 32.4
        },
        {
          "id": "tenerife",
          "name": "Tenerife",
          "high_c": 21.7
        },
        {
          "id": "waterval-boven",
          "name": "Waterval Boven",
          "high_c": 23.9
        },
        {
          "id": "hampi",
          "name": "Hampi",
          "high_c": 34
        }
      ]
    },
    {
      "id": "trip-japan",
      "saved_at": "2026-12-20T09:15:00Z",
      "answer_id": "ans_japan",
      "question": "Old temples and autumn leaves in Japan in November, on my own, easy to see on foot",
      "month": 11,
      "places": [
        {
          "id": "nara",
          "name": "Nara",
          "high_c": 17
        },
        {
          "id": "nikko",
          "name": "Nikko",
          "high_c": 12.4
        },
        {
          "id": "kyoto",
          "name": "Kyoto",
          "high_c": 17.1
        },
        {
          "id": "kamakura",
          "name": "Kamakura",
          "high_c": 17.3
        }
      ]
    }
  ],
  "next_cursor": null
}
```

<!-- /example -->

## 7. Account

Sign-in, sessions, API keys and settings use go-boilerplate's routes as they are, with
these changes:

- `GET /v1/session` no longer needs `subscription`, `entitlements` or
  `public_config.billing_enabled`. Sending them is harmless.
- API key actions are `account:read`, `trips:read` and `trips:write`. `trips:write`
  includes reading. The goals and billing actions are gone from the interface.
- Deleting an account is no longer blocked by a subscription.

`GET /v1/content/docs` and `/v1/content/legal/{page}` stay as they are and are read by
the website's server, not the browser.

## What I am not sure the backend can provide

Most doubtful first. For each, what the interface does without it.

1. **Exact words in search-only mode.** Search finds passages, not phrases. Matches may
   come without offsets, and the page then shows the start of the passage unmarked. The
   screenshots show the better case, with exact words.
2. **Needs and phrases without the model.** Reading them out of the question is the
   model's job, so search-only is designed to live without them. The month is worth a
   simple word match.
3. **Quotes the model copies exactly.** Small models paraphrase. The service will likely
   have to find the nearest stretch of the passage itself and drop the claim when there
   is none. The interface never repairs a quote.
4. **A good `climate.at` for a country or region.** It needs a spot that suits the
   question. A fixed choice for each place (the capital, or the most visited town) is
   acceptable as long as it is named.
5. **`kind` and `region`.** Wikivoyage articles carry their type and parent, but names
   such as "Krabi Province" need a rule for which parent to use. `region` may be `null`.
6. **The advisory's `reason`.** It is only in the advisory's prose. `null` is fine, and
   the page then shows the level alone.
7. **Edit notes that are safe to show.** They are free text by strangers and can hold
   abuse, personal details or instructions aimed at a model. Please filter them, and send
   `null` when unsure.
8. **Streaming through the Cloudflare Tunnel.** Not tested by me. If the path buffers,
   everything arrives at once: still correct, but without the early places.
9. **Undo.** If keeping deleted trips is awkward, leave out `restore` and tell me; I will
   ask before removing instead.
