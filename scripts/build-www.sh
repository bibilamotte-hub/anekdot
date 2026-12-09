#!/bin/sh
# Copies the web app into www/ (the folder Capacitor bundles into the iOS/Android app).
set -e
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www/js www/data www/icons
cp index.html styles.css features.css app.js manifest.webmanifest icon.svg privacy.html support.html www/
cp js/*.js www/js/
cp data/anecdotes.json www/data/
cp icons/*.png www/icons/
echo "www/ ready ($(ls www | wc -l | tr -d ' ') entries). The app also downloads the latest facts from the published site at launch."
