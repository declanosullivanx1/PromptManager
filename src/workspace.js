// Module: src/workspace.js
// UUIDv7: 01a22e94-4a40-7024-8647-75579de46bdd
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 9e57d5af69d20dfc2d5dfe9f261366d00d3b12e9aa1cc9d24c34b5fe72617033

import { UnifiedDiffEngine } from "./diff.js";
import { VariableEngine } from "./variables.js";
import { TokenEngine, MODEL_CATALOG } from "./tokenizer.js";
import { DlpScanner } from "./dlp_scanner.js";
import { MerkleAuditTrail } from "./provenance.js";
import { TestSuiteEngine } from "./test_suite.js";
import { PromptLinter } from "./linter.js";
import { TranspilerEngine } from "./transpiler.js";
import { HyperparameterManager } from "./hyperparameters.js";
import { BranchingEngine } from "./branching.js";
import { EvalExporter } from "./eval_exporter.js";
import { VectorCatalogEngine } from "./vector_catalog.js";
import { VoiceDictationEngine } from "./voice.js";
import { CryptoVault } from "./crypto_vault.js";
import { SemanticCompressor } from "./compressor.js";
import { PythonSandbox } from "./python_sandbox.js";

export class WorkspaceComponent {
  constructor(container, storageController, taxonomyEngine, versioningEngine, integrityEngine, logItemEngine, onBack) {
    this.container = container;
    this.storageController = storageController;
    this.taxonomyEngine = taxonomyEngine;
    this.versioningEngine = versioningEngine;
    this.integrityEngine = integrityEngine;
    this.logItemEngine = logItemEngine;
    this.onBack = onBack;

    this.testSuite = new TestSuiteEngine(storageController);
    this.branching = new BranchingEngine(storageController);
    this.vectorCatalog = new VectorCatalogEngine(storageController);
    this.pythonSandbox = new PythonSandbox();

    this.draft = null;
    this.isDiffMode = false;
    this.enableIntraline = true;
    this.activeDrawerTab = "notes";
    this.selectedModelKey = "gpt-4o";
    this.diffBaselineId = null;
    this.diffTargetId = null;
    this.isDlpBypassed = false;
    this.sandboxVarValues = {};

    this.voiceEngine = new VoiceDictationEngine(
      ({ final, interim }) => {
        const textarea = this.container.querySelector("#ws-textarea");
        if (textarea && final) {
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          textarea.value = textarea.value.slice(0, start) + final + textarea.value.slice(end);
          textarea.dispatchEvent(new Event("input"));
        }
        const pill = this.container.querySelector("#pill-recording-status");
        if (pill) pill.textContent = interim ? `Listening: "${interim.slice(0, 24)}..."` : "Listening...";
      },
      ({ status }) => {
        const btn = this.container.querySelector("#btn-voice-dictation");
        const pill = this.container.querySelector("#pill-recording-status");
        if (btn) btn.classList.toggle("is-recording", status === "listening");
        if (pill) pill.style.display = status === "listening" ? "inline-block" : "none";
      }
    );
  }

  mount(promptId) {
    this.draft = this.versioningEngine.createDraft(promptId);
    this.isDiffMode = false;
    this.isDlpBypassed = false;
    this.sandboxVarValues = {};

    const history = this.versioningEngine.getPromptHistory(promptId);
    if (history.length > 1) {
      this.diffBaselineId = history[history.length - 2].id;
      this.diffTargetId = history[history.length - 1].id;
    } else if (history.length === 1) {
      this.diffBaselineId = history[0].id;
      this.diffTargetId = history[0].id;
    }

    this.render();
  }

