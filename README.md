# Full Page Screenshot - Chrome Extension

A lightweight Chrome extension that captures an **entire webpage from top to bottom** and saves it as a single JPG or PNG image. No account needed, no permissions beyond the active tab, fully offline.

---

## Features

- Captures the **full scrollable page** — not just what's visible on screen
- Stitches everything into **one seamless image**
- **JPG** (with quality control) or **PNG** output
- Three quality presets: **Low** | **Medium** | **Max**
- Hides sticky headers/navbars automatically so they don't repeat
- Preview with **dimensions and file size** before downloading
- Works on Retina / HiDPI displays
- Zero external dependencies — runs entirely in your browser

---

## Quick Start

### 1. Download the extension

```bash
git clone https://github.com/dwivedialind/full-page-screenshot.git
```

Or click the green **Code** button above and select **Download ZIP**, then unzip it.

### 2. Load it in Chrome

1. Open Chrome and go to **`chrome://extensions/`**
2. Turn on **Developer mode** (toggle in the top-right corner)
3. Click **Load unpacked**
4. Select the `full-page-screenshot` folder you just downloaded
5. The extension icon will appear in your toolbar

> **Tip:** Click the puzzle icon in Chrome's toolbar and pin the extension for easy access.

### 3. Take a screenshot

1. Go to any webpage you want to capture
2. Click the **Full Page Screenshot** icon in the toolbar
3. Pick your quality and format
4. Click **Capture Full Page**
5. Preview the result, then click **Download**

That's it!

---

## Options

| Option | What it does |
|--------|-------------|
| **Quality** (Low / Medium / Max) | Controls JPG compression. Lower = smaller file. |
| **Format** (JPG / PNG) | JPG is smaller, PNG is lossless. |
| **Hide fixed/sticky elements** | Hides navbars, floating buttons, cookie banners, etc. so they don't repeat in every slice. Enabled by default. |

---

## How It Works

1. A small helper script measures the full page height
2. The page is scrolled one viewport at a time from top to bottom
3. Each visible viewport is captured using Chrome's built-in screenshot API
4. All slices are stitched together on a canvas into one image
5. The final image is exported and ready to download

No data ever leaves your browser. Everything runs locally.

---

## Good to Know

- **Chrome-only pages** like `chrome://settings` or `about:blank` can't be captured (Chrome blocks extensions from accessing those).
- **Very tall pages** will produce large images — use JPG with Low/Medium quality to keep file sizes manageable.
- **Lazy-loaded content** (images that load as you scroll) may not fully render if the page hasn't loaded them yet. Scroll through the page once before capturing if you notice missing images.

---

## Contributing

Found a bug or have a feature idea? Open an issue or submit a pull request — all contributions are welcome.

---

## License

MIT — free to use, modify, and distribute.
