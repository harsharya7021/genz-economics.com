# Uploading lecture videos (Cloudflare Stream)

Videos are too large for the static site/git, so they live on **Cloudflare Stream**
(transcoding, adaptive HLS, a global player). The site already shows a Stream player
on a session once you give it that video's ID. `lectures_enabled` is already `true`.

## One-time setup
1. Create a Cloudflare account → **Stream** → start the free trial / plan.
2. (Optional, recommended) In `_config.yml` set `stream_customer_code` to your Stream
   customer code (the `customer-XXXX` part of your Stream dashboard URLs). Leave blank
   to use the legacy `videodelivery.net` embed.

## The easy path — one script

**Double-click `upload-lecture-stream.command`.** It lists whichever recordings are not
yet on Stream, asks which one, and does the rest: creates the upload with
`requireSignedURLs` set *at creation*, uploads in resumable 50 MiB chunks (re-run it
after a dropped connection and it continues from the server's byte offset), waits for
transcoding, attaches captions, **stops unless the video answers 401 to a stranger**, then
writes `stream_id` into the post and pushes. If something fails after the upload, run it
again: it carries on with the same video. Your API token is prompted hidden and never written
to a file; it can go into your Mac's Keychain if you say so.

There is no list to maintain. The script finds the recording from the session folder, the
date from its filename, and the session number and title from the post.

## Per video (the manual path, if you ever need it)
1. **Upload** the recording in the Stream dashboard (drag-and-drop the `.mp4`), or via
   the API/`wrangler`. Large uploads run from your machine — that part is yours.
2. **Lock it.** On the video's Settings tab, tick **Require Signed URLs** and click
   **Save**. Do not skip this and do not trust the checkbox alone — ticking it updates
   the page, but the setting only persists once you hit Save, and the Preview panel
   says "Viewing requires signed URLs" the instant you tick, before anything is saved.

   **Cloudflare defaults every new upload to `requireSignedURLs: false`.** An unlocked
   video's HLS manifest is fetchable by anyone with the UID — the signed-URL gate and
   the Worker are bypassed entirely. This has now been missed three times (four videos
   caught in the 2026-07-09 audit, two more on 2026-07-26), so treat it as part of
   uploading, not as a later cleanup pass.

   Verify from a terminal — `401` is correct, `200` means still open:
   ```
   curl -s -o /dev/null -w '%{http_code}\n' \
     "https://customer-ymvws9hh7xkt34jv.cloudflarestream.com/<UID>/manifest/video.m3u8"
   ```
   To check every video at once, double-click `check-video-locks.command`. It needs no
   token and changes nothing. GitHub runs the same check every Monday and emails you if a
   video is open.
3. Copy the video's **UID** (e.g. `a1b2c3d4e5f6...`).
4. Add it to that session's note front-matter:
   ```
   ---
   title: "The Keynesian Cross"
   session: 2
   stream_id: a1b2c3d4e5f6...
   ---
   ```
5. Commit + push. That session's player now streams the video; sessions without a
   `stream_id` keep the tasteful "coming soon" state.

## Notes
- Signed URLs are **live**, minted by the `gze-stream-token` Worker
  (`stream_token_worker` in `_config.yml`, see `cloudflare/stream-signed-urls/`).
  Every video must have `requireSignedURLs: true` or it sits outside that gate —
  see step 2. The player is also download-deterred (no direct file, right-click/Save
  blocked, watermark); see ARCHITECTURE.md.
- Keep ops files out of the build. `exclude:` in `_config.yml` covers `*.command`,
  `scripts/`, `tests/` and `cloudflare/`; a new kind of internal file has to be added there,
  or Jekyll serves it from the live site. `tests/site_check.py` fails if one slips through.
- Recording resolution is whatever Zoom produces, and it follows the recording host's
  connection — a host on poor bandwidth yields a low-res file with no higher-quality
  version to fall back on. Class 3 (19 Jul 2026) came out at 640x360 for this reason.
- Mapping all sessions at once? You can instead keep a `_data/lectures.yml` of
  `session → stream_id` and wire the hub to it — ask me and I'll set that up.
