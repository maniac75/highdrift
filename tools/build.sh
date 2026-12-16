#!/bin/sh
# tools/build.sh app build/highdrift.wgt
# Packs a folder with the relay. It works on a copy in a neutral place, so that
# nothing about this computer ends up in the package. The trial gets an
# identity of its own and can live next to the app.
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
if [ "$folder" = trial ]; then
  cp app/js/relay-client.js "$copy/js/"
  sed -i '' -e "s/^var NAME = 'highdrift';/var NAME = 'highdrift-trial';/" -e 's/^var PORT = 18743;/var PORT = 18753;/' "$copy/service/relay.js"
  grep -q 18753 "$copy/service/relay.js" && grep -q highdrift-trial "$copy/service/relay.js"
fi
find "$copy" -name .DS_Store -delete
if grep -rlE '/Users/|/home/' "$copy"; then echo "local paths in the package"; exit 1; fi
mkdir -p "$(dirname "$out")"
rm -f "$out"
(cd "$copy" && zip -qrX "$out" .)
unzip -l "$out"
