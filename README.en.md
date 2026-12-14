# QR Scanner for Teachers

🇺🇦 [Українська версія](README.md)

A simple QR code scanner for the classroom. The teacher shows a QR code from a textbook to the laptop camera, and the link opens in the browser automatically. The site can be installed as a standalone app.

## Features

- Reads QR codes from a laptop or phone camera.
- Opens the scanned link in a new tab. Auto-open can be turned off in the menu.
- The camera preview can be mirrored (only the on-screen image, scanning is unchanged).
- Shows the scanned text with the buttons "Open", "Copy" and "Scan next".
- Keeps the last 20 scans in the browser (history is never sent anywhere). The history is collapsed and expands on click.
- Installs as an app (PWA) and works offline after the first load (the QR decoder is loaded from a CDN if the browser has no built-in QR detector).
- Opens only `http` and `https` links. Other text is only displayed.

## Screenshots

![Start screen](docs/screenshots/01-start.png)

![Scanned code and history](docs/screenshots/02-result-history.png)

![Menu with rules and GitHub link](docs/screenshots/03-control-panel.png)

![Mobile view](docs/screenshots/04-mobile.png)

> The result card and history in the screenshot use demo data. The live camera did not run in the test environment.

## How to use

1. Open the site in Chrome or Edge.
2. Click "Start camera" and allow camera access.
3. Show the QR code to the camera: hold it flat, 15–30 cm away, in good light.
4. The link opens in a new tab. If the browser blocked the window, click "Open".

## Install as an app

- **Chrome or Edge:** click "Install" in the site header, or use the ⋮ menu → "Install site as an app".
- After installing, the scanner opens in its own window without the address bar.

## Run locally or on GitHub Pages

The site consists of `index.html`, `manifest.json`, `sw.js` and `icon.svg`, with no build step. The camera and installation work only over HTTPS or on `localhost`.

1. Copy the files into the repository.
2. In the repository settings: **Settings → Pages → Deploy from a branch → main / (root)**.
3. The site will be available at `https://<your-username>.github.io/qr-scanner/`.

For local testing, run `python3 -m http.server 8000` in the folder and open `http://localhost:8000`.

## Browser extension

The [`extension`](extension) folder contains a Chrome and Edge extension: circle a QR code on any page with a pencil, like Google Lens, and the extension reads it.

- Start: toolbar button, <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>Q</kbd>, or right-click → «Сканувати QR-код».
- The text is copied right away; the card has Open (for links), Copy and Again buttons.
- Works offline and sends nothing anywhere.

**Install without the Web Store:** open `chrome://extensions` (or `edge://extensions`), turn on Developer mode, click «Load unpacked» and choose the `extension` folder.

## Requirements

- Chrome, Edge or another modern browser with camera access.
- If there is no built-in `BarcodeDetector`, the [jsQR](https://github.com/cozmo/jsQR) library is loaded from a CDN for decoding.

## Structure

```
index.html     page, styles and scanner logic
manifest.json  app manifest for installation
sw.js          service worker (caching for offline use)
icon.svg       app icon
docs/          screenshots for the README
```

## License

Add a license if you plan to let others reuse the code.
