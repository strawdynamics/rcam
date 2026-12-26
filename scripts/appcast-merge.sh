#!/bin/bash
# Put one release's <item> at the top of a Sparkle appcast.
#
# Usage: scripts/appcast-merge.sh <existing appcast.xml> <appcast-item.xml> > appcast.xml
#
# <existing> is the live feed, from scripts/appcast-fetch.sh. <appcast-item.xml>
# is the item scripts/release.sh writes to build/release/.
#
# An existing item with the same download URL is replaced, so a re-run lists the
# release once, and a release that was deleted and rebuilt doesn't keep an item
# signed for the old DMG.
#
# Newest first is only convention -- Sparkle picks the highest sparkle:version
# whatever the order -- but it keeps the feed readable. Old items stay, so a
# copy several versions behind still finds the latest.
#
# Line-based on purpose: the feed is only ever written by this script and the
# seed in site/, so every <item>, </item> and </channel> has its own line. The
# result is parsed before it's printed, to check that no other release was lost.
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "usage: $(basename "$0") <existing appcast.xml> <appcast-item.xml> > appcast.xml" >&2
  exit 2
fi
EXISTING="$1"
ITEM="$2"

for file in "$EXISTING" "$ITEM"; do
  if [[ ! -s "$file" ]]; then
    echo "error: '$file' is missing or empty" >&2
    exit 1
  fi
done

url="$(sed -n 's:.*<enclosure url="\([^"]*\)".*:\1:p' "$ITEM")"
if [[ -z "$url" ]]; then
  echo "error: '$ITEM' has no <enclosure url>" >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

awk -v item="$ITEM" -v url="<enclosure url=\"$url\"" '
  !done && /^[[:space:]]*(<item>|<\/channel>)/ {
    while ((getline line < item) > 0) print line
    done = 1
  }
  /^[[:space:]]*<item>/ { held = ""; holding = 1 }
  holding {
    held = held $0 "\n"
    if (/^[[:space:]]*<\/item>/) {
      if (!index(held, url)) printf "%s", held
      holding = 0
    }
    next
  }
  { print }
' "$EXISTING" > "$work/merged.xml"

python3 - "$EXISTING" "$work/merged.xml" "$url" <<'PY'
import sys
import xml.etree.ElementTree as ET

def urls(path):
    try:
        items = ET.parse(path).getroot().findall("./channel/item")
    except ET.ParseError as error:
        sys.exit(f"error: {path} is not well-formed XML: {error}")
    return [item.find("enclosure").get("url") for item in items]

existing, merged, new = sys.argv[1:]
want = [new] + [url for url in urls(existing) if url != new]
if urls(merged) != want:
    sys.exit(f"error: the merged appcast lists {urls(merged)}, expected {want}")
PY

cat "$work/merged.xml"
