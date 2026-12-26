#!/bin/bash
# Assemble the Pages site for a deploy that isn't a release: site/ plus the
# live Sparkle feed, copied byte for byte.
#
# Usage: LATEST_TAG=vX.Y.Z scripts/site-pages.sh <output dir>
#
# A Pages deploy replaces the whole site, and site/appcast.xml is only an empty
# seed, so deploying site/ as is would erase the feed installed copies of RCam
# update from. This fails, leaving nothing to deploy, unless the live feed is
# fetched and has a complete item for LATEST_TAG, the newest GitHub release (see
# scripts/appcast-fetch.sh).
#
# It also fails when project.yml is already on a newer version. Pages identifies
# a deploy by its commit, and a second deploy of one commit can report success
# while the first keeps being served (actions/deploy-pages#383). Deploying a
# commit that is about to be tagged could therefore hide that release's feed.
set -euo pipefail

if [[ $# -ne 1 || -z "${LATEST_TAG:-}" ]]; then
  echo "usage: LATEST_TAG=vX.Y.Z $(basename "$0") <output dir>" >&2
  exit 2
fi
OUT="$1"
cd "$(dirname "$0")/.."

marketing="$(awk -F'"' '/MARKETING_VERSION:/ {print $2}' project.yml)"
if [[ "v$marketing" != "$LATEST_TAG" ]]; then
  echo "error: project.yml is at $marketing but the newest release is $LATEST_TAG." >&2
  echo "       Tag the release instead; it deploys site/ too." >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

REQUIRED_TAG="$LATEST_TAG" scripts/appcast-fetch.sh "$work/appcast.xml"

rm -rf "$OUT"
cp -R site "$OUT"
cp "$work/appcast.xml" "$OUT/appcast.xml"
