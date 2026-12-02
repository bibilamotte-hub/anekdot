# Anekdot

A TikTok-style app made only of facts: history, geopolitics, science, space, nature, body & medicine, inventions, arts & culture. In English, no dependencies, works offline, installable on iPhone.

## Features
- **For You** vertical feed (swipe / scroll / ↑↓ keys) and a **Following** feed by channel
- Two formats: **narrated "video"** (photo with camera moves, word-by-word captions, highlighted numbers, emoji stickers, particles, segmented progress bar, confetti) and **photo carousel** (swipe horizontally)
- Voice narration (built-in speech synthesis, voice and speed adjustable)
- Like (double-tap), notes/comments, save, share (link or text), source on Wikipedia
- **Explore**: search, 8 channels, latest facts, not-seen-yet
- **Create**: post your own fact (photo, emojis, video or carousel format)
- **Saved**: saved / liked / history · **Profile**: stats, day streak, settings
- **Anti-repetition algorithm**: already-seen facts sink to the bottom, new ones rise, it learns your favourite categories and never shows the same category 3 times in a row
- 120 facts at launch, **8 new ones every Monday, Wednesday and Friday** (scheduled task `anekdot-new-facts` in the Claude app, instructions in `UPDATE.md`)

## Run on your computer
```bash
cd Anekdot && python3 -m http.server 8765
```
Then open http://localhost:8765 (it doesn't work by double-clicking `index.html`).

## Install on iPhone
The app has to be online over HTTPS (e.g. GitHub Pages, free). Then on the iPhone: open the link in **Safari** → **Share** button → **Add to Home Screen**. It opens full-screen with its own icon, works offline, and picks up new facts automatically.

## Files
- `index.html`, `styles.css`, `app.js`: the app
- `data/anecdotes.json`: the facts (images and sources come from English Wikipedia)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline mode & iPhone install
- `tools/check.py`: validator (`--online` checks the Wikipedia pages, `--list` lists existing topics)
- `UPDATE.md`: how to add facts

Your data (likes, notes, posts) stays on the device (localStorage).
