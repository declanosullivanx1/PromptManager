// Module: src/palette.js
// UUIDv7: 01a22e94-4a40-7026-9fb8-4fa6d53eec50
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 6ce473b43dcfd0c384a45c63196c9b99966a19a5afde34b85ccdb046bd949564

export class CommandPalette {
  constructor() {
    this.commands = [];
    this.isOpen = false;
    this.activeIndex = 0;
    this.filteredCommands = [];
    this.container = null;
    this.input = null;
    this.resultsList = null;
    this.triggeringElement = null;
  }

  register(command) {
    this.commands.push(command);
  }

  mount() {
    if (typeof document === "undefined" || document.getElementById("modal-command-palette")) return;

    this.container = document.createElement("div");
    this.container.id = "modal-command-palette";
    this.container.className = "palette-overlay";
    this.container.style.display = "none";
    this.container.setAttribute("role", "dialog");
    this.container.setAttribute("aria-modal", "true");
    this.container.setAttribute("aria-label", "Global Command Palette");

    this.container.innerHTML = `
      <div class="palette-card">
        <div class="palette-input-wrap">
          <span class="palette-icon" aria-hidden="true">🔍</span>
          <input type="text" id="palette-search-input" class="palette-search-input" placeholder="Type a command or search prompts..." autocomplete="off" aria-autocomplete="list" aria-controls="palette-results-list" />
          <span class="palette-badge">ESC</span>
        </div>
        <ul id="palette-results-list" class="palette-results-list" role="listbox" aria-label="Available commands"></ul>
      </div>
    `;

    document.body.appendChild(this.container);
    this.input = this.container.querySelector("#palette-search-input");
    this.resultsList = this.container.querySelector("#palette-results-list");

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener("keydown", (e) => {
      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const isCmdK = (isMac ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === "k";

      if (isCmdK) {
        e.preventDefault();
        this.toggle();
      } else if (e.key === "Escape" && this.isOpen) {
        e.preventDefault();
        this.close();
      } else if (e.key === "/" && !this.isOpen && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        document.getElementById("search-input")?.focus();
      }
    });

    this.container.addEventListener("click", (e) => {
      if (e.target === this.container) this.close();
    });

    this.input.addEventListener("input", () => this.filter(this.input.value));

    this.container.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        this.setActiveIndex(this.activeIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        this.setActiveIndex(this.activeIndex - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        this.executeActive();
      }
    });
  }

  open() {
    this.triggeringElement = document.activeElement;
    this.isOpen = true;
    this.container.style.display = "flex";
    this.input.value = "";
    this.filter("");
    setTimeout(() => this.input.focus(), 10);
  }

  close() {
    this.isOpen = false;
    this.container.style.display = "none";
    if (this.triggeringElement) this.triggeringElement.focus();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  filter(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
      this.filteredCommands = [...this.commands];
    } else {
      this.filteredCommands = this.commands
        .map((cmd) => ({ cmd, score: this.fuzzyScore(cmd.title.toLowerCase(), q) }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((item) => item.cmd);
    }
    this.activeIndex = 0;
    this.renderResults();
  }

  fuzzyScore(target, query) {
    let tIdx = 0;
    let qIdx = 0;
    let score = 0;
    let consecutive = 0;
    while (tIdx < target.length && qIdx < query.length) {
      if (target[tIdx] === query[qIdx]) {
        score += 2 + (consecutive * 2);
        consecutive++;
        qIdx++;
      } else {
        consecutive = 0;
      }
      tIdx++;
    }
    return qIdx === query.length ? score : 0;
  }

  renderResults() {
    if (this.filteredCommands.length === 0) {
      this.resultsList.innerHTML = `<li class="palette-empty" role="option">No matching commands found.</li>`;
      return;
    }

    this.resultsList.innerHTML = this.filteredCommands
      .map((cmd, idx) => `
        <li class="palette-item ${idx === this.activeIndex ? "selected" : ""}" data-idx="${idx}" role="option" aria-selected="${idx === this.activeIndex}">
          <div class="item-meta">
            <span class="item-category">${cmd.category}</span>
            <span class="item-title">${cmd.title}</span>
          </div>
          ${cmd.hotkey ? `<span class="item-hotkey">${cmd.hotkey}</span>` : ""}
        </li>
      `)
      .join("");

    this.resultsList.querySelectorAll(".palette-item").forEach((el) => {
      el.addEventListener("click", () => {
        this.activeIndex = parseInt(el.getAttribute("data-idx"), 10);
        this.executeActive();
      });
    });
  }

  setActiveIndex(idx) {
    if (this.filteredCommands.length === 0) return;
    const count = this.filteredCommands.length;
    this.activeIndex = (idx + count) % count;
    this.renderResults();
    const selected = this.resultsList.querySelector(".palette-item.selected");
    if (selected) selected.scrollIntoView({ block: "nearest" });
  }

  executeActive() {
    const cmd = this.filteredCommands[this.activeIndex];
    if (cmd && typeof cmd.action === "function") {
      this.close();
      cmd.action();
    }
  }
}