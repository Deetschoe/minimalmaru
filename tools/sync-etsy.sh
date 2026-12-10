#!/bin/sh
# Checks the live Etsy shop and brings the website's prices and stock in line with it.
#
#   sh tools/sync-etsy.sh            look at Etsy, change the site files, show what changed, then ask
#   sh tools/sync-etsy.sh --check    look only: report the differences, change nothing
#
# How it works: it opens Claude Code with Chrome control and hands it the instructions in
# tools/sync-etsy-prompt.md. Claude reads each listing in your Chrome, edits catalog.js
# (and products.js where a size sold out), and shows you the diff. Nothing goes live until
# you say yes to the commit and push. It never changes anything on Etsy.
#
# Needs: Claude Code (the `claude` command) and the Claude in Chrome extension, with Chrome open.
set -e
cd "$(dirname "$0")/.."

if ! command -v claude >/dev/null 2>&1; then
  echo "The 'claude' command was not found. Install Claude Code first: https://claude.com/claude-code" >&2
  exit 1
fi
if [ -n "$(git status --porcelain 2>/dev/null)" ]; then
  echo "Heads up: there are changes here that are not committed yet. The sync will add its own on top."
fi

case "${1:-}" in
  ""|--check) ;;
  *) echo "Unknown option: $1  (use no option, or --check to look without changing anything)" >&2; exit 1 ;;
esac

PROMPT="$(cat tools/sync-etsy-prompt.md)"
if [ "${1:-}" = "--check" ]; then
  PROMPT="$PROMPT

MODE: CHECK ONLY. Do not edit any file. Report the differences as a table and stop."
fi

exec claude --chrome "$PROMPT"
