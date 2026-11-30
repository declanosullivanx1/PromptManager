// Module: src/banner.js
// UUIDv7: 01a22e94-4a40-7020-99e0-2f6e08e39239
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 537ac49d465bfcb868955af37e5103d348a13a60c5d7b399d360f6e87a7de5fd

export class BannerController {
  constructor() {
    this.bannerContainer = null;
  }

  init() {
    if (typeof document === "undefined") return;

    this.bannerContainer = document.getElementById("global-alert-container");
    if (!this.bannerContainer) {
      this.bannerContainer = document.createElement("div");
      this.bannerContainer.id = "global-alert-container";
      this.bannerContainer.setAttribute("aria-live", "assertive");
      this.bannerContainer.setAttribute("role", "region");
      this.bannerContainer.setAttribute("aria-label", "Alerts");
      document.body.prepend(this.bannerContainer);
    }

    window.addEventListener("storage:quota-exceeded", (e) => {
      this.showBanner("quota-warning-banner", e.detail?.message || "Storage quota exceeded.", "warning");
    });

    window.addEventListener("storage:schema-corruption", (e) => {
      this.showBanner("schema-corruption-banner", e.detail?.message || "Storage corruption detected.", "danger");
    });
  }

  showBanner(id, message, severity) {
    if (!this.bannerContainer) return;
    const existing = document.getElementById(id);
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = id;
    banner.className = `global-banner banner-${severity}`;
    banner.setAttribute("role", "alert");
    banner.innerHTML = `
      <span>${severity === "warning" ? "⚠️" : "🚫"} ${message}</span>
      <button class="btn" style="min-height:36px; padding:4px 8px;" onclick="this.parentElement.remove()">Dismiss</button>
    `;
    this.bannerContainer.appendChild(banner);
  }
}