  render() {
    if (!this.draft) return;
    const snap = this.storageController.getSnapshot();
    const prompt = snap.prompts.find((p) => p.id === this.draft.promptId);
    if (!prompt) return;

    const history = this.versioningEngine.getPromptHistory(prompt.id);
    const active = history.find((v) => v.id === this.draft.baseVersionId) || history[history.length - 1];
    const baselineVer = history.find((v) => v.id === this.diffBaselineId) || history[0];
    const targetVer = history.find((v) => v.id === this.diffTargetId) || active;

    const tokenMetrics = TokenEngine.evaluateMetrics(this.draft.body, this.selectedModelKey);
    const { tokens: extractedVars } = VariableEngine.extractVariables(this.draft.body);
    const fixtures = this.testSuite.getFixtures(prompt.id);
    const linterFindings = PromptLinter.analyze(this.draft.body);
    const dlpFindings = DlpScanner.scan(this.draft.body);
    const logs = snap.log_items.filter((li) => li.prompt_id === prompt.id);
    const snippets = snap.snippets || [];
    const exemplars = (snap.exemplars || []).filter((e) => e.prompt_id === prompt.id);

    this.container.innerHTML = `
      <div class="shell-layout ws-root">
        <header class="ws-header" role="banner">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <button id="ws-btn-back" class="btn" aria-label="Return to directory">&larr; Directory</button>
            <h2 style="margin:0; font-size:1.25rem;">${this.escape(prompt.title)}</h2>
            ${active.is_branch ? `<span class="badge badge-issue">Branch: ${this.escape(active.variant_label || "A/B")}</span>` : ""}
            <span class="merkle-badge" id="btn-inspect-provenance" role="button" tabindex="0" title="Click to verify cryptographic Merkle chain">
              🛡️ Merkle Verified
            </span>
          </div>

          <nav class="cascading-selects" aria-label="Prompt Taxonomy Hierarchy">
            <select id="ws-cat" aria-label="Category Selection">
              <option value="">(No Category)</option>
              ${snap.categories.map((c) => `<option value="${c.id}" ${prompt.category_id === c.id ? "selected" : ""}>${this.escape(c.name)}</option>`).join("")}
            </select>
            <select id="ws-pipe" ${!prompt.category_id ? "disabled" : ""} aria-label="Pipeline Selection">
              <option value="">(No Pipeline)</option>
              ${snap.pipelines.filter((p) => p.category_id === prompt.category_id).map((p) => `<option value="${p.id}" ${prompt.pipeline_id === p.id ? "selected" : ""}>${this.escape(p.name)}</option>`).join("")}
            </select>
            <select id="ws-work" ${!prompt.pipeline_id ? "disabled" : ""} aria-label="Workflow Selection">
              <option value="">(No Workflow)</option>
              ${snap.workflows.filter((w) => w.pipeline_id === prompt.pipeline_id).map((w) => `<option value="${w.id}" ${prompt.workflow_id === w.id ? "selected" : ""}>${this.escape(w.name)}</option>`).join("")}
            </select>
          </nav>
        </header>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:1px solid var(--border-color); padding-bottom:8px;">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <label for="ws-version-select" style="font-weight:600; font-size:0.85rem;">Revision:</label>
            <select id="ws-version-select" aria-label="Active revision selector">
              ${history.map((v) => `<option value="${v.id}" ${v.id === active.id ? "selected" : ""}>v${v.version_num}${v.is_branch ? ` (${this.escape(v.variant_label)})` : ""} - ${new Date(v.created_at).toLocaleTimeString()}</option>`).join("")}
            </select>

            ${active.is_branch ? `<button id="btn-promote-branch" class="btn btn-primary" style="min-height:32px; padding:2px 8px; font-size:0.75rem;">Promote to Main</button>` : `<button id="btn-fork-branch" class="btn" style="min-height:32px; padding:2px 8px; font-size:0.75rem;">Fork A/B Variant</button>`}
            <button id="ws-btn-del-ver" class="btn" style="color:#dc2626; min-height:32px; padding:2px 8px; font-size:0.75rem;">Delete Ver</button>
          </div>

          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
            <button id="btn-parameters-modal" class="btn" style="min-height:32px; padding:2px 8px; font-size:0.75rem;" title="Configure model parameters">
              ⚙️ T:${active.hyperparameters?.temperature ?? 0.7} P:${active.hyperparameters?.top_p ?? 0.95}
            </button>
            <button id="btn-voice-dictation" class="btn" style="min-height:32px; padding:2px 8px; font-size:0.75rem;" title="Dictate instructions (Alt+Shift+R)">
              🎙️ Dictate
            </button>
            <span id="pill-recording-status" class="recording-pill" style="display:none;">Listening...</span>
            <button id="btn-toggle-demo-mode" class="btn" style="min-height:32px; padding:2px 8px; font-size:0.75rem;" title="Toggle Screen-Share Blur (Alt+Shift+D)">
              👁️ Demo
            </button>
            <button id="btn-open-transpiler" class="btn" style="min-height:32px; padding:2px 8px; font-size:0.75rem;">Export API</button>
            <button id="btn-open-eval-export" class="btn" style="min-height:32px; padding:2px 8px; font-size:0.75rem;">Eval Exporter</button>
            <button id="ws-toggle-editor" class="btn ${!this.isDiffMode ? "btn-primary" : ""}" style="min-height:32px; padding:2px 8px; font-size:0.75rem;">Editor</button>
            <button id="ws-toggle-diff" class="btn ${this.isDiffMode ? "btn-primary" : ""}" style="min-height:32px; padding:2px 8px; font-size:0.75rem;">Diff</button>
            <button id="ws-btn-save" class="btn btn-primary" style="min-height:32px; padding:2px 10px; font-size:0.75rem;" ${!this.draft.isDirty ? "disabled" : ""}>
              Save as v${history.length + 1}
            </button>
          </div>
        </div>

        <div class="ws-body">
          <section class="ws-editor-pane" role="region" aria-label="Prompt Editor and Comparison Canvas">
            ${!this.isDiffMode ? `
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <label for="ws-textarea" style="font-weight:600; font-size:0.85rem;">Prompt Instructions:</label>
                <div style="display:flex; gap:8px; align-items:center;">
                  <button id="btn-semantic-compress" class="btn" style="min-height:28px; padding:1px 6px; font-size:0.75rem;">🗜️ Prune Fluff</button>
                  <label for="select-target-model" style="font-size:0.8rem;">Model:</label>
                  <select id="select-target-model" style="min-height:28px; padding:1px 6px; font-size:0.8rem;">
                    ${Object.entries(MODEL_CATALOG).map(([k, m]) => `<option value="${k}" ${this.selectedModelKey === k ? "selected" : ""}>${m.name}</option>`).join("")}
                  </select>
                </div>
              </div>

              ${dlpFindings.length > 0 ? `
                <div class="banner-warning" style="margin-bottom:8px; font-size:0.8rem; display:flex; justify-content:space-between; align-items:center;">
                  <span>⚠️ <strong>DLP Warning:</strong> ${dlpFindings.length} sensitive secret(s) or PII patterns detected.</span>
                  <button id="btn-dlp-auto-redact" class="btn" style="min-height:26px; padding:1px 6px; font-size:0.75rem;">Auto-Redact</button>
                </div>
              ` : ""}

              <textarea id="ws-textarea" class="prompt-textarea ${dlpFindings.length > 0 ? "has-dlp-warning" : ""}" rows="15" aria-label="Prompt instructions editor">${this.escape(this.draft.body)}</textarea>

              <div id="status-token-meter" class="token-meter-bar meter-${tokenMetrics.alertStatus}" role="region" aria-label="Token Context Meter">
                <div class="meter-info">
                  <span><strong>Tokens:</strong> ${tokenMetrics.tokensUsed.toLocaleString()} / ${tokenMetrics.contextLimit.toLocaleString()} (${(tokenMetrics.usageRatio * 100).toFixed(1)}%)</span>
                  <span><strong>Est. Input Cost:</strong> $${tokenMetrics.estimatedCostUSD.toFixed(5)}</span>
                </div>
                <div class="meter-progress-track">
                  <div class="meter-progress-fill" style="width: ${(tokenMetrics.usageRatio * 100).toFixed(1)}%;"></div>
                </div>
              </div>

              <label for="ws-notes" style="font-weight:600; font-size:0.85rem; margin-top:8px;">System / Commit Notes:</label>
              <input type="text" id="ws-notes" class="search-input" value="${this.escape(this.draft.systemNotes)}" placeholder="Explain what changed in this revision..." />
            ` : `
              <div class="arbitrary-diff-toolbar" role="toolbar" aria-label="Diff Version Selectors">
                <div class="diff-picker-group">
                  <label for="select-diff-baseline">Baseline:</label>
                  <select id="select-diff-baseline">
                    ${history.map((v) => `<option value="${v.id}" ${v.id === baselineVer.id ? "selected" : ""}>v${v.version_num}${v.is_branch ? " (Branch)" : ""}</option>`).join("")}
                  </select>
                </div>
                <button id="btn-diff-swap" class="btn" title="Swap baseline and target">&harr;</button>
                <div class="diff-picker-group">
                  <label for="select-diff-target">Target:</label>
                  <select id="select-diff-target">
                    ${history.map((v) => `<option value="${v.id}" ${v.id === targetVer.id ? "selected" : ""}>v${v.version_num}${v.is_branch ? " (Branch)" : ""}</option>`).join("")}
                  </select>
                </div>
                <button id="btn-toggle-diff-granularity" class="btn ${this.enableIntraline ? "active" : ""}">
                  ${this.enableIntraline ? "Intraline: ON" : "Intraline: OFF"}
                </button>
              </div>

              <div style="overflow-x:auto;">
                ${UnifiedDiffEngine.renderToHTML(
                  UnifiedDiffEngine.compute(baselineVer ? baselineVer.body : "", targetVer ? targetVer.body : "", this.enableIntraline)
                )}
              </div>
            `}
          </section>

          <aside class="ws-drawer-pane" role="complementary" aria-label="Context Review and Ergonomic Utilities">
            <div class="drawer-tab-bar" role="tablist">
              <button id="btn-tab-notes" class="drawer-tab-btn ${this.activeDrawerTab === "notes" ? "active" : ""}" role="tab" aria-selected="${this.activeDrawerTab === "notes"}">Notes (${logs.length})</button>
              <button id="btn-tab-vars" class="drawer-tab-btn ${this.activeDrawerTab === "vars" ? "active" : ""}" role="tab" aria-selected="${this.activeDrawerTab === "vars"}">Vars (${extractedVars.length})</button>
              <button id="btn-tab-tests" class="drawer-tab-btn ${this.activeDrawerTab === "tests" ? "active" : ""}" role="tab" aria-selected="${this.activeDrawerTab === "tests"}">Tests (${fixtures.length})</button>
              <button id="btn-tab-linter" class="drawer-tab-btn ${this.activeDrawerTab === "linter" ? "active" : ""}" role="tab" aria-selected="${this.activeDrawerTab === "linter"}">Linter (${linterFindings.length})</button>
              <button id="btn-tab-snippets" class="drawer-tab-btn ${this.activeDrawerTab === "snippets" ? "active" : ""}" role="tab" aria-selected="${this.activeDrawerTab === "snippets"}">Snippets (${snippets.length})</button>
              <button id="btn-tab-exemplars" class="drawer-tab-btn ${this.activeDrawerTab === "exemplars" ? "active" : ""}" role="tab" aria-selected="${this.activeDrawerTab === "exemplars"}">Exemplars (${exemplars.length})</button>
              <button id="btn-tab-python" class="drawer-tab-btn ${this.activeDrawerTab === "python" ? "active" : ""}" role="tab" aria-selected="${this.activeDrawerTab === "python"}">WASM</button>
            </div>

            <div class="drawer-active-panel">
              ${this.renderActiveDrawerPanel(logs, extractedVars, fixtures, linterFindings, snippets, exemplars)}
            </div>
          </aside>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  renderActiveDrawerPanel(logs, extractedVars, fixtures, linterFindings, snippets, exemplars) {
    switch (this.activeDrawerTab) {
      case "notes":
        return `
          <div style="display:flex; flex-direction:column; gap:8px;">
            <input type="text" id="input-new-log" class="search-input" placeholder="Log defect or review note..." />
            <div style="display:flex; gap:6px;">
              <button id="btn-add-note" class="btn" style="flex:1;">+ Note</button>
              <button id="btn-add-issue" class="btn" style="flex:1; color:#dc2626;">+ Issue</button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px; margin-top:10px; max-height:400px; overflow-y:auto;">
            ${logs.length === 0 ? '<small style="opacity:0.7;">No review logs attached.</small>' : logs.map((li) => `
              <div style="padding:8px; background:var(--bg-primary); border:1px solid var(--border-color); border-radius:6px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                  <span class="badge ${li.type === "issue" ? "badge-issue" : "badge-clean"}">${li.type.toUpperCase()}</span>
                  ${li.type === "issue" ? `<button class="btn btn-toggle-status" data-id="${li.id}" style="min-height:26px; padding:1px 6px; font-size:0.7rem;">${li.status === "open" ? "Resolve" : "Reopen"}</button>` : ""}
                </div>
                <div style="font-size:0.85rem;">${this.escape(li.content)}</div>
              </div>
            `).join("")}
          </div>
        `;

      case "vars":
        return `
          <div style="display:flex; flex-direction:column; gap:8px; max-height:260px; overflow-y:auto;">
            ${extractedVars.length === 0 ? '<small style="opacity:0.7;">No {{variables}} found in prompt.</small>' : extractedVars.map((v) => `
              <div>
                <label style="font-size:0.75rem; font-weight:700;">{{${this.escape(v)}}}</label>
                <input type="text" class="search-input input-sandbox-var" data-var="${this.escape(v)}" value="${this.escape(this.sandboxVarValues[v] || "")}" placeholder="Test input..." style="min-height:36px; padding:4px 8px;" />
              </div>
            `).join("")}
          </div>
          <div style="margin-top:10px; border-top:1px solid var(--border-color); padding-top:8px;">
            <button id="btn-copy-interpolated" class="btn" style="width:100%; min-height:30px; font-size:0.75rem; margin-bottom:6px;">Copy Interpolated Text</button>
            <div class="sandbox-preview-box">${VariableEngine.renderPreviewHTML(this.draft.body, this.sandboxVarValues)}</div>
          </div>
        `;

      case "tests":
        return `
          <button id="btn-add-fixture-modal" class="btn btn-primary" style="width:100%; min-height:32px; font-size:0.75rem; margin-bottom:8px;">+ New Test Fixture</button>
          <div class="test-fixtures-list" style="display:flex; flex-direction:column; gap:6px; max-height:400px; overflow-y:auto;">
            ${fixtures.length === 0 ? '<small style="opacity:0.7;">No test fixtures registered.</small>' : fixtures.map((f) => `
              <div class="fixture-card" style="padding:8px; background:var(--bg-primary); border:1px solid var(--border-color); border-radius:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <strong>${this.escape(f.name)}</strong>
                  <span class="badge badge-clean">${this.escape(f.assertion_type)}</span>
                </div>
                <div style="font-size:0.75rem; margin:4px 0;">Expect: <code>${this.escape(f.assertion_payload.slice(0, 32))}...</code></div>
                <div style="display:flex; gap:4px;">
                  <button class="btn btn-run-single-test" data-id="${f.id}" style="min-height:26px; padding:1px 6px; font-size:0.7rem;">Run Assertion</button>
                  <button class="btn btn-del-fixture" data-id="${f.id}" style="min-height:26px; padding:1px 6px; font-size:0.7rem; color:#dc2626;">Delete</button>
                </div>
              </div>
            `).join("")}
          </div>
        `;

      case "linter":
        return `
          <div style="display:flex; flex-direction:column; gap:6px; max-height:400px; overflow-y:auto;">
            ${linterFindings.length === 0 ? '<div class="badge badge-clean" style="padding:10px; width:100%; text-align:center;">✅ No ambiguity violations detected.</div>' : linterFindings.map((lf) => `
              <div class="linter-card severity-${lf.severity}" style="padding:8px; background:var(--bg-primary); border-left:3px solid #f59e0b; margin-bottom:6px;">
                <strong>Line ${lf.line}: ${this.escape(lf.rule)}</strong>
                <p style="margin:2px 0 4px 0; font-size:0.8rem;">${this.escape(lf.message)}</p>
                <code>Match: "${this.escape(lf.match)}"</code>
              </div>
            `).join("")}
          </div>
        `;

      case "snippets":
        return `
          <button id="btn-create-snippet" class="btn btn-primary" style="width:100%; min-height:32px; font-size:0.75rem; margin-bottom:8px;">+ New Shared Snippet</button>
          <div style="display:flex; flex-direction:column; gap:6px; max-height:400px; overflow-y:auto;">
            ${snippets.length === 0 ? '<small style="opacity:0.7;">No shared snippets configured.</small>' : snippets.map((s) => `
              <div class="snippet-card" style="padding:8px; background:var(--bg-primary); border:1px solid var(--border-color); border-radius:6px;">
                <div style="display:flex; justify-content:space-between;">
                  <span class="snippet-handle" style="font-family:monospace; color:#16a34a; font-weight:700;">@include(${this.escape(s.handle)})</span>
                  <button class="btn btn-insert-macro" data-handle="${this.escape(s.handle)}" style="min-height:24px; padding:1px 6px; font-size:0.7rem;">Insert</button>
                </div>
                <div style="font-size:0.8rem; margin-top:2px;">${this.escape(s.title)}</div>
              </div>
            `).join("")}
          </div>
        `;

      case "exemplars":
        return `
          <button id="btn-add-exemplar-modal" class="btn btn-primary" style="width:100%; min-height:32px; font-size:0.75rem; margin-bottom:8px;">+ Add Vector Exemplar</button>
          <div style="display:flex; flex-direction:column; gap:6px; max-height:400px; overflow-y:auto;">
            ${exemplars.length === 0 ? '<small style="opacity:0.7;">No exemplars in vector catalog.</small>' : exemplars.map((e) => `
              <div class="exemplar-card" style="padding:8px; background:var(--bg-primary); border:1px solid var(--border-color); border-radius:6px;">
                <div style="font-size:0.8rem;"><strong>Input:</strong> ${this.escape(e.input_text.slice(0, 40))}...</div>
                <div style="font-size:0.8rem; color:var(--text-muted);"><strong>Output:</strong> ${this.escape(e.output_text.slice(0, 40))}...</div>
              </div>
            `).join("")}
          </div>
        `;

      case "python":
        const codeBlocks = PythonSandbox.extractPythonCodeBlocks(this.draft.body);
        return `
          <div class="sandbox-console-pane">
            <button id="btn-run-python-wasm" class="btn btn-primary" style="width:100%; min-height:32px; font-size:0.75rem; margin-bottom:8px;" ${codeBlocks.length === 0 ? "disabled" : ""}>
              ▶ Execute Script (${codeBlocks.length} Blocks)
            </button>
            <pre id="box-pyodide-execution" class="code-execution-console" style="background:#050811; color:#38bdf8; padding:8px; border-radius:4px; font-size:0.8rem; max-height:300px; overflow:auto;">Click 'Execute Script' to run Python inside isolated WASM sandbox.</pre>
          </div>
        `;

      default:
        return "";
    }
  }

  bindEvents() {
    const root = this.container;
    const promptId = this.draft.promptId;

    root.querySelector("#ws-btn-back")?.addEventListener("click", () => {
      if (this.draft?.isDirty && !confirm("Discard unsaved changes?")) return;
      this.onBack();
    });

    const textarea = root.querySelector("#ws-textarea");
    const notesInput = root.querySelector("#ws-notes");

    textarea?.addEventListener("input", () => {
      this.draft = this.versioningEngine.updateDraft(this.draft, textarea.value, notesInput?.value || "");
      this.isDlpBypassed = false;
      const saveBtn = root.querySelector("#ws-btn-save");
      if (saveBtn) saveBtn.disabled = !this.draft.isDirty;

      const metrics = TokenEngine.evaluateMetrics(this.draft.body, this.selectedModelKey);
      const tokenBar = root.querySelector("#status-token-meter");
      if (tokenBar) {
        tokenBar.className = `token-meter-bar meter-${metrics.alertStatus}`;
        tokenBar.querySelector(".meter-info").innerHTML = `
          <span><strong>Tokens:</strong> ${metrics.tokensUsed.toLocaleString()} / ${metrics.contextLimit.toLocaleString()} (${(metrics.usageRatio * 100).toFixed(1)}%)</span>
          <span><strong>Est. Input Cost:</strong> $${metrics.estimatedCostUSD.toFixed(5)}</span>
        `;
        const fill = tokenBar.querySelector(".meter-progress-fill");
        if (fill) fill.style.width = `${(metrics.usageRatio * 100).toFixed(1)}%`;
      }
    });

    notesInput?.addEventListener("input", () => {
      this.draft = this.versioningEngine.updateDraft(this.draft, textarea?.value || "", notesInput.value);
      const saveBtn = root.querySelector("#ws-btn-save");
      if (saveBtn) saveBtn.disabled = !this.draft.isDirty;
    });

    root.querySelector("#ws-btn-save")?.addEventListener("click", async () => {
      if (!this.draft?.isDirty) return;

      const dlpFindings = DlpScanner.scan(this.draft.body);
      if (dlpFindings.length > 0 && !this.isDlpBypassed) {
        const proceed = confirm(
          `SECURITY WARNING: DLP detected ${dlpFindings.length} secrets/PII:
` +
          dlpFindings.map((f) => `- [${f.severity}] ${f.type}`).join("
") +
          "
Click OK to bypass security and save.
Click Cancel to redact."
        );
        if (!proceed) return;
        this.isDlpBypassed = true;
      }

      const history = this.versioningEngine.getPromptHistory(promptId);
      const priorHash = history.length > 0 ? history[history.length - 1].merkle_hash : "";
      const tempObj = { prompt_id: promptId, version_num: history.length + 1, body: this.draft.body, system_notes: this.draft.systemNotes, created_at: new Date().toISOString() };
      const { merkle_hash, parent_hash } = await MerkleAuditTrail.computeVersionHashes(tempObj, priorHash);

      this.storageController.commitTransaction((draft) => {
        const p = draft.prompts.find((pr) => pr.id === promptId);
        const nextNum = history.length + 1;
        const newVer = Object.freeze({
          id: `${promptId}-v${nextNum}`,
          prompt_id: promptId,
          version_num: nextNum,
          body: this.draft.body,
          system_notes: this.draft.systemNotes,
          created_at: tempObj.created_at,
          is_branch: false,
          merkle_hash,
          parent_hash,
          hyperparameters: HyperparameterManager.getDefaultParams(),
        });

        draft.versions.push(newVer);
        p.active_version_id = newVer.id;
        p.updated_at = newVer.created_at;
      });

      this.mount(promptId);
    });

    const tabs = ["notes", "vars", "tests", "linter", "snippets", "exemplars", "python"];
    tabs.forEach((tabKey) => {
      root.querySelector(`#btn-tab-${tabKey}`)?.addEventListener("click", () => {
        this.activeDrawerTab = tabKey;
        this.render();
      });
    });

    root.querySelector("#select-target-model")?.addEventListener("change", (e) => {
      this.selectedModelKey = e.target.value;
      this.render();
    });

    root.querySelector("#btn-dlp-auto-redact")?.addEventListener("click", () => {
      const { redactedText } = DlpScanner.autoRedact(this.draft.body);
      if (textarea) textarea.value = redactedText;
      this.draft = this.versioningEngine.updateDraft(this.draft, redactedText, notesInput?.value || "");
      this.render();
    });

    root.querySelector("#btn-voice-dictation")?.addEventListener("click", () => {
      this.voiceEngine.toggle();
    });

    root.querySelector("#btn-toggle-demo-mode")?.addEventListener("click", () => {
      CryptoVault.toggleDemoMode();
    });

    root.querySelector("#btn-semantic-compress")?.addEventListener("click", () => {
      const { compressedText, reductionPercent, savingsPer100kUSD } = SemanticCompressor.compress(this.draft.body);
      if (confirm(`Semantic Pruning:
- Reduction: ${reductionPercent}%
- Savings: $${savingsPer100kUSD}/100k calls

Apply pruned text to draft buffer?`)) {
        if (textarea) textarea.value = compressedText;
        this.draft = this.versioningEngine.updateDraft(this.draft, compressedText, notesInput?.value || "");
        this.render();
      }
    });

    root.querySelector("#btn-fork-branch")?.addEventListener("click", () => {
      const label = prompt("Enter variant label (e.g. Variant B - Brevity):", "Variant B");
      if (!label) return;
      const hypothesis = prompt("State experiment hypothesis:", "Test removing padding increases compliance.");
      if (!hypothesis) return;

      this.branching.forkVariant({
        promptId,
        baseVersionId: this.draft.baseVersionId,
        variantLabel: label,
        hypothesis,
        customBody: this.draft.body,
      });
      this.mount(promptId);
    });

    root.querySelector("#btn-promote-branch")?.addEventListener("click", () => {
      if (confirm("Promote this experimental variant to canonical monotonic version (vN+1)?")) {
        this.branching.promoteVariant(promptId, this.draft.baseVersionId);
        this.mount(promptId);
      }
    });

    root.querySelector("#btn-open-transpiler")?.addEventListener("click", () => {
      const active = this.versioningEngine.getPromptHistory(promptId).find((v) => v.id === this.draft.baseVersionId);
      const oaiPayload = TranspilerEngine.compileToOpenAI(this.draft.body, this.draft.systemNotes, active?.hyperparameters);
      const pyCode = TranspilerEngine.generatePythonSnippet("openai", oaiPayload);
      alert(`Synthesized Python API Payload:

${pyCode.slice(0, 400)}...

(Full code printed to console)`);
      console.log("Full Transpiled Snippet:
", pyCode);
    });

    root.querySelector("#btn-open-eval-export")?.addEventListener("click", () => {
      const active = this.versioningEngine.getPromptHistory(promptId).find((v) => v.id === this.draft.baseVersionId);
      const promptObj = this.storageController.getSnapshot().prompts.find((p) => p.id === promptId);
      const yaml = EvalExporter.exportPromptfooYaml(promptObj, active, this.testSuite.getFixtures(promptId));
      alert(`Promptfoo YAML Configuration:

${yaml.slice(0, 350)}...

(Copied to clipboard)`);
      navigator.clipboard.writeText(yaml);
    });

    root.querySelector("#btn-inspect-provenance")?.addEventListener("click", async () => {
      const history = this.versioningEngine.getPromptHistory(promptId);
      const report = await MerkleAuditTrail.verifyPromptChain(history);
      alert(`🛡️ Cryptographic Merkle Audit Report:

Status: ${report.isValid ? "VERIFIED VALID" : "INTEGRITY VIOLATION"}
Merkle Root: ${report.merkleRoot || "N/A"}
Diagnostics: ${report.reason}`);
    });

    root.querySelector("#select-diff-baseline")?.addEventListener("change", (e) => {
      this.diffBaselineId = e.target.value;
      this.render();
    });
    root.querySelector("#select-diff-target")?.addEventListener("change", (e) => {
      this.diffTargetId = e.target.value;
      this.render();
    });
    root.querySelector("#btn-diff-swap")?.addEventListener("click", () => {
      const tmp = this.diffBaselineId;
      this.diffBaselineId = this.diffTargetId;
      this.diffTargetId = tmp;
      this.render();
    });
    root.querySelector("#btn-toggle-diff-granularity")?.addEventListener("click", () => {
      this.enableIntraline = !this.enableIntraline;
      this.render();
    });

    root.querySelector("#ws-toggle-editor")?.addEventListener("click", () => { this.isDiffMode = false; this.render(); });
    root.querySelector("#ws-toggle-diff")?.addEventListener("click", () => { this.isDiffMode = true; this.render(); });
  }

  escape(s) {
    return s.replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c] || c));
  }
}