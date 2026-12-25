# Speed budget

Measured with Lighthouse 13 in Chromium, on the built site, with its default phone
(a slow phone on slow 4G) and desktop.

|                            | Budget                               | Phone, 23 December 2026 | Desktop      |
| -------------------------- | ------------------------------------ | ----------------------- | ------------ |
| Main content visible (LCP) | 2.0 s on a phone, 1.0 s on a desktop | 0.9 to 1.0 s            | 0.3 to 0.4 s |
| Layout shift (CLS)         | 0.02                                 | 0                       | 0            |
| Main thread blocked (TBT)  | 150 ms                               | 30 to 40 ms             | 0 to 90 ms   |
| Everything a page sends    | 450 KB                               | 351 to 362 KB           | the same     |
| JavaScript, compressed     | 250 KB                               | 216 to 218 KB           | the same     |
| Lighthouse accessibility   | 100                                  | 100                     | 100          |

Pages: home, a place, recent changes. That was the released image in a container on the
developer's Mac, with the live API.

**Fonts.** Two files are preloaded, 67 KB together (four and 104 KB before 25 December 2026). The letters
beyond Latin-1, such as ł and ō, are in files of 8 to 19 KB that a browser loads when a page has one.
Until the fonts are here Arial stands in, stretched to their width (`src/app/globals.css`): headings and
strong text come within 1.5% of it on most pages, and were 2 to 4% off before.

Median of three runs on 25 December 2026, the built site with sample data, the same phone, with the
network and the processor really slowed down (`--throttling-method=devtools`):

|                   | First paint    | LCP            | CLS | Fonts        |
| ----------------- | -------------- | -------------- | --- | ------------ |
| Home              | 1.83 to 1.71 s | 1.83 to 1.71 s | 0   | 104 to 67 KB |
| A place           | 1.81 to 1.71 s | 1.81 to 1.71 s | 0   | 104 to 67 KB |
| A finished answer | 1.78 to 1.65 s | 5.01 to 4.46 s | 0   | 104 to 67 KB |
| Recent changes    | 1.78 to 1.66 s | 1.78 to 1.66 s | 0   | 104 to 85 KB |

**A finished answer opened by its link** is read by the website's server since 25 December 2026, so its text
no longer waits for the page's script. The same three runs, one after the other on the same Mac:

|                    | First paint    | LCP            | CLS         | Everything sent |
| ------------------ | -------------- | -------------- | ----------- | --------------- |
| Written answer     | 1.66 to 1.67 s | 4.49 to 1.97 s | 0 to 0.0001 | 364 to 346 KB   |
| Search-only answer | 1.66 to 1.66 s | 4.40 to 1.96 s | 0           | 351 to 342 KB   |

**On the live address it is still over the budget of 2.0 s.** Slowed down in the same way, three runs gave
3.0 s, with the first paint at 2.7 s, because the answer comes a moment after the page's shape. Lighthouse's
own method, which calculates instead of slowing down, gave 2.7 to 3.9 s there. It counts the scripts that came
before the words as needed for them, so the built site gets 1.1 s in one run and 3.5 s in the next (3.6 s
before). The other public pages gave 0.9 to 1.3 s live with that method, no layout shift, and 357 to 379 KB.

The server waits at most one second for the API. After that, and for an answer that is not kept, the
browser reads it as before.

**The whole design pass of December 2026,** measured the same way on one day, the site before it and after it:

|                   | LCP            | CLS        | Everything sent | JavaScript    |
| ----------------- | -------------- | ---------- | --------------- | ------------- |
| Home              | 1.82 to 1.66 s | 0          | 359 to 342 KB   | 219 to 239 KB |
| A finished answer | 4.92 to 1.98 s | 0.013 to 0 | 411 to 347 KB   | 237 to 236 KB |
| A place           | 1.81 to 1.66 s | 0          | 353 to 356 KB   | 217 to 235 KB |
| Recent changes    | 1.81 to 1.65 s | 0          | 354 to 350 KB   | 217 to 230 KB |
| How it works      | 1.81 to 1.65 s | 0          | 348 to 330 KB   | 213 to 225 KB |

The home page's JavaScript is close to its budget (250 KB). While a written answer arrives the
layout shifted by 0.10 to 0.19 before the pass and by at most 0.003 after it (`bun design/motion.ts shift` measures it).

**The main thread on the live address** was blocked for about 1.1 s on a phone on 23 December (0.2 s on a
desktop), which breaks the budget. The time came from a script that Cloudflare adds to every page: its bot
check (`/cdn-cgi/challenge-platform/…`, "JavaScript Detections"). On 25 December the script was still there,
and fifteen runs on five pages gave 1 to 117 ms, so it varies. Cloudflare also adds its analytics beacon.
Both are settings of the Cloudflare zone, not of this repository.

A new question is in neither table, because its time is the search's own: places arrive in about
2 to 4 seconds. The question and the page's shape stand there at once.

**Memory:** 135 MB after a start, 188 MB after about 240 pages. The container asks for 180 MiB
and may use 320 MiB.

Measure again:

```bash
bunx lighthouse@13 https://travelamulet.yashjani.com/ --chrome-flags="--headless=new" \
  --only-categories=performance,accessibility --view
```

Add `--preset=desktop` for a desktop. Never use Firefox for this.
