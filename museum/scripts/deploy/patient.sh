#!/usr/bin/env bash
# patient.sh <command ...>: runs it, and when GitHub says that the questions of this hour are used up (all workflows share about 1,000), waits until they are given anew and runs it again.
# A line that breaks off on the way is tried again three times, after a short wait. What it prints comes once, from the last try. Runs on Linux and on a Mac.
out=$(mktemp) err=$(mktemp) n=0 b=0
while :; do
  "$@" > "$out" 2> "$err"; s=$?
  if [ $s -ne 0 ] && [ $n -lt "${PATIENT_TRIES:-8}" ] && cat "$out" "$err" | grep -qiE 'rate limit|HTTP 429|GitHub answers (403|429)'; then
    n=$((n + 1)); reset=$(gh api rate_limit --jq '.resources.core | if .remaining < 20 then .reset else 0 end' 2> /dev/null); case "$reset" in '' | *[!0-9]*) reset=0 ;; esac
    w=$((reset - $(date +%s))); [ $w -lt 0 ] && w=$((60 * n)); [ $w -gt 3600 ] && w=3600; w=$((w + 5 + RANDOM % 60)); [ -n "$PATIENT_WAIT" ] && w=$PATIENT_WAIT
    echo "GitHub's questions of this hour are used up; again in $w s" >&2; sleep "$w"; continue
  fi
  if [ $s -ne 0 ] && [ $b -lt 3 ] && grep -qiE 'connection reset|unexpected EOF|i/o timeout|TLS handshake|broken pipe' "$err"; then
    b=$((b + 1)); echo "the line broke off; try $((b + 1)) of 4" >&2; sleep "${PATIENT_WAIT:-$((20 * b))}"; continue
  fi
  cat "$out"; cat "$err" >&2; rm -f "$out" "$err"; exit $s
done
