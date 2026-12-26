#!/bin/sh
# Puts what the page needs into a folder that is served.
#
#   sh merch-table/tools/put.sh /moods/merch/table
#
# In place: the folder itself is never replaced, since a container may have it
# mounted (maybelle-config, mood_servers), and a new folder of the same name is
# not the one it sees.
set -eu

here=$(cd "$(dirname "$0")/.." && pwd)
dest=${1:?usage: put.sh <folder>}

mkdir -p "$dest"
for part in src assets vendor; do
    rm -rf "${dest:?}/$part"
    cp -r "$here/$part" "$dest/$part"
done
rm -f "$dest/vendor/make.sh"
cp "$here/index.html" "$here/styles.css" "$dest/"
echo "put $(find "$dest" -type f | wc -l) files in $dest"
