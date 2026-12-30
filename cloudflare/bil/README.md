# BIL — the brother-in-law who has read the notes

A question-and-answer bot that answers **only** from Prof. Tantri's own material:
the published session notes (`_posts`), the three long reads and the glossary.
Everything runs on Cloudflare: **Workers AI** for embeddings and answers,
**Vectorize** for search, a **Worker** as the gated endpoint. No outside AI key,
no server to run. Live on `/bil/` since 7 July 2026.

```
question ─▶ bil-widget.js ──(Bearer firebase token)──▶ Worker
                                                          │ who is asking?   ../shared/viewer.js
                                                          │ embed (bge) → search Vectorize
                                                          │ answer (gemma; llama if it fails)
              { answer, sources }  ◀───────────────────── │ from those passages only
```

## What's in the library, and what isn't

**In:** published session notes, the three essays, the glossary. His voice,
already public on the site.

**Out:** notes marked `draft: true`, the WhatsApp group and any student message
(privacy), and the full text of other people's PDFs (we point to them). Cleaned
lecture transcripts can be added: drop `.md`/`.txt` files in
`cloudflare/bil/corpus/` and re-run the ingest.

**The library does not update itself.** Until you refresh it (below), BIL knows
nothing about a newer session, and keeps quoting text you have since changed.

## Refreshing the library

After publishing a session, from the repo folder:

```bash
BIL_DRY=1 node cloudflare/bil/ingest.mjs          # preview: what goes in, what stays out
CF_ACCOUNT_ID=... CF_API_TOKEN=... node cloudflare/bil/ingest.mjs
```

The token needs **Account · Workers AI · Read** (dash → My Profile → API Tokens).
The script then prints the exact command to load the result:

```bash
npx wrangler vectorize upsert gze-bil --file cloudflare/bil/corpus.ndjson
```

`upsert`, not `insert`: passages are numbered `c0, c1, …`, and `insert` skips every
number that already exists, so the old text would stay. If the library got shorter,
the script also prints a `delete-vectors` line for the leftovers.

## Deploying a change to the Worker

Double-click `deploy-workers.command` in the repo folder. It runs the tests, shows a
dry run and asks first. The endpoint's address is set in `bil.html` (`data-fn-url`).

Starting from nothing in a new Cloudflare account, create the index first:
`npx wrangler vectorize create gze-bil --dimensions=768 --metric=cosine`

## Who can ask

Google sign-in with an `isb.edu` address (any subdomain) or the owner's, checked in
`../shared/viewer.js`, the same check that guards the videos. Extra guests go in
`ALLOWED` in `wrangler.toml`. Each person gets 10 questions a minute.

## Cost

One small embedding, one search and one short answer per question. At the scale we
estimated (hundreds to low thousands of questions a month) that sits inside or just
past Cloudflare's free allowance. The answer model is the main meter.

## Tuning knobs (all in `worker.js`)

- `CONVINCED` (0.52): the best passage has to be at least this close before he answers.
  Raise it if he wanders, lower it if he refuses things that are in the notes.
- `MIN_SCORE` (0.34) and `TOP_K` (8): which passages, and how many, feed the answer.
- `GEN_MODEL`, `BACKUP_MODEL`: the two answer models, from different families, because
  the first has had spells of returning nothing.
- `SYSTEM`: his persona and the guardrails (no tips, no gossip, nothing off the notes).
