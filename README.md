# QRazy Drop

[**Offline QR (PNG)**](docs/offline.png) · [Offline QR (SVG)](docs/offline.svg) · [Play on the web](https://kuantumknight.github.io/QRazy-Tetris/)

## Watch the game unpack

Open the [QR reader](https://kuantumknight.github.io/QRazy-Tetris/) and choose **Upload QR image**, **Scan with camera**, or **Unpack this QR** to try the included code. For a camera scan, center the whole QR in the frame. The reader accepts either QRazy Drop code.

Select a step to inspect the QR text, verification fingerprint, compressed bytes or final HTML. Press **Play game** to start. The browser reads the image locally with [jsQR](https://github.com/cozmo/jsQR) and stops the camera after scanning. No image goes to a server.

## Play offline on the first scan

1. Scan the code below with a QR reader that can copy the entire result as text.
2. Copy the full result, starting with `data:text/html,`. Paste it into a compatible browser's address bar and press **Go**.
3. Tap **Play**. You can do all three steps in airplane mode on a device that has never visited the game.

<a href="docs/offline.png"><img src="docs/offline.png" width="555" alt="QRazy Drop offline game"></a>

Some phone cameras only offer web links, and some browsers restrict [data URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data). If your scanner shows no usable action, try a reader that supports copying raw text. Only open embedded games from sources you trust.

For a normal camera link, use the [web QR](docs/qr.png). It needs internet on the first visit and works offline afterward while the launcher stays cached. Both codes are available from the QR button in the web game.

## How to play

Tap **Play**, then **Drop**. The first bar fits the gap at the bottom. Clear rows for 100 points each as the blocks speed up. The game ends when the next piece has no room to enter. **Retry** starts a fresh round and keeps your best score until you leave the page.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Left / Right | ← / → |
| Rotate clockwise | Rotate | ↑ |
| Drop instantly | Drop | ↓ |
| Start, pause, resume or retry | Play, pause icon, Resume or Retry | Space |

## What's in the QR?

The **offline QR** holds a 2,314-byte HTML data URL. It includes the compressed game, compact styling and the code that decompresses it using the browser's built-in gzip support. It makes no network requests and needs no cache, service worker or previous visit.

The **web QR** contains a 1,936-byte HTTPS URL. Everything after the `#` is a Base64URL-encoded gzip stream. It expands from 1,417 bytes into a complete HTML game with its own board, drawing code, controls and scoring. You can also open [game.html](game.html) directly in a browser.

The reader checks the full offline data URL or the web link's fragment against its expected SHA-256 digest. It extracts the verified game, adds the arcade styling and displays it in a sandboxed frame. It never follows uploaded links or executes the QR's loader. The first visit to the website requires a connection. The service worker caches the reader, decoder and artwork for later offline use.

## Build and test

Use Python 3.11+, Node.js 22+ and Chrome. Run these commands in the repository root.

```sh
python -m pip install -r requirements.txt
npm ci
npm run build
npx playwright-core install webkit
python -m http.server 8765 --bind 127.0.0.1 --directory docs
```

Open [the local game](http://127.0.0.1:8765/) or run `npm test` in a second terminal. The offline tests decode the PNG and open the result in fresh Chromium and WebKit sessions with networking disabled and service workers blocked. Run just those tests without a server with `node --test --test-name-pattern="first launch" test.mjs`.

The build minifies the game and QR decoder, checks both QR images byte-for-byte and writes the verification digests. The web URL must stay below 2,000 bytes. The offline QR uses up to 2,331 bytes with medium error correction. Publish `docs/` from the `main` branch with GitHub Pages. Change `PREFIX` in `build.py` if the public address changes. Increment the cache version in `docs/sw.js` when updating the site. A changed digest requires a fresh web QR. Existing offline codes keep working independently.
