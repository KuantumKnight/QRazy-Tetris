# QRazy Drop

[**Play in your browser**](https://kuantumknight.github.io/QRazy-Tetris/) · [Full-size PNG](docs/qr.png) · [SVG](docs/qr.svg)

Scan this code with your phone camera to play. The first scan needs internet to load the launcher. After that, scan again in the same browser to play offline while the launcher is cached.

<a href="https://kuantumknight.github.io/QRazy-Tetris/"><img src="docs/qr.png" width="519" alt="Scan to play QRazy Drop"></a>

## How to play

Tap **Play**, then **Drop**. The first bar fits the gap at the bottom. Clear rows for 100 points each as the blocks speed up. The game ends when the next piece has no room to enter. **Retry** starts a fresh round and keeps your best score until you leave the page.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Left / Right | ← / → |
| Rotate clockwise | Rotate | ↑ |
| Drop instantly | Drop | ↓ |
| Start, pause, resume or retry | Play, pause icon, Resume or Retry | Space |

## What's in the QR?

The QR contains a **1,936-byte URL**. Everything after the `#` is a Base64URL-encoded gzip stream. It expands from 1,417 bytes into a complete HTML game with its own board, drawing code, controls and scoring. You can also open [game.html](game.html) directly in a browser.

The GitHub Pages launcher checks the fragment against the build's SHA-256 digest before decompressing it. It adds the arcade styling and displays the game in a sandboxed frame. Only visits without a fragment use the separate `payload.txt` fallback. The service worker caches the launcher and artwork. Clearing browser storage removes offline access.

## Build and test

Use Python 3.11+, Node.js 22+ and Chrome. Run these commands in the repository root.

```sh
python -m pip install -r requirements.txt
npm ci
npm run build
npx playwright-core install webkit
python -m http.server 8765 --bind 127.0.0.1 --directory docs
```

Open [the local game](http://127.0.0.1:8765/) or run `npm test` in a second terminal. The tests cover Chromium and WebKit, including a round played from the decompressed HTML with networking disabled.

The build minifies the script, enforces the 2,000-byte budget, checks that the QR decodes byte-for-byte, and writes the images, fallback and digest. Publish `docs/` from the `main` branch with GitHub Pages. Change `PREFIX` in `build.py` if the public address changes. Increment the cache version in `docs/sw.js` when updating the site. A new game digest requires a fresh QR.
