#!/bin/sh
# Runs the tests given, or all of them, with the node on the path.
cd "$(dirname "$0")/.." || exit 1
status=0
node -v
for file in ${*:-test/*.test.js}; do
  echo "$file"
  node "$file" || status=1
done
exit $status
