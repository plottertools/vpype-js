#!/usr/bin/env bash
# Fetch the Python vpype source into ./vpype-master (gitignored).
#
# This is only needed to REGENERATE things derived from the original project:
#   - parity baselines:      npm run parity:baselines  (also needs uv: https://docs.astral.sh/uv/)
#   - Hershey font data:     uvx --from ./vpype-master python scripts/convert-fonts.py
#   - HPGL device configs:   uvx --from ./vpype-master python scripts/generate-hpgl-config.py
#
# Running `npm test` does NOT require this: parity baselines are checked in.
#
# Usage: scripts/fetch-vpype.sh [git-ref]   (default: master)

set -euo pipefail

REF="${1:-master}"
DEST="vpype-master"

if [ -d "$DEST" ]; then
  echo "$DEST already exists; remove it first to re-fetch." >&2
  exit 1
fi

echo "Cloning abey79/vpype@$REF into $DEST ..."
git clone --depth 1 --branch "$REF" https://github.com/abey79/vpype.git "$DEST"
rm -rf "$DEST/.git"
echo "Done. ($DEST is gitignored — it never gets committed.)"
