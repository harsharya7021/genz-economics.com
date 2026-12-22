# Gen Z Economics

> The macro you can't just Google — Prof. Prasanna Tantri's ISB sessions, chaptered.
> **Live site:** [genz-economics.com](https://genz-economics.com)

Session notes, long-form essays (corporate finance, the Indian financial system, macro),
interactive models, a market and macro tape, a quiz, a glossary, and BIL, who answers from
the notes. The writing is open to read. Lecture recordings, the library, BIL and posting a
comment need a Google sign-in with an ISB address.

New here, person or assistant? This file says what runs today. `HANDOFF.md` is the project's
history and decisions, `VOICE-TANTRI.md` and `VOICE-RAW-TANTRI.md` govern every word a reader
sees, and `ARCHITECTURE.md` is the June 2026 plan, with a note on top saying what became of it.

## What runs where

```
 browser ─┬─▶ GitHub Pages            every page: Jekyll, built from this repo on each push to main
          ├─▶ Firebase Auth           Google sign-in
          ├─▶ Firestore               comments, feedback, the Wage Watch     (firestore.rules)
          ├─▶ Worker gze-stream-token who may watch? signs a 4-hour pass ──▶ Cloudflare Stream
          ├─▶ Worker gze-bil          who may ask? answers from the notes
          └─▶ Worker gze-decap-oauth  GitHub sign-in for the editor at /admin/
```

Three places decide who belongs, and they have to agree: `assets/js/firebase-config.js` (what
the page shows), `cloudflare/shared/viewer.js` (videos and BIL) and `firestore.rules` (the
database). Change them together; a test compares them.

The site needs neither Render nor a VPS: `render.yaml` and `DEPLOY-RENDER.md` are from an
earlier plan. `automation/` holds separate jobs meant for a VPS (WhatsApp bot, session
pipeline); no page depends on it.

## The usual jobs

| To… | Do this |
| --- | --- |
| Edit a note or the About page | `/admin/`, or the file in `_posts/` |
| Put up a lecture recording | Double-click `upload-lecture-stream.command` |
| Update the repo rate, CPI, GDP and the other hand-kept figures | `_data/macro.json`, "manual" block; change `updated` with the figure |
| Add or move a date in the calendar | `_data/ifs-calendar.yml` (the page and the subscribable feed both read it) |
| Teach BIL the newest sessions | `cloudflare/bil/README.md` |
| See the site before publishing | `Preview Site.command`, then http://127.0.0.1:4000 |
| Publish the Workers | `deploy-workers.command` |
| Publish the database rules | `deploy-firestore-rules.command` |
| Check that every video is locked | `check-video-locks.command` (also runs every Monday) |

NIFTY, SENSEX, the rupee, Brent, gold and the US 10-year refresh themselves on working mornings.

## What happens on GitHub

| Workflow | When | What |
| --- | --- | --- |
| `check.yml` | every branch except `main` | builds with GitHub's Jekyll and runs every test; publishes nothing |
| `pages.yml` | push to `main` | builds, checks, publishes. If the check fails, the live site stays as it was |
| `market-data.yml` | Tuesday to Saturday, early morning | commits new closes to `_data/macro.json`, then starts `pages.yml` |
| `video-locks.yml` | Mondays | asks for every video as a stranger would |

So: work on a branch, push it, wait for the green tick, merge.

## Tests

```bash
python3 -I tests/site_check.py _site          # the built site: links, drafts, feed, calendar, nothing internal
python3 -m unittest discover -s tests         # market data, video locks
node --test tests/workers.test.mjs            # the three Workers
SITE_DIR=_site node --test tests/browser.test.mjs     # what a reader can do (needs playwright-core and Chrome)
npx firebase-tools emulators:exec --only firestore --project demo-gze \
  "node --test tests/firestore-rules.test.mjs"        # the database rules (needs Java 25 or newer)
```

## Layout

```
_posts/                one file per session; `draft: true` keeps it off every list
_data/                 calendar, figures, glossary, question bank, library, timeline
_layouts/ _includes/   page templates and shared pieces
*.html, *.md           essays and hub pages
assets/js/auth.js      the one place that talks to Firebase sign-in
assets/js/lib/         GSAP, ScrollTrigger, Lenis: pinned copies, served from here
cloudflare/            the three Workers, and shared/viewer.js
scripts/ tests/        market data, lock check, tests
admin/                 the in-browser editor (Decap CMS)
_config.yml            settings; `exclude:` keeps everything internal off the site
```

`CONTRIBUTING.md`, `MODERATORS.md` and `CODE_OF_CONDUCT.md` are left over from the first,
open-contribution version of the project and no longer describe how it runs. If something on
the site is wrong, use the Feedback link in its footer.

## License

See [`LICENSE`](./LICENSE) for the current terms (site code: MIT; content: CC BY 4.0).
**Note:** the content license predates the closed-platform pivot and hasn't been
re-reviewed against it — worth a look before treating it as final, since a lot of what's
now gated (papers, recordings, cohort-specific notes) isn't really meant for open
redistribution the way CC BY 4.0 implies.

Credit for the underlying teaching: Prof. Prasanna Tantri.
