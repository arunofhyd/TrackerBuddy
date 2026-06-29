# Releasing a Shareable Single-File Build

This guide explains how to generate the standalone `TrackerBuddy-standalone.html`
file — one self-contained HTML file you can hand to testers. No coding needed.

> **What this file is:** a single HTML file with ALL the app inside it (code,
> styles, fonts, icons, images, splash video, and all 20 languages). It works by
> double-clicking — no install, no server. **Login/sync still needs internet**
> (Firebase); **Guest Mode works fully offline.**

---

## ✅ One-time setup (only if Node isn't installed)

You need Node.js installed. Check by running:

```bash
node --version
```

If it prints something like `v24.x.x`, you're good — skip to the next section.
If it says "command not found", install it once:

```bash
# 1. Install Apple Homebrew (skip if you already have `brew`)
/usr/bin/curl https://artifacts.apple.com/sdp/g/liv/liv-%5BRELEASE%5D.macos -o /tmp/liv && chmod +x /tmp/liv && /tmp/liv brew install
# → open a NEW terminal tab, then:
brew install node@24
```

Then install the project's dependencies once:

```bash
npm install
```

---

## 🚀 Making a fresh shareable file (the everyday command)

From inside the project folder, run **one command**:

```bash
npm run build:single
```

When it finishes you'll see:

```
✓ Shareable file ready: TrackerBuddy-standalone.html
```

That file appears in the project folder. **That's the file you share.** Done!

---

## 📤 What to do with the file

- Hand `TrackerBuddy-standalone.html` to testers (shared drive recommended — it's ~15 MB, which some email systems reject).
- Testers just double-click it to open in their browser.
- See `SHARING.md` for the note to send testers.

---

## 🔁 When to re-run it

Re-run `npm run build:single` any time you (or a developer) change the app and
want an updated file to share. It always overwrites the old one.

---

## 🧩 How it works (for the curious — not required reading)

`npm run build:single` does two things automatically:

1. **`vite build --config vite.config.singlefile.js`** — bundles all the app
   code + CSS into one HTML using the `vite-plugin-singlefile` plugin.
2. **`node scripts/inline-remaining.mjs`** — embeds the leftover bits (images,
   splash video, PWA manifest) as base64 so nothing is left external, then drops
   the finished `TrackerBuddy-standalone.html` in the project root.

Your **normal** build (`npm run build`, used for Firebase Hosting) is untouched
and still works exactly as before. The single-file setup is fully additive.
