# How the website uses the API

This began as the website's wish list and now describes what the Go API really sends,
checked against `https://travelamulet-api.yashjani.com` on 23 December 2026. The API's own
documents are `docs/public-api.md` and `docs/session_swagger.yaml` in the backend repository;
when they disagree with this page, they are right.

- Types: `src/lib/api/travel-types.ts`. Calls: `src/lib/api/travel.ts` (browser) and
  `src/lib/api/travel-server.ts` (the website's server).
- The examples are made from the sample data by `bun scripts/api-examples.ts`. A test fails
  when they go stale.

## Rules for every reply

- JSON in `snake_case`. Errors are `application/problem+json` with a stable `code`.
- Unknown is `null`, and often a `…_status` field says why. The screens have a sentence for
  each reason.
- `month` counts from 1. `climate.months` has twelve entries, January first. Temperatures are
  Celsius; the website shows Fahrenheit.
- All text is plain text, never markup. A passage has line breaks; a line that starts with
  `- ` is a list item and a short line that ends with `:` was a small heading. The website
  sets them as such.
- A place's `id` is its page address (`waterval-boven`). Other ids are opaque.
- The browser sends cookies with every call, and `X-CSRF-Token` from `GET /v1/session` with
  every `POST`, `PATCH` and `DELETE`, signed in or not. A stale token (`403
invalid_csrf_token`) is read again and the request is sent once more.

## Who asks for what

| Data                                                                    | Asked by                                                                | Kept                                                                        |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Featured places, the example answer, the home page's changes, a place   | The website's server                                                    | 5 minutes, for everybody                                                    |
| A place opened from an answer, or without weather yet; the changes page | The website's server                                                    | Not kept                                                                    |
| A finished answer, opened by its id                                     | The website's server, for at most a second; without a reply the browser | Not on the server; in the browser as below                                  |
| Asking, older changes                                                   | The browser                                                             | Until the page is closed or 10 minutes unused. Never asked twice on its own |
| Saved trips                                                             | The browser                                                             | 30 seconds, then read again when the page gets the focus                    |

The website's server reads public pages, so they arrive whole, work without JavaScript, and an
unknown place is a real `404`. A finished answer needs no script file either, but it replaces the loading
page with a few lines of script in the page itself, so it does need JavaScript.

A place opened from an answer also reads that answer, at the same time and for at most one second: it
holds the matched passages and the other places. Without it the page shows less and nothing else.

## Quotes

Every claim names the exact words that support it:

| Field          | Meaning                                                                                   |
| -------------- | ----------------------------------------------------------------------------------------- |
| `passage_id`   | A key in the same reply's `passages`                                                      |
| `start`, `end` | Offsets into the passage's `text`, counted in **Unicode code points**. `end` is exclusive |
| `quote`        | The same words again                                                                      |

When `quote` is not at its offsets, the website shows the passage without a marker. It never
marks the wrong words. A claim whose passage is missing is not shown.

## The example on the home page

`GET /v1/answers/example` is a finished answer the API picks about once a day: the body of
`GET /v1/answers/{id}` and `generated_at`. The question can change, so it is always read from the reply.

- The home page shows the places that have a sentence, or the opening and the first place's claims
  when it is `written`. `src/lib/travel/example.ts` cuts it down on the server.
- `month` can be `null`; the years then show the month the page starts at.
- `404 example_not_ready`, any other failure, or no reply in 1.5 seconds: the page stands without it.
- "See all 5 places" opens it by its `id`, which asks nothing.

## 1. Ask a question

`POST /v1/answers` with `{"question": "…"}`, 1 to 400 characters, one line. The reply is a
stream of server-sent events, read with `fetch`.

| #   | Event        | How many                       | What the page does                             |
| --- | ------------ | ------------------------------ | ---------------------------------------------- |
| 1   | `answer`     | 1                              | Shows the question as the API has it           |
| 2   | `candidates` | 0 or 1, only with a model      | Shows what search found, without ranks         |
| 3   | `places`     | 1, or 0 when nothing was found | Shows places, climate, advisories and passages |
| 4   | `lead`       | 0 or more                      | Adds a piece of the opening paragraph          |
| 5   | `claim`      | 0 or more                      | Fills the table, one whole place at a time     |
| 6   | `done`       | 1, last                        | Offers to save, and says what was not checked  |

- `candidates` has the shape of `places`: up to five places of search, which the model has not judged
  yet. `places` replaces them and is matched by the place's `id`, because it can hold a place that was
  no candidate. The rows take the new order in one move, unless the reader has scrolled the page, or
  pressed or focused anything in the list: then nothing moves before "Show in order of fit".
- `done` with `no_information` and no `places` after `candidates`: none of them answers the question.
  They stay as the closest places that search found, and reading the answer by its id gives the same.
- `mode` may come before `done`: the model failed. Everything written goes, and the page
  becomes the search-only page.
- `error` may replace any later event. With places, they stay, with a button to ask again, and the page
  says that the fault is ours. It names the connection only when the stream or the request itself broke.
  Without, the page says what its `code` means, with the same button: `search_timeout` ("The
  search took too long."), `search_unavailable` or `internal_error`. The same codes can come as a
  `503`. The question was given back then, at most once a minute (`counted: false`), so trying again
  is free. **The website does not try again by itself**: the API asks for that, because repeats
  double its work when it is slow for everybody.
- A comment line comes every 10 seconds. After 35 seconds of silence the website takes the
  connection for broken.
- **After a broken stream** the website reads `GET /v1/answers/{id}` once. It is usually `404`,
  because the API stops its work when the reader leaves. Then the places stay and the visitor
  can ask again. The website never asks again on its own: a question costs part of an allowance.
- With the model, `answer` can take longer than 300 ms. The page shows the visitor's own words
  until then.
- `cached: true` means that the same question was answered in the last 24 hours. The `id`, the
  time and the wording are the first asker's.

### Fields of `answer`

| Field       | Notes                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------- |
| `mode`      | `written` or `search_only`                                                                                        |
| `reason`    | `null` when written, else `model_unavailable`, `visitor_limit` or `daily_limit`                                   |
| `resets_at` | When written answers return, for the two limits                                                                   |
| `month`     | The month asked about. `null` shows the whole year                                                                |
| `phrases`   | The question in pieces. One with a `need_id` leads to that column                                                 |
| `needs`     | The table's columns: `weather` is answered by the climate, `safety` also shows the advisory, `guide` shows claims |

### Search only

**Every answer is search only until a model is connected** (`reason: "model_unavailable"`).
The daily limits give the same page. It is not an error.

- `phrases` and `needs` are empty, so there is no table of needs.
- **Many matches carry `start`, `end` and `quote`**: the sentence closest to the question. A place
  leads with the first one that stands at its offsets, in quotation marks and never in yellow: the
  closest sentence proves nothing. The rest carry only `passage_id`, and the place opens with the
  first two lines of its best passage.
- A passage can be about 2,200 characters. It is one press away.
- `month` is found by its name in the question.
- "Nothing found" comes only when search finds nothing at all, so weak matches do appear.
- `not_checked` stands above the places, and the page adds that safety is not checked. Without it:
  "Not checked: budget and safety."
- `partial: true` in `done`: one of the two searches was too slow. A quiet line says so and offers to
  ask again. Missing means `false`.
- It cannot be saved (`409 answer_not_written`), so there is no Save button.

### Places

| Field                          | Notes                                                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `country`                      | `null` for a region that spans countries                                                                             |
| `region`                       | One step up, or `null`                                                                                               |
| `climate_status`               | `ok`, `no_location` (too large for one set of numbers) or `unavailable` (`climate_reason` says why)                  |
| `climate_reason`               | `null`, or why it is `unavailable`: `queued`, `daily_limit` or `failed`. See below                                   |
| `climate_retry_at`             | When the source's daily allowance starts again, for `daily_limit` only, else `null`. Shown in the visitor's own time |
| `climate.at`                   | The one fixed town that stands for a country or region                                                               |
| `climate.source`, `source_url` | **Named and linked wherever the numbers are shown** (CC BY 4.0)                                                      |
| `advisory_status`              | `ok`, `domestic`, `no_country`, `none_found` (does not mean safe) or `unavailable`                                   |
| `advisory.issued_at`           | Midnight UTC. Shown in UTC, or it would be a day early in America                                                    |
| `advisory.stale`               | The list could not be read for some days: the page adds `checked_at`                                                 |
| `matches`                      | 1 to 3 passages, best first. The page opens with the best one                                                        |

**Weather that is missing** (live since 25 December 2026):

| `climate_reason`              | What the website says                                                                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| `queued`                      | It is on its way. A place page offers to look again                                                       |
| `daily_limit`                 | Today's allowance of the free weather source is used up, and when it resets. No button: it could not work |
| `failed`, or an unknown value | It could not be read. No time is promised                                                                 |
| `null` or missing             | Only that there is none yet. Answers and trips from before that day have neither field                    |

A kept answer and a saved trip hold what was true when they were written, so after `climate_retry_at` a
`daily_limit` counts as no reason. A list without any weather says it once. The home page's example
and the other places on a place page leave the year out without a word.

### How it ends

`done` holds `outcome`, `not_checked` and `decline_reason`.

| `outcome`        | Places | The page                                                                                                                    |
| ---------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| `answered`       | 1 to 5 | The table or the matches. `not_checked` stands above the matches, below the table                                           |
| `no_information` | None   | "I don’t have good information on that", and `not_checked` says why                                                         |
| `no_information` | 1 to 5 | The same sentence above the matches. The model wrote, and too little of it held (`not_supported`). There is nothing to save |

- `decline_reason` is the same reason as a category. With `unknown_place` and `too_vague` the
  sentence stands alone, without "I don’t have good information on that": the question needs another
  word, and the guide was not found wanting.
- `suggested_question` comes with some `unknown_place`: the question with one name corrected. It is a
  link ("Did you mean …?") and is never asked by itself. Missing means `null`.
- **A place without a claim** in a written answer leaves the table when `done` arrives and is named
  below it. The page finds it by comparing `places` with `claims`, so it also works for saved trips.
- Answers and trips from before 24 December 2026 have no `decline_reason`, and no sentence with
  `no_information`. The page then uses its own.

### Refusals

| Status | `code`                                     | The page                                         |
| ------ | ------------------------------------------ | ------------------------------------------------ |
| 422    | `validation_error`, with `fields.question` | The message under the question, ready to change  |
| 429    | `rate_limited`, with `Retry-After`         | A button that counts down and works from then on |
| 503    | `search_unavailable`                       | Could not be loaded, try again                   |

### Example stream

The `places` event is shortened here. It is written out in the next example.

<!-- example:stream -->

```text
id: 1
event: answer
data: {"id":"ans_climbing","question":"Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone","mode":"written","reason":null,"resets_at":null,"month":2,"phrases":[{"text":"Somewhere ","need_id":null},{"text":"warm in February","need_id":"warm"},{"text":" with ","need_id":null},{"text":"good climbing","need_id":"climbing"},{"text":", ","need_id":null},{"text":"under $1,500 for a week","need_id":"budget"},{"text":", ","need_id":null},{"text":"safe to go alone","need_id":"alone"}],"needs":[{"id":"warm","label":"Warm in February","kind":"weather"},{"id":"climbing","label":"Good climbing","kind":"guide"},{"id":"budget","label":"Cost","kind":"guide"},{"id":"alone","label":"Going alone","kind":"safety"}],"created_at":"2026-12-23T14:00:00Z","cached":false,"expires_at":"2026-12-26T14:00:00Z"}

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

`GET /v1/answers/{id}`: the whole answer as one object, for 72 hours, then `404
answer_not_found`. Once an answer is finished its id joins the page's address
(`/answer?q=…&id=…`), so reloads and shared links read it. The website's server reads it first, so the
answer is in the page before its script; it never asks a question. `expires_at`, also in the `answer` event,
says until when; "Copy link" repeats it. When the answer is gone, the question in the address waits
in the box: it would cost whoever opened the link part of their allowance, so only Ask asks it.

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
  "cached": false,
  "expires_at": "2026-12-26T14:00:00Z",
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "Thailand",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-07-06T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.tha.html"
        },
        "advisory_status": "ok"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "Thailand",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-07-06T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.tha.html"
        },
        "advisory_status": "ok"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "Spain",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "terrorism and unrest",
          "issued_at": "2026-07-31T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.esp.html"
        },
        "advisory_status": "ok"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "South Africa",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "crime, terrorism, unrest, and kidnapping",
          "issued_at": "2025-05-26T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.zaf.html"
        },
        "advisory_status": "ok"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "India",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "crime and terrorism",
          "issued_at": "2025-06-15T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.ind.html"
        },
        "advisory_status": "ok"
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
  "cached": false,
  "expires_at": "2026-12-26T14:00:00Z",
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "Norway",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-07-05T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.nor.html"
        },
        "advisory_status": "ok"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "Sweden",
          "level": 2,
          "label": "Exercise Increased Caution",
          "reason": "terrorism",
          "issued_at": "2026-05-17T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.swe.html"
        },
        "advisory_status": "ok"
      },
      "matches": [
        {
          "passage_id": "abisko-see"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": null,
        "advisory_status": "domestic"
      },
      "matches": [
        {
          "passage_id": "fairbanks-lights"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "Canada",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-06-04T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.can.html"
        },
        "advisory_status": "ok"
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
          ],
          "first_year": 2021,
          "last_year": 2025,
          "source": "Open-Meteo.com",
          "source_url": "https://open-meteo.com/"
        },
        "climate_status": "ok",
        "climate_reason": null,
        "climate_retry_at": null,
        "advisory": {
          "country": "Finland",
          "level": 1,
          "label": "Exercise Normal Precautions",
          "reason": null,
          "issued_at": "2026-03-12T00:00:00Z",
          "checked_at": "2026-12-23T12:43:23Z",
          "stale": false,
          "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.fin.html"
        },
        "advisory_status": "ok"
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

`GET /v1/places/{id}?answer={answer_id}`. `404 place_not_found` for an unknown one.

| Field        | Notes                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------- |
| `breadcrumb` | From the continent to the place. A step without a page has `id: null`                         |
| `passages`   | Up to 12. `section` is the full path of headings, such as `Get in > By plane`                 |
| `cites`      | The answer's cites in these passages, to mark them. Empty for search results                  |
| `inside`     | Up to six places directly below this one; `[]` when there are none. Missing from an older API |
| `question`   | The answer's question, or `null`                                                              |

<!-- example:place -->

```json
{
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
      ],
      "first_year": 2021,
      "last_year": 2025,
      "source": "Open-Meteo.com",
      "source_url": "https://open-meteo.com/"
    },
    "climate_status": "ok",
    "climate_reason": null,
    "climate_retry_at": null,
    "advisory": {
      "country": "Thailand",
      "level": 1,
      "label": "Exercise Normal Precautions",
      "reason": null,
      "issued_at": "2026-07-06T00:00:00Z",
      "checked_at": "2026-12-23T12:43:23Z",
      "stale": false,
      "url": "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.tha.html"
    },
    "advisory_status": "ok"
  },
  "breadcrumb": [
    {
      "id": null,
      "name": "World"
    },
    {
      "id": null,
      "name": "Thailand"
    },
    {
      "id": "ton-sai",
      "name": "Ton Sai"
    }
  ],
  "passages": [
    {
      "id": "tonsai-lead",
      "source": "wikivoyage",
      "article": "Ton Sai",
      "section": "Introduction",
      "url": "https://en.wikivoyage.org/wiki/Ton_Sai",
      "revision_id": 5420328,
      "revised_at": "2026-11-05T17:26:09Z",
      "text": "Ton Sai is a beach in Krabi Province, Thailand, offering a combination of inexpensive accommodation and great rock climbing routes that make it popular with both backpackers and climbers alike. Compared to neighbouring Rai Leh and Ao Nang it's relatively rough around on the edges; in particular, the beach gets unsuitable for swimming and becomes quite rocky as the tide goes out. But this only happens for about ten days a month. The rest of the time the beach is suitable for swimming."
    },
    {
      "id": "tonsai-getin",
      "source": "wikivoyage",
      "article": "Ton Sai",
      "section": "Get in",
      "url": "https://en.wikivoyage.org/wiki/Ton_Sai#Get_in",
      "revision_id": 5420328,
      "revised_at": "2026-11-05T17:26:09Z",
      "text": "There's no easy overland access to Ton Sai, so all visitors arrive by boat. There is however a difficult trek that will take 1.5 hours from Ao Nang, but it's not recommended when you are carrying luggage, and people using this route are regularly attacked by gangs of wild monkeys. There is a half-hour trail from east Rai Leh, also not recommended when carrying luggage, but without gangs of wild monkeys to worry about. At low tide, there is a somewhat difficult scramble between the north end of West Rail Leh Beach through to Ton Sai's easternmost stretch of beach. Rai Leh is a five minute longtail ride, necessary at high tide, while longtails from Ao Nang to Rai Leh will also stop at Ton Sai. Boats between Ton Sai and Rai Leh generally don't run at night."
    }
  ],
  "cites": [
    {
      "passage_id": "tonsai-routes",
      "start": 36,
      "end": 140,
      "quote": "Ton Sai offering as many routes as Rai Leh, and hosting a number of climbing schools and guide companies"
    },
    {
      "passage_id": "tonsai-partner",
      "start": 108,
      "end": 279,
      "quote": "Shops usually give you a package consisting of a guidebook, 14 quickdraws, a 60 m rope, 2 harnesses, 2 chalk bags and 2 pairs of shoes. This usually costs around 800 baht."
    },
    {
      "passage_id": "tonsai-partner",
      "start": 280,
      "end": 432,
      "quote": "It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone but do be careful about who you climb with."
    },
    {
      "passage_id": "tonsai-season",
      "start": 0,
      "end": 75,
      "quote": "The best time to climb is probably during the winter months when its cooler"
    },
    {
      "passage_id": "tonsai-bolts",
      "start": 90,
      "end": 200,
      "quote": "Because of the proximity of the sea, the bolts tend to rust, so it's worth sticking to new or rebolted routes."
    }
  ],
  "question": "Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone",
  "inside": []
}
```

<!-- /example -->

## 4. Home page

`GET /v1/places/featured`: places over a wide spread of climates. The visitor orders them by
month in the browser. The page works without them.

## 5. Recently changed places

`GET /v1/changes?limit=50&cursor=…`, newest first; 25 by default, 100 at most. `next_cursor` is
`null` on the last page.

Every edit, move and restore since `complete_since`, listed once search knows it, usually within
seconds. What is older is a selection, and the page says so where it begins. `complete_since` is
`null` while there are no live edits. An article can be there more than once. The page opens
with the newest one and how fast it was.

This page and How it works ask each time, because both tell the time and the delay of the newest edit; the
home page tells only its day. When asking fails or takes more than two seconds, this page uses the kept
reply. How it works asks for one edit (`limit=1`) and waits at most one second. Its line is left out when
there is no reply, or no edit from the last six hours.

- `id` is opaque and unique. `url` leads to the edit, or to the log entry of a move or restore.
- `searchable_at` less `edited_at` is how long the edit took to be searchable. `null` for what did not
  come from the live feed: the page then tells no delay.
- `bot` is `true` when the feed marks the edit as a bot's, or its note names the bot that checks links. The
  bots' edits of a day are one row that opens. `null` means that nobody knows, and is never folded.
- `bytes`, `section` and `note` are `null` for moves and for what came with the first load.
- `note` is the editor's own text on one line. It is a stranger's: shown as text, never as HTML. The
  API withholds it when nobody was signed in or when it names an account.

<!-- example:changes -->

```json
{
  "items": [
    {
      "id": "5471584",
      "article": "Baku",
      "place_id": null,
      "section": null,
      "note": "Rescuing 0 sources and tagging 1 as dead. #IABot (v2.0.9.8)",
      "bytes": 58,
      "edited_at": "2026-12-25T05:34:49Z",
      "url": "https://en.wikivoyage.org/w/index.php?diff=5471584",
      "searchable_at": "2026-12-25T05:35:00Z",
      "bot": true
    },
    {
      "id": "5471582",
      "article": "Badajoz",
      "place_id": null,
      "section": null,
      "note": "Rescuing 0 sources and tagging 1 as dead. #IABot (v2.0.9.8)",
      "bytes": 58,
      "edited_at": "2026-12-25T05:19:00Z",
      "url": "https://en.wikivoyage.org/w/index.php?diff=5471582",
      "searchable_at": "2026-12-25T05:19:09Z",
      "bot": true
    },
    {
      "id": "5471578",
      "article": "Tumbarumba",
      "place_id": null,
      "section": "Understand",
      "note": null,
      "bytes": 305,
      "edited_at": "2026-12-25T05:06:56Z",
      "url": "https://en.wikivoyage.org/w/index.php?diff=5471578",
      "searchable_at": "2026-12-25T05:06:58Z",
      "bot": false
    }
  ],
  "next_cursor": "opaque",
  "complete_since": "2026-12-23T08:20:00Z"
}
```

<!-- /example -->

## 6. Saved trips

Signed in only.

| Call                                   | Reply                                                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/trips?limit=100`              | Summaries, newest first. 100 is also a person's most                                                                 |
| `POST /v1/trips` with `{"answer_id"}`  | `201`, or `200` when it is saved already. `409 answer_not_written`, `409 trip_limit_reached`, `404 answer_not_found` |
| `GET /v1/trips/{id}`                   | `{"id", "name", "saved_at", "answer"}`, the answer as it was that day                                                |
| `PATCH /v1/trips/{id}` with `{"name"}` | The summary. At most 120 characters; `null` takes the name away                                                      |
| `DELETE /v1/trips/{id}`                | `204`                                                                                                                |
| `POST /v1/trips/{id}/restore`          | The summary, for Undo. Works for ten minutes                                                                         |

<!-- example:trips -->

```json
{
  "items": [
    {
      "id": "trip-climbing",
      "name": null,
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
      "name": null,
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

Sign-in, sessions, API keys and settings use the boilerplate's routes. `public_config` in
`GET /v1/session` says whether Google and GitHub are on, and with `email_enabled` whether the API
can send email. Without email the sign-in pages offer only Google and GitHub, or say that sign-in is
not open.

"Sign in to save" sends the answer's id with the start links, `GET /auth/google?save=ANSWER_ID` and
`/auth/github?save=ANSWER_ID`. The API gives it back on `/auth/complete`, after a success and after an
error. The API saves nothing itself: the website does, with `POST /v1/trips`, and only when the sign-in
began in this tab (see the security rules in `AGENTS.md`).
