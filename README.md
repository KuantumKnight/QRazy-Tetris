<h1 align="center">QRazy Tetris</h1>
<p align="center">
  A complete falling-block game in a single QR code.<br>
  <strong>2,314 bytes used. 17 bytes to spare.</strong>
</p>
<p align="center">
  <a href="https://kuantumknight.github.io/QRazy-Tetris/"><strong>Play the demo</strong></a> &nbsp; · &nbsp;
  <a href="docs/offline.png">Get the offline QR</a> &nbsp; · &nbsp;
  <a href="game.html">Read the game code</a>
</p>
<p align="center">
  <a href="https://kuantumknight.github.io/QRazy-Tetris/"><img src=".github/demo.gif" width="900" alt="QRazy Tetris reads the QR, verifies the bytes, unpacks the HTML and starts a round. The first drop clears a row."></a>
</p>

## Try it in 10 seconds

[Open the reader](https://kuantumknight.github.io/QRazy-Tetris/), choose **Unpack this QR**, then **Play game**. Hit **Drop** right away. The first bar fits the gap at the bottom for an instant 100 points.

Clear rows for 100 points each as the blocks speed up. When the next piece runs out of room, **Retry** starts a fresh round. Your best score lasts until you leave the game.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | <kbd>←</kbd> <kbd>→</kbd> | Left / Right |
| Rotate clockwise | <kbd>↑</kbd> | Rotate |
| Drop instantly | <kbd>↓</kbd> | Drop |
| Start, pause, resume or retry | <kbd>Space</kbd> | Play / Pause / Resume / Retry |

## How the game fits

A [Version 40 QR with medium error correction](https://www.qrcode.com/en/about/version.html) holds **2,331 bytes** in byte mode. The offline game starts out 508 bytes too large, even after minification.

| Stage | Bytes | What's inside |
| --- | ---: | --- |
| Minified HTML | 2,839 | Canvas renderer, seven pieces, collision checks, scoring, controls and styling |
| Gzip | 1,552 | The same HTML compressed into binary |
| Base64 | 2,072 | Text that can travel inside a URL |
| Final QR payload | **2,314** | The encoded game plus 242 bytes for the data URL and inline loader |

The [build script](build.py) minifies [the game](game.html), applies the [compact offline styling](offline.css) and generates both QR codes. It reads each generated image back and compares the decoded bytes against the original input.

Upload a QR image or scan one with your camera to follow the process in reverse. Select any step to inspect the raw text, SHA-256 fingerprint, compressed bytes or final HTML. The [reader](docs/launcher.js) processes images on your device, checks the fingerprint before decompression and runs the verified game in a sandboxed frame.

The skyline, scanner and unpacking interface belong to the website. The offline QR carries everything needed for gameplay, including its own styling. It makes zero network requests, even on the first play.

## Pick a QR

| | [Offline QR](docs/offline.png) | [Web QR](docs/qr.png) |
| --- | --- | --- |
| Encoded size | 2,314 bytes | 1,936 bytes |
| First play | Works in airplane mode with a compatible reader and browser | Tap the camera link while online |
| Where the game lives | Inside a self-contained HTML data URL | Inside the link after `#`. The website supplies the launcher. |
| Downloads | [PNG](docs/offline.png) · [SVG](docs/offline.svg) | [PNG](docs/qr.png) · [SVG](docs/qr.svg) |

<details>
<summary><strong>Try the offline QR in airplane mode</strong></summary>

1. Display the code below on another screen. Put your phone in airplane mode.
2. Use a QR reader that can copy the full scan as text. It starts with `data:text/html,`.
3. Paste the entire result into a compatible browser's address bar, press **Go**, then **Play**.

<a href="docs/offline.png"><img src="docs/offline.png" width="555" alt="Self-contained offline QRazy Tetris game"></a>

Some camera apps only recognize web links, and browsers can restrict [data URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data). Only open embedded HTML from sources you trust. If your phone blocks it, use the web reader, which also works offline after its first successful load while the site remains cached.

</details>

## Run locally

[![Game checks](https://github.com/KuantumKnight/QRazy-Tetris/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/KuantumKnight/QRazy-Tetris/actions/workflows/checks.yml)

For the game alone, open [game.html](game.html) in a browser. To try the full reader, serve the checked-in site from the repository root.

```sh
python -m http.server 8765 --bind 127.0.0.1 --directory docs
```

Open [localhost](http://127.0.0.1:8765/). No build or API key is required.

<details>
<summary><strong>Rebuild the QRs and run the browser tests</strong></summary>

Use Python 3.11, Node.js 24 and Chrome. With the server running, open a second terminal in the repository root and use a Python virtual environment.

```sh
python -m pip install -r requirements.txt
npm ci
npm run build
npx playwright-core install webkit
npm test
```

On Linux, use `npx playwright-core install --with-deps webkit` to include system dependencies.

To verify first-launch offline play without a local server, run just the following tests after installing the dependencies.

```sh
node --test --test-name-pattern="first launch" test.mjs
```

The [tests](test.mjs) decode the actual PNG and open the result in fresh Chrome and WebKit sessions with networking disabled and service workers blocked. The full suite also covers uploads, a simulated camera feed, game controls, restart, rejected input and cached offline play.

To host a fork, set `PREFIX` in [build.py](build.py) to your Pages URL ending in `/#` and update the preview URLs in [index.html](docs/index.html). Rebuild, bump the cache version in [sw.js](docs/sw.js) and publish `docs/` from `main`. A changed web game fingerprint requires a fresh web QR. Existing standalone codes keep their original game.

</details>

Built with JavaScript and Canvas. [Terser](https://github.com/terser/terser) minifies the game, [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) generates the codes and [jsQR](https://github.com/cozmo/jsQR) reads them in the browser.
