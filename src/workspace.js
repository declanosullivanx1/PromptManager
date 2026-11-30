// Module: src/workspace.js
// UUIDv7: 01a22ecb-38c0-7018-925b-566e2d71217f
// SemVer: 4.0.2
// SHA256: 4f585918edb09b9c4c06bb9180fe5ad0b08d94650e2ea4dcac6aefcfc56ccf73

import { UnifiedDiffEngine } from "./diff.js";

export class WorkspaceComponent {
  constructor(container, storageController, taxonomyEngine, versioningEngine, integrityEngine, logItemEngine, onBack) {
    this.container = container;
    this.storageController = storageController;
    this.taxonomyEngine = taxonomyEngine;
    this.versioningEngine = versioningEngine;
    this.integrityEngine = integrityEngine;
    this.logItemEngine = logItemEngine;
    this.onBack = onBack;
    this.draft = null;
    this.isDiffMode = false;
  }

  mount(promptId) {
    this.draft = this.versioningEngine.createDraft(promptId);
    this.isDiffMode = false;
    this.render();
  }

  render() {
    if (!this.draft) return;
    const snap = this.storageController.getSnapshot();
    const prompt = snap.prompts.find((p) => p.id === this.draft.promptId);
    if (!prompt) return;

    const history = this.versioningEngine.getPromptHistory(prompt.id);
    const active = history.find((v) => v.id === this.draft.baseVersionId) || history[history.length - 1];
    const prev = history.length > 1 ? history[history.length - 2] : null;

    this.container.innerHTML = `
      <div class="shell-layout ws-root">
        <header class="ws-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <button id="ws-btn-back" class="btn">&larr; Directory</button>
            <h2 style="margin:0; font-size:1.25rem;">${prompt.title}</h2>
          </div>
          <div>
            <button id="ws-toggle-editor" class="btn ${!this.isDiffMode ? "btn-primary" : ""}">Editor</button>
            <button id="ws-toggle-diff" class="btn ${this.isDiffMode ? "btn-primary" : ""}">Diff</button>
            <button id="ws-btn-save" class="btn btn-primary" ${!this.draft.isDirty ? "disabled" : ""}>Save as v${history.length + 1}</button>
          </div>
        </header>

        <div class="ws-body">
          <section class="ws-editor-pane">
            ${!this.isDiffMode ? `
              <textarea id="ws-textarea" class="prompt-textarea" rows="14">${this.draft.body}</textarea>
            ` : `
              <div style="overflow-x:auto;">${UnifiedDiffEngine.renderToHTML(UnifiedDiffEngine.compute(prev ? prev.body : "", active.body))}</div>
            `}
          </section>
          <aside class="ws-drawer-pane">
            <h3>System Notes</h3>
            <textarea id="ws-notes" class="search-input" placeholder="System notes...">${this.draft.systemNotes}</textarea>
          </aside>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    this.container.querySelector("#ws-btn-back")?.addEventListener("click", () => this.onBack());
    const textarea = this.container.querySelector("#ws-textarea");
    const notes = this.container.querySelector("#ws-notes");

    textarea?.addEventListener("input", () => {
      this.draft = this.versioningEngine.updateDraft(this.draft, textarea.value, notes ? notes.value : "");
      const btn = this.container.querySelector("#ws-btn-save");
      if (btn) btn.disabled = !this.draft.isDirty;
    });

    notes?.addEventListener("input", () => {
      this.draft = this.versioningEngine.updateDraft(this.draft, textarea?.value || "", notes.value);
      const btn = this.container.querySelector("#ws-btn-save");
      if (btn) btn.disabled = !this.draft.isDirty;
    });

    this.container.querySelector("#ws-btn-save")?.addEventListener("click", () => {
      if (!this.draft?.isDirty) return;
      this.versioningEngine.commitNewVersion(this.draft);
      this.mount(this.draft.promptId);
    });

    this.container.querySelector("#ws-toggle-editor")?.addEventListener("click", () => { this.isDiffMode = false; this.render(); });
    this.container.querySelector("#ws-toggle-diff")?.addEventListener("click", () => { this.isDiffMode = true; this.render(); });
  }
}