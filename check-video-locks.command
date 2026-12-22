#!/bin/bash
# ── Are all the lecture videos still locked? Double-click to find out. ──────
# Asks Cloudflare the way a stranger would. Changes nothing, needs no token.
cd "$(dirname "$0")" || exit 1
echo ""
python3 scripts/check_video_locks.py
CODE=$?
echo ""; printf "Press any key to close this window… "; read -rsn 1 _; echo ""
exit $CODE
