#!/bin/bash
# Assemble the Pages site for a deploy that isn't a release: site/ plus the
# live Sparkle feed, copied byte for byte.
#
# Usage: LATEST_TAG=vX.Y.Z scripts/site-pages.sh <output dir>
#
# A Pages deploy replaces the whole site, and site/appcast.xml is only an empty
# seed, so deploying site/ as is would erase the feed installed copies of RCam
# update from. This fails, leaving nothing to deploy, unless the live feed is
# fetched and has a complete item for LATEST_TAG, the newest GitHub release.
# That last check also catches a stale copy from Pages' CDN.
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
APPCAST_URL="${APPCAST_URL:-https://rcam.strawdynamics.com/appcast.xml}"
cd "$(dirname "$0")/.."

marketing="$(awk -F'"' '/MARKETING_VERSION:/ {print $2}' project.yml)"
if [[ "v$marketing" != "$LATEST_TAG" ]]; then
  echo "error: project.yml is at $marketing but the newest release is $LATEST_TAG." >&2
  echo "       Tag the release instead; it deploys site/ too." >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Only a 200 will do: unlike the release workflow, there is no first deploy to
# allow a 404 for.
status="$(curl -sS -L --retry 3 --max-time 60 -o "$work/appcast.xml" -w '%{http_code}' "$APPCAST_URL")"
if [[ "$status" != 200 ]]; then
  echo "error: fetching $APPCAST_URL returned HTTP $status" >&2
  exit 1
fi

python3 - "$work/appcast.xml" "${LATEST_TAG#v}" <<'PY'
import sys
import xml.etree.ElementTree as ET

path, latest = sys.argv[1:]
S = "{http://www.andymatuschak.org/xml-namespaces/sparkle}"
try:
    root = ET.parse(path).getroot()
except ET.ParseError as error:
    sys.exit(f"error: the live appcast is not well-formed XML: {error}")
items = root.findall("./channel/item") if root.tag == "rss" else []
if not items:
    sys.exit("error: the live appcast has no release entries")
versions = []
for item in items:
    enclosure = item.find("enclosure")
    if not item.findtext(S + "version") or enclosure is None or not enclosure.get("url") or not enclosure.get(S + "edSignature"):
        sys.exit("error: the live appcast has an incomplete release entry")
    versions.append(item.findtext(S + "shortVersionString"))
if latest not in versions:
    sys.exit(f"error: the live appcast lists {versions}, not the newest release {latest}")
print("Live appcast entries:", ", ".join(map(str, versions)))
PY

rm -rf "$OUT"
cp -R site "$OUT"
cp "$work/appcast.xml" "$OUT/appcast.xml"
