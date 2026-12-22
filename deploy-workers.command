#!/bin/bash
# ── Deploy the three Cloudflare Workers, one at a time. ─────────────────────
#
#   RUN THIS FILE (double-click in Finder). Nothing goes live until you say so:
#   for each Worker it does a dry run, which publishes nothing, and then asks.
#   Answer N and that one stays as it is.
#
#     gze-decap-oauth    the editor's GitHub sign-in  (cloudflare/decap-oauth)
#     gze-stream-token   who may watch the lectures   (cloudflare/stream-signed-urls)
#     gze-bil            BIL                          (cloudflare/bil)
#
#   Secrets already stored at Cloudflare stay as they are. Wrangler, Cloudflare's
#   own tool, is fetched by npx and signs in through your browser.
#   To take one back:  cd cloudflare/<folder> && npx wrangler@4 rollback

if [ -z "${BASH_VERSION:-}" ]; then exec /bin/bash "$0" "$@"; fi
set -uo pipefail
cd "$(dirname "$0")" || exit 1
export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
HOST="harsharya7021.workers.dev"
W="npx --yes wrangler@4"      # 4.36 or later: older ones ignore the rate limits
DONE=""; LEFT=""

finish() {
  echo ""
  [ -z "$1" ] || echo "  $1"
  echo "  Deployed:${DONE:- nothing}"
  [ -z "$LEFT" ] || echo "  Left as they were:$LEFT"
  echo ""
  printf "  Press any key to close this window… "; read -rsn 1 _ 2>/dev/null || true; echo ""
  exit "$2"
}

command -v npx >/dev/null 2>&1 || finish "Node isn't installed, so nothing can be deployed from here." 1

echo ""
echo "  Testing the three Workers on this Mac first…"
node --test tests/workers.test.mjs >/tmp/gze-workers-test.log 2>&1 \
  || finish "A test failed, so nothing was deployed. The details are in /tmp/gze-workers-test.log" 1
echo "      all tests pass"

$W whoami 2>&1 | grep -qE "logged in with|Account ID" || { echo "  Sign in to Cloudflare in the browser window that opens…"; $W login || finish "Sign-in did not complete." 1; }

# deploy <folder> <worker> <what it is>
deploy() {
  echo ""
  echo "  ── $2 · $3"
  if ! (cd "cloudflare/$1" && $W deploy --dry-run); then LEFT="$LEFT $2"; echo "      The dry run failed. Not deploying this one."; return 1; fi
  printf "  Deploy %s now? [y/N] " "$2"; read -r OK
  case "$OK" in [yY]*) ;; *) LEFT="$LEFT $2"; return 1 ;; esac
  if ! (cd "cloudflare/$1" && $W deploy); then LEFT="$LEFT $2"; echo "      Not deployed — the reason is just above."; return 1; fi
  DONE="$DONE $2"; sleep 5
}
# answers <what> <expected> <got>
answers() { if [ "$2" = "$3" ]; then echo "      ✓ $1"; else echo "      ✗ $1: expected $2, got $3 — have a look before you go on"; fi; }
post() { curl -s -m 20 -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -d "$2" "https://$1.$HOST/"; }

if deploy decap-oauth gze-decap-oauth "the editor's GitHub sign-in"; then
  SEEN=$(curl -s -m 20 -D - -o /dev/null "https://gze-decap-oauth.$HOST/auth" | tr -d '\r')
  answers "asks GitHub for public repositories only" yes "$(printf %s "$SEEN" | grep -qi '^location:.*scope=public_repo' && echo yes || echo no)"
  answers "remembers which sign-in it started" yes "$(printf %s "$SEEN" | grep -qi '^set-cookie: __Host-' && echo yes || echo no)"
  answers "refuses a sign-in it didn't start" 403 "$(curl -s -m 20 -o /dev/null -w '%{http_code}' "https://gze-decap-oauth.$HOST/callback?code=x&state=y")"
fi
if deploy stream-signed-urls gze-stream-token "who may watch the lectures"; then
  answers "gives no video to a stranger" 401 "$(post gze-stream-token '{"idToken":"x","uid":"7449fff83a648c9af7bf3ccaf8a68ff5"}')"
fi
if deploy bil gze-bil "BIL"; then
  answers "answers nobody who isn't signed in" 401 "$(post gze-bil '{"question":"What is the real rate?"}')"
fi

finish "Now sign in on the site and play one lecture, ask BIL one question, and open /admin/." 0
