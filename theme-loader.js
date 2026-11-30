// Module: theme-loader.js
// UUIDv7: 01a22ecb-38c0-7005-91cb-a9440a4c1c3d
// SemVer: 4.0.2
// SHA256: 3dfaf508d46e29d4f842cb10f5208cfab0e0eec21b47b25305ba736a46c6eb6e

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