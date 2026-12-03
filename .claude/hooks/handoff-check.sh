#!/usr/bin/env bash
# Stop hook: when code has been committed since docs/HANDOFF.md was last
# committed, refuse to stop until the handoff is refreshed. Keeps the handoff
# honest without anyone remembering to ask.
set -u
input=$(cat 2>/dev/null || true)
# Claude is already continuing because of this hook: let it stop (no loops).
if printf '%s' "$input" | grep -Eq '"stop_hook_active" *: *true'; then exit 0; fi

root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0
handoff=practice-coach/docs/HANDOFF.md
[ -f "$handoff" ] || exit 0

# Handoff already edited in the working tree → being updated right now.
if ! git diff --quiet -- "$handoff" || ! git diff --quiet --cached -- "$handoff"; then exit 0; fi

since=${HANDOFF_SINCE:-$(git log -1 --format=%H -- "$handoff")}
[ -n "$since" ] || exit 0
code_paths=(practice-coach/src practice-coach/api practice-coach/public practice-coach/package.json practice-coach/vite.config.ts)
changed=$(git log --format=%h --no-merges "$since..HEAD" -- "${code_paths[@]}" | wc -l | tr -d ' ')
[ "$changed" -gt 0 ] || exit 0

files=$(git diff --name-only "$since..HEAD" -- "${code_paths[@]}" | head -12 | sed 's/^/  - /')
reason="Code changed in $changed commit(s) since practice-coach/docs/HANDOFF.md was last updated:
$files
Before stopping: update docs/HANDOFF.md (state, what was verified, what is open), add any new decision to DECISIONS.md and any new question for Clay to docs/open-questions.md, then commit and push to the work branch and main. Keep it short; only what a fresh session needs."
printf '%s' "$reason" | python3 -c 'import json,sys; print(json.dumps({"decision":"block","reason":sys.stdin.read()}))'
