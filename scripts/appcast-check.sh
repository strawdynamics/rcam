#!/bin/bash
# Check that an appcast item describes exactly this DMG: its version, download
# URL, size, and an EdDSA signature that the app's own public key accepts.
# Sparkle refuses the update on users' Macs if any of these is off.
#
# Usage: scripts/appcast-check.sh <appcast-item.xml> <dmg> <version>
set -euo pipefail

if [[ $# -ne 3 ]]; then
  echo "usage: $(basename "$0") <appcast-item.xml> <dmg> <version>" >&2
  exit 2
fi
ITEM="$1"
DMG="$2"
VERSION="$3"
KEY="$(awk '$1 == "SUPublicEDKey:" {print $2}' "$(dirname "$0")/../project.yml")"

signature="$(python3 - "$ITEM" "$DMG" "$VERSION" <<'PY'
import os
import sys
import xml.etree.ElementTree as ET

path, dmg, version = sys.argv[1:]
NS = "http://www.andymatuschak.org/xml-namespaces/sparkle"
S = "{" + NS + "}"
with open(path, encoding="utf-8") as file:
    items = ET.fromstring(f'<rss xmlns:sparkle="{NS}">{file.read()}</rss>').findall("item")
if len(items) != 1:
    sys.exit(f"error: {path} has {len(items)} items, expected 1")
item, enclosure = items[0], items[0].find("enclosure")
if enclosure is None:
    sys.exit(f"error: {path} has no enclosure")
if not (item.findtext(S + "version") or "").isdigit():
    sys.exit(f"error: {path} has no numeric sparkle:version")
expected = {
    "version": (item.findtext(S + "shortVersionString"), version),
    "url": (enclosure.get("url"), f"https://github.com/strawdynamics/rcam/releases/download/v{version}/RCam-{version}.dmg"),
    "length": (enclosure.get("length"), str(os.path.getsize(dmg))),
}
for name, (got, want) in expected.items():
    if got != want:
        sys.exit(f"error: the appcast item's {name} is {got}, expected {want}")
print(enclosure.get(S + "edSignature") or "")
PY
)"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cat > "$work/verify.swift" <<'SWIFT'
import CryptoKit
import Foundation

let args = CommandLine.arguments
guard let key = Data(base64Encoded: args[1]), let signature = Data(base64Encoded: args[2]),
      let publicKey = try? Curve25519.Signing.PublicKey(rawRepresentation: key),
      let dmg = FileManager.default.contents(atPath: args[3]),
      publicKey.isValidSignature(signature, for: dmg)
else { exit(1) }
SWIFT
if ! xcrun swift "$work/verify.swift" "$KEY" "$signature" "$DMG"; then
  echo "error: the appcast item's edSignature does not match $DMG" >&2
  exit 1
fi
echo "The appcast item matches $(basename "$DMG"): version, URL, size and signature"
