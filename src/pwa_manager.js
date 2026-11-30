// Module: src/pwa_manager.js
// UUIDv7: 01a22ecb-38c0-7015-8ba6-0f8d10cc5f4d
// SemVer: 4.0.2
// SHA256: 50f8e8604379322eba7d1b78a0b66f6ef144cb55cf5c3bb4f0904b3c5eb69fe4

export class PwaManager {
  async register() {
    if ("serviceWorker" in navigator) {
      try {
        await navigator.serviceWorker.register("./sw.js");
        return true;
      } catch (e) {
        console.warn("PWA ServiceWorker registration failed:", e);
        return false;
      }
    }
    return false;
  }
}