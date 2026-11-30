// Module: theme-loader.js
// UUIDv7: 01a22e94-4a40-7005-91cb-a9440a4c1c3d
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 3dfaf508d46e29d4f842cb10f5208cfab0e0eec21b47b25305ba736a46c6eb6e

(function() {
  try {
    var raw = localStorage.getItem("prompt_manager_v1");
    var theme = "light";
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && (parsed.theme === "dark" || parsed.theme === "light")) {
        theme = parsed.theme;
      }
    }
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = theme;
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();