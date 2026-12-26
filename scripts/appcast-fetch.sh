#!/bin/bash
# Fetch the live Sparkle appcast, or fail if it can't be trusted as the base
# for the next deploy.
#
# Usage: REQUIRED_TAG=vX.Y.Z scripts/appcast-fetch.sh <output file>
#
# Every Pages deploy replaces the whole site, so any release missing from this
# copy disappears from the feed. Only an HTTP 200 with complete items passes; a
# 404 is an error too, since the feed has been live since 1.0.2.
#
# REQUIRED_TAG is the newest release the feed should already list. It catches a
# stale copy: Pages caches for 10 minutes and ignores query strings, so there is
# no way to ask for a fresh one.
set -euo pipefail

if [[ $# -ne 1 || -z "${REQUIRED_TAG:-}" ]]; then
  echo "usage: REQUIRED_TAG=vX.Y.Z $(basename "$0") <output file>" >&2
  exit 2
fi
OUT="$1"
APPCAST_URL="${APPCAST_URL:-https://rcam.strawdynamics.com/appcast.xml}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

status="$(curl -sS -L --retry 3 --max-time 60 -o "$work/appcast.xml" -w '%{http_code}' "$APPCAST_URL")"
if [[ "$status" != 200 ]]; then
  echo "error: fetching $APPCAST_URL returned HTTP $status" >&2
  exit 1
fi

python3 - "$work/appcast.xml" "${REQUIRED_TAG#v}" <<'PY'
import sys
import xml.etree.ElementTree as ET

path, required = sys.argv[1:]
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
if required not in versions:
    sys.exit(f"error: the live appcast lists {versions}, not the release {required}.\n"
             "       If that release was deployed in the last 10 minutes, try again once\n"
             "       Pages' cache expires. Otherwise re-run its release workflow first.")
print("Live appcast entries:", ", ".join(map(str, versions)))
PY

cp "$work/appcast.xml" "$OUT"
