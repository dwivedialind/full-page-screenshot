// ============================================================
// Full Page Screenshot - Popup Script
// Orchestrates: inject content script → scroll → capture → stitch → download
// ============================================================

// DOM elements
const captureBtn = document.getElementById("capture-btn");
const progressSection = document.getElementById("progress-section");
const progressFill = document.getElementById("progress-fill");
const progressText = document.getElementById("progress-text");
const previewSection = document.getElementById("preview-section");
const previewImg = document.getElementById("preview-img");
const dimensionsEl = document.getElementById("dimensions");
const fileSizeEl = document.getElementById("file-size");
const downloadBtn = document.getElementById("download-btn");
const errorMsg = document.getElementById("error-msg");
const hideFixedCheckbox = document.getElementById("hide-fixed");

let selectedQuality = 0.85;
let selectedFormat = "jpeg";
let finalDataUrl = null;
let pageTitle = "";

// ── Quality / Format toggle ─────────────────────────────────
document.querySelectorAll(".quality-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".quality-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedQuality = parseFloat(btn.dataset.quality);
  });
});

document.querySelectorAll(".format-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".format-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedFormat = btn.dataset.format;
  });
});

// ── Capture Flow ────────────────────────────────────────────
captureBtn.addEventListener("click", startCapture);

async function startCapture() {
  hideError();
  previewSection.classList.add("hidden");
  captureBtn.disabled = true;
  showProgress("Preparing...", 0);

  try {
    // 1. Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) throw new Error("No active tab found.");

    // Check for restricted pages
    if (tab.url.startsWith("chrome://") || tab.url.startsWith("chrome-extension://") || tab.url.startsWith("about:")) {
      throw new Error("Cannot capture Chrome internal pages. Navigate to a website first.");
    }

    pageTitle = tab.title || "screenshot";

    // 2. Inject content script
    showProgress("Injecting helper...", 5);
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });

    // Small delay for script to initialize
    await sleep(100);

    // 3. Get page dimensions
    showProgress("Measuring page...", 10);
    const pageInfo = await sendToTab(tab.id, { action: "getPageInfo" });

    const {
      scrollWidth,
      scrollHeight,
      viewportWidth,
      viewportHeight,
      devicePixelRatio,
    } = pageInfo;

    const totalSlices = Math.ceil(scrollHeight / viewportHeight);

    console.log(
      `[Screenshot] Page: ${scrollWidth}x${scrollHeight}, Viewport: ${viewportWidth}x${viewportHeight}, DPR: ${devicePixelRatio}, Slices: ${totalSlices}`
    );

    // 4. Hide fixed/sticky elements if requested
    if (hideFixedCheckbox.checked) {
      await sendToTab(tab.id, { action: "hideFixed" });
    }

    // 5. Capture each viewport slice
    const captures = [];

    for (let i = 0; i < totalSlices; i++) {
      const targetY = i * viewportHeight;
      const pct = 15 + Math.round((i / totalSlices) * 65);
      showProgress(`Capturing ${i + 1} of ${totalSlices}...`, pct);

      // Scroll to position
      const scrollResult = await sendToTab(tab.id, {
        action: "scrollTo",
        x: 0,
        y: targetY,
      });

      // Wait for rendering
      await sleep(150);

      // Capture the visible viewport
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
        format: "png",
      });

      captures.push({
        dataUrl,
        targetY,
        actualY: scrollResult.actualY,
        index: i,
      });
    }

    // 6. Restore page state
    showProgress("Restoring page...", 82);
    await sendToTab(tab.id, { action: "restoreScroll" });

    // 7. Stitch images together
    showProgress("Stitching image...", 85);
    const result = await stitchCaptures(
      captures,
      scrollWidth,
      scrollHeight,
      viewportWidth,
      viewportHeight,
      devicePixelRatio
    );

    // 8. Show preview
    showProgress("Done!", 100);
    finalDataUrl = result.dataUrl;

    previewImg.src = result.dataUrl;
    dimensionsEl.textContent = `${result.width} x ${result.height}`;
    fileSizeEl.textContent = formatBytes(result.size);
    previewSection.classList.remove("hidden");

    setTimeout(() => progressSection.classList.add("hidden"), 600);
  } catch (err) {
    console.error("[Screenshot] Error:", err);
    showError(err.message);
    progressSection.classList.add("hidden");
  } finally {
    captureBtn.disabled = false;
  }
}

// ── Stitching ───────────────────────────────────────────────
async function stitchCaptures(
  captures,
  pageWidth,
  pageHeight,
  vpWidth,
  vpHeight,
  dpr
) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  // Canvas at device-pixel size
  canvas.width = Math.round(vpWidth * dpr);
  canvas.height = Math.round(pageHeight * dpr);

  // Load and draw each slice
  for (const cap of captures) {
    const img = await loadImage(cap.dataUrl);

    // Calculate the Y position on the canvas for this slice
    const drawY = Math.round(cap.actualY * dpr);

    // For the last slice, we may need to crop the top portion
    // because the browser may not have scrolled the full viewport height
    if (cap.index > 0) {
      const expectedY = cap.index * vpHeight;
      const drift = expectedY - cap.actualY;

      if (drift > 0) {
        // Page couldn't scroll far enough (we're at the bottom).
        // Only draw the bottom portion of this capture that's new content.
        const overlapPx = Math.round(drift * dpr);
        ctx.drawImage(
          img,
          0, overlapPx,                    // source x, y
          img.width, img.height - overlapPx, // source w, h
          0, drawY + overlapPx,             // dest x, y
          img.width, img.height - overlapPx  // dest w, h
        );
        continue;
      }
    }

    ctx.drawImage(img, 0, drawY);
  }

  // Export
  const mimeType = selectedFormat === "png" ? "image/png" : "image/jpeg";
  const quality = selectedFormat === "png" ? undefined : selectedQuality;
  const dataUrl = canvas.toDataURL(mimeType, quality);

  // Estimate size from base64
  const base64Length = dataUrl.split(",")[1].length;
  const sizeBytes = Math.round((base64Length * 3) / 4);

  return {
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    size: sizeBytes,
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load captured image"));
    img.src = src;
  });
}

// ── Download ────────────────────────────────────────────────
downloadBtn.addEventListener("click", () => {
  if (!finalDataUrl) return;

  const ext = selectedFormat === "png" ? "png" : "jpg";
  const safeName = pageTitle
    .replace(/[^a-z0-9\s-]/gi, "")
    .replace(/\s+/g, "-")
    .toLowerCase()
    .substring(0, 60);
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const filename = `${safeName}-${timestamp}.${ext}`;

  const a = document.createElement("a");
  a.href = finalDataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => document.body.removeChild(a), 100);
});

// ── Helpers ─────────────────────────────────────────────────
function sendToTab(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function showProgress(text, percent) {
  progressSection.classList.remove("hidden");
  progressText.textContent = text;
  progressFill.style.width = `${percent}%`;
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
}

function hideError() {
  errorMsg.classList.add("hidden");
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
