// Module: src/palette.js
// UUIDv7: 01a22ecb-38c0-7016-aa0b-13cb9b565614
// SemVer: 4.0.2
// SHA256: e5a95719ed07de5208e874b18e81d4ace3d001ca0cfcef4e0f64286f69826393

export class CommandPalette {
  constructor() {
    this.commands = [];
    this.isOpen = false;
  }

  register(c) { this.commands.push(c); }

  mount() {
    window.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        this.toggle();
      } else if (e.key === "Escape" && this.isOpen) {
        this.close();
      }
    });
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.isOpen = true;
    let modal = document.getElementById("palette-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "palette-modal";
      modal.className = "palette-overlay";
      document.body.appendChild(modal);
    }
    modal.style.display = "flex";
    modal.innerHTML = `
      <div class="palette-card">
        <div class="palette-input-wrap">
          <input type="text" id="pal-input" class="palette-search-input" placeholder="Type a command (or ESC to close)..." autofocus />
        </div>
        <ul class="palette-results-list">
          ${this.commands.map((c) => `<li class="palette-item" onclick="this.dispatchEvent(new CustomEvent('cmd', {bubbles:true, detail:'${c.id}'}))"><span>${c.title}</span><kbd>${c.hotkey || ""}</kbd></li>`).join("")}
        </ul>
      </div>
    `;
    modal.querySelector("#pal-input")?.focus();
    modal.onclick = (e) => { if (e.target === modal) this.close(); };
    modal.addEventListener("cmd", (e) => {
      const cmd = this.commands.find((c) => c.id === e.detail);
      if (cmd && cmd.action) {
        this.close();
        cmd.action();
      }
    });
  }

  close() {
    this.isOpen = false;
    const modal = document.getElementById("palette-modal");
    if (modal) modal.style.display = "none";
  }
}