# Anekdot

A TikTok-style app made only of facts: history, geopolitics, science, space, nature, body & medicine, inventions, arts & culture. In English, no dependencies, works offline, installable on iPhone.

## Features
- **For You** vertical feed (swipe / scroll / ↑↓ keys) and a **Following** feed by channel
- Two formats: **narrated "video"** (photo with camera moves, word-by-word captions, numbers that count up, emoji stickers, particles, segmented progress bar, confetti) and **photo carousel**
- **Pop quizzes** slipped into the feed about facts you just watched
- **Play** hub: **Daily 5**, **Quick quiz** & channel quizzes (auto-generated questions: fill-in-the-number, picture, which came first, guess the year), **Knew it?** swipe deck, **Time Machine** (timeline of 4,500 years), **Listen** mode (hands-free narration, sleep timer, lock-screen controls)
- **Explore**: search, channels, **Around the world** (facts by region), latest, not seen yet
- **Studio**: turn any fact into a **9:16 video with music** (MP4/WebM), a **story image** or a **square post**, then share or save
- **Reader**: photo credit & licence, year/region, **Go deeper** (Wikipedia summary), related facts, listen, report a mistake
- **Progress**: XP & levels, 27 badges, daily goal ring, streak, activity heatmap, onboarding with interests
- **Settings**: voice/speed, text size, reduce motion, haptics, daily goal, daily reminder (native app), export/import/reset data, privacy & credits
- **Anti-repetition algorithm**: already-seen facts sink, new ones rise, it learns your tastes, "show less" per channel, never the same category 3 times in a row
- **15 new facts every Monday, Wednesday and Friday** (scheduled task `anekdot-new-facts`, instructions in `UPDATE.md`)
- **App Store / Google Play ready** through Capacitor: see `APPSTORE.md`

## Run on your computer
```bash
cd Anekdot && python3 -m http.server 8765
```
Then open http://localhost:8765 (it doesn't work by double-clicking `index.html`).

## Install on iPhone
The app has to be online over HTTPS (e.g. GitHub Pages, free). Then on the iPhone: open the link in **Safari** → **Share** button → **Add to Home Screen**. It opens full-screen with its own icon, works offline, and picks up new facts automatically.

## Files
- `index.html`, `styles.css`, `app.js`: the core app (feed, reader, explore, profile)
- `features.css`, `js/game.js` (XP, badges, onboarding), `js/play.js` (Play hub, quizzes, deck, Time Machine, Listen), `js/studio.js` (video & image export), `js/native.js` (iOS/Android bridge)
- `privacy.html`, `support.html`: pages required by the App Store
- `package.json`, `capacitor.config.json`, `scripts/build-www.sh`, `assets/`: native app packaging (see `APPSTORE.md`)
- `data/anecdotes.json`: the facts (images and sources come from English Wikipedia)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline mode & iPhone install
- `tools/check.py`: validator (`--online` checks the Wikipedia pages, `--list` lists existing topics)
- `UPDATE.md`: how to add facts

Your data (likes, notes, posts) stays on the device (localStorage).
