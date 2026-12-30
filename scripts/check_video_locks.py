#!/usr/bin/env python3
"""Is every lecture video still locked?   python3 scripts/check_video_locks.py

Asks Cloudflare for each video on the site the way a stranger would, with no
token. Changes nothing and needs no password. Cloudflare leaves new uploads open
unless told otherwise, and that has been missed three times, so this also runs
every Monday (.github/workflows/video-locks.yml).

Only 401 proves a lock: a mistyped id answers 404, which is not "locked".
Standard library only.
"""
import os
import re
import sys
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(*path):
    with open(os.path.join(ROOT, *path), encoding="utf-8") as f:
        return f.read()


def videos():
    """[(session, id)] from the front matter of the posts, in session order."""
    found = []
    for name in sorted(os.listdir(os.path.join(ROOT, "_posts"))):
        top = read("_posts", name).split("\n---", 1)[0]
        uid = re.search(r"^stream_id:\s*([0-9a-f]{32})\s*$", top, re.M)
        if uid:
            session = re.search(r"^session:\s*(\d+)", top, re.M)
            found.append((session.group(1) if session else name, uid.group(1)))
    return sorted(found, key=lambda v: (len(v[0]), v[0]))


def status(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "gze-lock-check"}), timeout=20) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except OSError as e:
        return str(e)


def verdict(hls, dash, mp4):
    if 200 in (hls, dash, mp4):
        return "OPEN: anyone with the id can watch it"
    if hls != 401:
        return f"not confirmed: got {hls}, wanted 401"
    return "locked"


def main():
    code = re.search(r'^stream_customer_code:\s*"?([a-z0-9]+)', read("_config.yml"), re.M).group(1)
    bad = 0
    for session, uid in videos():
        base = f"https://customer-{code}.cloudflarestream.com/{uid}"
        says = verdict(status(base + "/manifest/video.m3u8"), status(base + "/manifest/video.mpd"), status(base + "/downloads/default.mp4"))
        bad += says != "locked"
        print(f"  Session {session:>3}  {uid[:8]}…  {says}")
    print(f"\n{bad} of {len(videos())} need attention. To lock one: Stream dashboard → the video → Settings →\n"
          "tick Require Signed URLs → Save, then run this again." if bad else f"\nAll {len(videos())} videos are locked.")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
