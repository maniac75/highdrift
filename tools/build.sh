#!/bin/sh
# tools/build.sh app build/highdrift.wgt
# Packs a folder with the relay. It works on a copy in a neutral place, so that
# nothing about this computer ends up in the package.
set -e
cd "$(dirname "$0")/.."
root="$PWD"
folder="$1"
case "$2" in /*) out="$2" ;; *) out="$root/$2" ;; esac
[ -f "$folder/config.xml" ] || { echo "usage: tools/build.sh <folder> <out.wgt>"; exit 1; }
copy="$(mktemp -d /private/tmp/highdrift-build.XXXXXX)"
trap 'rm -rf "$copy"' EXIT
cp -R "$folder/." "$copy/"
mkdir -p "$copy/service" "$copy/js"
cp service/*.js "$copy/service/"
find "$copy" -name .DS_Store -delete
if grep -rlE '/Users/|/home/' "$copy"; then echo "local paths in the package"; exit 1; fi
mkdir -p "$(dirname "$out")"
rm -f "$out"
(cd "$copy" && zip -qrX "$out" .)
unzip -l "$out"
