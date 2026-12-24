#!/bin/sh
# Runs the service, catalogue, song and station tests on the Node of Tizen 5.0. On Apple silicon it needs Rosetta.
cd "$(dirname "$0")/.." || exit 1
bin="$PWD/node_modules/.node4/node_modules/node-darwin-x64/bin"
[ -x "$bin/node" ] || npm install --silent --no-save --force --prefix node_modules/.node4 node-darwin-x64@4.9.1 || exit 1
PATH="$bin:$PATH" tools/test.sh test/relay.test.js test/catalog.test.js test/song.test.js test/stations.test.js
