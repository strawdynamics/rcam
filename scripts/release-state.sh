#!/bin/bash
# Decide whether a release run builds, or resumes one that already published.
#
# Usage: scripts/release-state.sh <releases.json> <tag>
#
# <releases.json> is GitHub's "list releases" response. Prints two lines for
# $GITHUB_ENV:
#   REUSE_RELEASE  true when <tag> is already published with its appcast item,
#                  so the run must deploy those files and not build new ones
#   PREVIOUS_TAG   the newest other published release, which the live feed must
#                  already list
#
# Fails when a higher version is already published. sparkle:version is the build
# time, so building an older version now would offer it to users as an update.
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "usage: $(basename "$0") <releases.json> <tag>" >&2
  exit 2
fi

python3 - "$1" "$2" <<'PY'
import json
import re
import sys

path, tag = sys.argv[1:]

def version(tag):
    if not re.fullmatch(r"v\d+(\.\d+)*", tag):
        sys.exit(f"error: {tag} is not a vX.Y.Z tag")
    return [int(part) for part in tag[1:].split(".")]

with open(path) as file:
    releases = json.load(file)
mine = [r for r in releases if r["tag_name"] == tag]
others = [r["tag_name"] for r in releases if r["tag_name"] != tag and not r["draft"] and not r["prerelease"]]
if not others:
    sys.exit("error: found no earlier published release")
previous = max(others, key=version)
if version(previous) > version(tag):
    sys.exit(f"error: {previous} is already published; not releasing the older {tag}")

if any(r["draft"] for r in mine):
    sys.exit(f"error: {tag} has a draft release, probably from an upload that was cut off.\n"
             "       It was never public. Delete the draft, then re-run.")
if mine:
    assets = {a["name"] for a in mine[0]["assets"] if a["state"] == "uploaded"}
    missing = {f"RCam-{tag[1:]}.dmg", "appcast-item.xml"} - assets
    if missing:
        sys.exit(f"error: release {tag} exists without {', '.join(sorted(missing))}, so this run can't\n"
                 "       finish it. Delete the release, then re-run to build it again.")

print(f"REUSE_RELEASE={'true' if mine else 'false'}")
print(f"PREVIOUS_TAG={previous}")
PY
