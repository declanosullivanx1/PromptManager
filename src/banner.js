// Module: src/banner.js
// UUIDv7: 01a22ecb-38c0-7013-be20-b007f31cd7f0
// SemVer: 4.0.2
// SHA256: 950a6c14c9a876af7ce564ea895d29309c6b2610aef743c9174f709e0fbe4b89

export class BannerController {
  init() {
    window.addEventListener("storage:quota-exceeded", () => this.showBanner("Storage quota exceeded.", "warning"));
    window.addEventListener("storage:schema-corruption", (e) => this.showBanner(e.detail?.message || "Storage error", "danger"));
  }

  showBanner(msg, type = "warning") {
    let box = document.getElementById("banner-container");
    if (!box) {
      box = document.createElement("div");
      box.id = "banner-container";
      document.body.prepend(box);
    }
    box.innerHTML = `<div class="global-banner banner-${type}"><span>${msg}</span><button class="btn" onclick="this.parentElement.remove()">Dismiss</button></div>`;
  }
}