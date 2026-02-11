// ============================================================
// Full Page Screenshot - Content Script
// Injected into the page to handle scrolling and measurements.
// ============================================================

(() => {
  let originalScrollX = 0;
  let originalScrollY = 0;
  let hiddenElements = [];

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    switch (msg.action) {
      case "getPageInfo":
        originalScrollX = window.scrollX;
        originalScrollY = window.scrollY;
        sendResponse({
          scrollWidth: Math.max(
            document.body.scrollWidth,
            document.documentElement.scrollWidth
          ),
          scrollHeight: Math.max(
            document.body.scrollHeight,
            document.documentElement.scrollHeight
          ),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          devicePixelRatio: window.devicePixelRatio || 1,
        });
        break;

      case "scrollTo":
        window.scrollTo(msg.x, msg.y);
        // Return actual scroll position (may differ at page bottom/right)
        sendResponse({
          actualX: window.scrollX,
          actualY: window.scrollY,
        });
        break;

      case "hideFixed":
        hideFixedElements();
        sendResponse({ done: true });
        break;

      case "showFixed":
        restoreFixedElements();
        sendResponse({ done: true });
        break;

      case "restoreScroll":
        restoreFixedElements();
        window.scrollTo(originalScrollX, originalScrollY);
        sendResponse({ done: true });
        break;

      default:
        sendResponse({ error: "Unknown action" });
    }
    return true;
  });

  function hideFixedElements() {
    hiddenElements = [];
    const allElements = document.querySelectorAll("*");

    for (const el of allElements) {
      const style = window.getComputedStyle(el);
      if (style.position === "fixed" || style.position === "sticky") {
        hiddenElements.push({
          element: el,
          originalVisibility: el.style.visibility,
        });
        el.style.visibility = "hidden";
      }
    }
  }

  function restoreFixedElements() {
    for (const item of hiddenElements) {
      item.element.style.visibility = item.originalVisibility;
    }
    hiddenElements = [];
  }
})();
