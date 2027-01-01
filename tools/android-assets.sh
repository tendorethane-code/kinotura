#!/bin/sh
# Puts the built site into the Android app, for a first start without internet. Run after `npm run build`.
set -e
cd "$(dirname "$0")/.."
rm -rf android/app/build/site && mkdir -p android/app/build/site/www
cp -R dist/. android/app/build/site/www/
# Big fonts for rare scripts in the PDF are fetched when needed, as on the site.
rm -rf android/app/build/site/www/fonts/fb android/app/build/site/www/sw.js android/app/build/site/www/workbox-*.js android/app/build/site/www/tentang
du -sh android/app/build/site/www
