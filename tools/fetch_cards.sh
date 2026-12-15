#!/usr/bin/env bash
# Fetches the Dondorf card images (FreeBSD licence) from the Solitairey project into games/pasjans/cards/.
# The game itself (games/pasjans/) is our own code.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
git clone --depth 1 -q https://github.com/foss-card-games/Solitairey "$TMP/repo"
rm -rf "$ROOT/games/pasjans/cards"
cp -r "$TMP/repo/docs/dondorf" "$ROOT/games/pasjans/cards"
mkdir -p "$ROOT/games/licenses"
cp "$TMP/repo/LICENSE" "$ROOT/games/licenses/solitairey-LICENSE.txt"
du -sh "$ROOT/games/pasjans/cards"
