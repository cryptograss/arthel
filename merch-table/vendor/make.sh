#!/bin/sh
# Makes the two libraries the page loads, each as one ES module, with its licence beside it.
#
#   sh merch-table/vendor/make.sh [out-dir]      (needs npm and the network)
#
# three isn't one of arthel's dependencies, so its version is said here.
# js-yaml is: the page gets the version arthel's own package-lock.json has,
# so the list is read by the same parser in the browser as in the tests.
set -eu

THREE=0.188.0
ESBUILD=0.25

here=$(cd "$(dirname "$0")" && pwd)
out=${1:-$here}
YAML=$(node -p "require('$here/../../package-lock.json').packages['node_modules/js-yaml'].version")

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
echo '{ "private": true }' > package.json
npm install --no-audit --no-fund --loglevel=error "three@$THREE" "js-yaml@$YAML" "esbuild@$ESBUILD"

printf "export * from 'three';\nexport { OrbitControls } from 'three/addons/controls/OrbitControls.js';\n" > entry-three.js
printf "export { load } from 'js-yaml';\n" > entry-yaml.js
mkdir -p "$out"
for pair in entry-three.js:three.bundle.min.js entry-yaml.js:js-yaml.min.js; do
    ./node_modules/.bin/esbuild "${pair%%:*}" --bundle --minify --format=esm --target=es2020 \
        --legal-comments=inline --log-level=warning --outfile="$out/${pair##*:}"
done
cp node_modules/three/LICENSE "$out/three.LICENSE"
cp node_modules/js-yaml/LICENSE "$out/js-yaml.LICENSE"
echo "three $THREE, js-yaml $YAML -> $out"
