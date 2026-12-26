#!/bin/bash
# Wait until the live appcast is the one just deployed, or fail.
#
# Usage: scripts/appcast-wait.sh <deployed appcast.xml>
#
# A Pages deploy can report success while the old site is still served
# (actions/deploy-pages#383), so this compares what users' Macs fetch, byte for
# byte. Pages caches for 10 minutes; the default wait is double that.
set -euo pipefail

if [[ $# -ne 1 || ! -s "$1" ]]; then
  echo "usage: $(basename "$0") <deployed appcast.xml>" >&2
  exit 2
fi
APPCAST_URL="${APPCAST_URL:-https://rcam.strawdynamics.com/appcast.xml}"
WAIT_SECONDS="${WAIT_SECONDS:-1200}"
POLL_SECONDS="${POLL_SECONDS:-30}"

live="$(mktemp)"
trap 'rm -f "$live"' EXIT

while true; do
  status="$(curl -sS -L --max-time 30 -o "$live" -w '%{http_code}' "$APPCAST_URL")" || true
  if [[ "$status" == 200 ]] && cmp -s "$1" "$live"; then
    echo "The new appcast is live after ${SECONDS}s"
    exit 0
  fi
  if (( SECONDS >= WAIT_SECONDS )); then break; fi
  echo "Not live yet after ${SECONDS}s (HTTP $status)"
  sleep "$POLL_SECONDS"
done

echo "error: after ${SECONDS}s, $APPCAST_URL is still not the appcast this run deployed" >&2
echo "       (last response: HTTP $status). Users are not being offered this release." >&2
exit 1
