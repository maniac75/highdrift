#!/bin/sh
# Old TVs stop at the first word of newer JavaScript, so every shipped file must parse as ES5.
cd "$(dirname "$0")/.." || exit 1
status=0
for file in $(find app service -name '*.js' 2>/dev/null); do
  npx --yes acorn@8 --ecma5 --silent "$file" || { echo "not ES5: $file"; status=1; }
done
exit $status
