#!/usr/bin/env python3
"""Checks the BUILT site before it goes out. Standard library only.

    python3 tests/site_check.py _site

Fails if something internal is about to be published, a link on the site is
broken, a published page leads into an unpublished draft, or the feed, sitemap
or calendar is malformed. Each check is here because it has gone wrong once.
"""
import html.parser
import os
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET

SITE = "https://genz-economics.com"
MAY_PUBLISH = {".html", ".css", ".js", ".xml", ".txt", ".ics", ".svg", ".png", ".jpg", ".jpeg", ".webp",
               ".gif", ".woff", ".woff2", ".mp4", ".xlsx"}
MAY_PUBLISH_FILES = {"CNAME", "admin/config.yml"}
problems = []


def bad(where, what):
    problems.append(f"{where}: {what}")


class Page(html.parser.HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.links, self.ids, self.scripts, self.noalt = [], set(), [], 0
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "img" and "alt" not in a:
            self.noalt += 1
        if tag == "script" and a.get("src"):
            self.scripts.append(a["src"])
        for k in ("href", "src", "poster"):
            if a.get(k):
                self.links.append(a[k])


def main(root):
    files = set()
    for d, _, names in os.walk(root):
        for n in names:
            files.add(os.path.relpath(os.path.join(d, n), root).replace(os.sep, "/"))

    # 1. nothing internal goes out
    for f in sorted(files):
        if f not in MAY_PUBLISH_FILES and os.path.splitext(f)[1].lower() not in MAY_PUBLISH:
            bad(f, "is not a kind of file the site should publish (add it to `exclude` in _config.yml)")

    pages = {}
    for f in files:
        if f.endswith(".html"):
            with open(os.path.join(root, f), encoding="utf-8") as fh:
                text = fh.read()
            pages[f] = (Page(text), text)
    drafts = {f for f, (_, t) in pages.items() if "<title>[DRAFT]" in t}

    def resolve(path):
        path = urllib.parse.unquote(path).lstrip("/")
        for candidate in (path, path.rstrip("/") + "/index.html" if path.rstrip("/") else "index.html"):
            if candidate in files:
                return candidate
        return None

    # 2. every link on the site leads somewhere real, and never into a draft
    for f, (page, _) in sorted(pages.items()):
        if f.startswith("admin/"):
            continue
        here = "/" + (f[:-len("index.html")] if f.endswith("index.html") else f)
        for link in page.links:
            url = urllib.parse.urlsplit(urllib.parse.urljoin(SITE + here, link.strip()))
            if url.scheme not in ("http", "https") or url.netloc != urllib.parse.urlsplit(SITE).netloc:
                continue
            target = resolve(url.path)
            if target is None:
                bad(here, f"links to {link}, which does not exist")
            elif url.fragment and target in pages and url.fragment not in pages[target][0].ids:
                bad(here, f"links to {link}, but there is no #{url.fragment} there")
            elif target in drafts and f not in drafts and f != "drafts/index.html":
                bad(here, f"links to the unpublished draft {link}")
        for src in page.scripts:
            if re.match(r"(https?:)?//", src) and not f.startswith("decks/"):
                bad(here, f"loads a script from another server: {src}")
        if page.noalt:
            bad(here, f"{page.noalt} image(s) without an alt attribute")

    # 3. the feed parses, and holds no drafts
    with open(os.path.join(root, "feed.xml"), "rb") as fh:
        feed = fh.read()
    if not feed.startswith(b"<?xml"):
        bad("/feed.xml", "something comes before the XML declaration, so feed readers reject it")
    try:
        entries = ET.fromstring(feed.strip()).findall("{http://www.w3.org/2005/Atom}entry")
        if not entries:
            bad("/feed.xml", "has no entries")
        for e in entries:
            target = resolve(urllib.parse.urlsplit(e.find("{http://www.w3.org/2005/Atom}link").get("href")).path)
            if target is None or target in drafts:
                bad("/feed.xml", f"entry points to {e.find('{http://www.w3.org/2005/Atom}link').get('href')}")
    except ET.ParseError as e:
        bad("/feed.xml", f"does not parse: {e}")

    # 4. the sitemap lists real, public pages only
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    listed = [u.findtext(ns + "loc") for u in ET.parse(os.path.join(root, "sitemap.xml")).getroot()]
    for loc in listed:
        target = resolve(urllib.parse.urlsplit(loc).path)
        if target is None:
            bad("/sitemap.xml", f"lists {loc}, which does not exist")
        elif target in pages and re.search(r'<meta name="robots" content="noindex', pages[target][1]) and target not in drafts:
            bad("/sitemap.xml", f"lists {loc}, which asks not to be indexed")

    # 5. the calendar feed is well formed
    with open(os.path.join(root, "assets/calendar.ics"), "rb") as fh:
        ics = fh.read()
    if ics.count(b"\n") != ics.count(b"\r\n") or not ics.startswith(b"BEGIN:VCALENDAR\r\n"):
        bad("/assets/calendar.ics", "needs CRLF line endings throughout")
    events = ics.count(b"BEGIN:VEVENT")
    uids = re.findall(rb"^UID:(.+)\r$", ics, flags=re.M)
    if not events or ics.count(b"DTSTAMP:") != events or len(set(uids)) != events:
        bad("/assets/calendar.ics", "every event needs a DTSTAMP and its own UID")

    print(f"{len(files)} files, {len(pages)} pages, {len(entries)} feed entries, {len(listed)} sitemap addresses, {events} calendar events")
    for p in problems:
        print("  ✗", p)
    print("OK" if not problems else f"{len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "_site"))
