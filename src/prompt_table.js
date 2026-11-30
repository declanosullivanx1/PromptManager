// Module: src/prompt_table.js
// UUIDv7: 01a22ecb-38c0-7017-a049-4621d89fb5f8
// SemVer: 4.0.2
// SHA256: 6210a505865f620142a46e6c887e62d84266548c43d4da5b077bf77b9a642805

export class PromptTableComponent {
  constructor(container, storageController, logItemEngine, onSelectPrompt, onCreatePrompt) {
    this.container = container;
    this.storageController = storageController;
    this.logItemEngine = logItemEngine;
    this.onSelectPrompt = onSelectPrompt;
    this.onCreatePrompt = onCreatePrompt;
    this.searchQuery = "";
  }

  mount() { this.render(); }

  render() {
    const snap = this.storageController.getSnapshot();
    const q = this.searchQuery.toLowerCase().trim();
    const prompts = (snap.prompts || []).filter((p) => !q || p.title.toLowerCase().includes(q));

    this.container.innerHTML = `
      <div class="shell-layout">
        <header class="app-nav">
          <div style="display:flex; align-items:center; gap:8px;">
            <h1 class="nav-brand">PromptManager</h1>
            <span class="network-badge status-online">Online</span>
          </div>
          <div class="nav-actions">
            <button id="btn-theme-toggle" class="btn">🌓 Theme</button>
            <button id="btn-export-backup" class="btn">Export JSON</button>
            <label class="btn" style="cursor:pointer;">
              Import JSON
              <input type="file" id="input-import-file" accept=".json" style="display:none;" />
            </label>
            <button id="btn-create-prompt" class="btn btn-primary">+ New Prompt</button>
          </div>
        </header>

        <section class="filter-matrix">
          <input type="search" id="search-input" class="search-input" placeholder="Search prompts..." value="${this.searchQuery}" />
        </section>

        <main class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Version</th>
                <th>Issues</th>
                <th>Modified</th>
              </tr>
            </thead>
            <tbody>
              ${prompts.length === 0 ? '<tr><td colspan="5" style="text-align:center; padding:24px;">No prompts found.</td></tr>' : prompts.map((p) => {
                const issues = this.logItemEngine.getOpenIssueCount(p.id);
                const cat = (snap.categories || []).find((c) => c.id === p.category_id)?.name || "-";
                const v = (snap.versions || []).find((ver) => ver.id === p.active_version_id);
                return `
                  <tr class="prompt-row" data-id="${p.id}">
                    <td><strong>${p.title}</strong></td>
                    <td>${cat}</td>
                    <td><code>v${v ? v.version_num : 1}</code></td>
                    <td><span class="badge ${issues > 0 ? "badge-issue" : "badge-clean"}">${issues} open</span></td>
                    <td><time>${new Date(p.updated_at).toLocaleTimeString()}</time></td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </main>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    this.container.querySelector("#btn-create-prompt")?.addEventListener("click", () => this.onCreatePrompt());
    this.container.querySelectorAll(".prompt-row").forEach((r) => {
      r.addEventListener("click", () => this.onSelectPrompt(r.getAttribute("data-id")));
    });
    this.container.querySelector("#search-input")?.addEventListener("input", (e) => {
      this.searchQuery = e.target.value;
      this.render();
    });
  }
}