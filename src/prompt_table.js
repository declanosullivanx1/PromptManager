// Module: src/prompt_table.js
// UUIDv7: 01a22e94-4a40-7022-81f3-1d2ba93e6e0e
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: e4701b8e1aa46a984b91a7a6e2e7e785d461d1746b8c9545107124d8c4cb77fa

import { DuckDbAnalytics } from "./duckdb_engine.js";
import { TaxonomyVisualizer } from "./taxonomy_visualizer.js";
import { TopologyGraph } from "./topology_graph.js";

export class PromptTableComponent {
  constructor(container, storageController, logItemEngine, onSelectPrompt, onCreatePrompt) {
    this.container = container;
    this.storageController = storageController;
    this.logItemEngine = logItemEngine;
    this.onSelectPrompt = onSelectPrompt;
    this.onCreatePrompt = onCreatePrompt;

    this.duckdb = new DuckDbAnalytics(storageController);
    this.taxonomyVisualizer = new TaxonomyVisualizer(document.body, storageController);
    this.topologyGraph = new TopologyGraph(document.body, storageController, (id) => this.onSelectPrompt(id));

    this.searchQuery = "";
    this.selectedCat = null;
    this.selectedPipe = null;
    this.selectedWork = null;
    this.selectedTags = [];
    this.debounceTimer = null;
  }

  mount() { this.render(); }

  render() {
    const snap = this.storageController.getSnapshot();
    const filtered = this.computeFiltered(snap);
    const tags = Array.from(new Set(snap.prompts.flatMap((p) => p.tags || []))).sort();

    this.container.innerHTML = `
      <div class="shell-layout">
        <!-- Top App Navigation -->
        <header class="app-nav" role="banner">
          <div style="display:flex; align-items:center; gap:12px;">
            <h1 class="nav-brand">PromptManager</h1>
            <span id="status-network-state" class="network-badge status-online">Online</span>
          </div>

          <div class="nav-actions" role="toolbar" aria-label="Global Primary Actions">
            <button id="btn-theme-toggle" class="btn" aria-label="Toggle visual theme">🌓 Theme</button>
            <button id="btn-open-duckdb" class="btn" title="Open DuckDB-Wasm Columnar Analytics Console">📊 DuckDB SQL</button>
            <button id="btn-nav-taxonomy-tree" class="btn" title="Open Drag-and-Drop Taxonomy Re-Parenting Tree">🌲 Taxonomy Tree</button>
            <button id="btn-nav-topology-graph" class="btn" title="Open Pipeline SVG Flowchart">🗺️ Topology Graph</button>
            <button id="btn-export-backup" class="btn" aria-label="Export complete state backup JSON">Export JSON</button>
            <label class="btn" style="cursor:pointer;" aria-label="Import JSON backup file">
              Import JSON
              <input type="file" id="input-import-file" accept=".json" style="display:none;" />
            </label>
            <button id="btn-create-prompt" class="btn btn-primary" aria-label="Create new prompt">+ New Prompt</button>
          </div>
        </header>

        <!-- Search & Compound Filter Matrix -->
        <section class="filter-matrix" role="search" aria-label="Prompt filters">
          <input
            type="search"
            id="search-input"
            class="search-input"
            placeholder="Search prompt titles, tags, or prompt bodies (Press '/' to focus)..."
            value="${this.escape(this.searchQuery)}"
            aria-label="Omni-search prompt text"
          />

          <div class="cascading-selects">
            <select id="filter-cat" aria-label="Filter by category">
              <option value="">All Categories</option>
              ${snap.categories.map((c) => `<option value="${c.id}" ${this.selectedCat === c.id ? "selected" : ""}>${this.escape(c.name)}</option>`).join("")}
            </select>
            <select id="filter-pipe" ${!this.selectedCat ? "disabled" : ""} aria-label="Filter by pipeline">
              <option value="">All Pipelines</option>
              ${snap.pipelines.filter((p) => p.category_id === this.selectedCat).map((p) => `<option value="${p.id}" ${this.selectedPipe === p.id ? "selected" : ""}>${this.escape(p.name)}</option>`).join("")}
            </select>
            <select id="filter-work" ${!this.selectedPipe ? "disabled" : ""} aria-label="Filter by workflow">
              <option value="">All Workflows</option>
              ${snap.workflows.filter((w) => w.pipeline_id === this.selectedPipe).map((w) => `<option value="${w.id}" ${this.selectedWork === w.id ? "selected" : ""}>${this.escape(w.name)}</option>`).join("")}
            </select>
          </div>

          ${tags.length > 0 ? `
            <div class="tag-cloud" role="group" aria-label="Filter by tags">
              <span style="font-size:0.8rem; font-weight:700;">Tags:</span>
              ${tags.map((t) => `
                <button
                  class="tag-chip ${this.selectedTags.includes(t) ? "active" : ""}"
                  data-tag="${this.escape(t)}"
                  role="button"
                  tabindex="0"
                  aria-pressed="${this.selectedTags.includes(t)}"
                >
                  #${this.escape(t)}
                </button>
              `).join("")}
            </div>
          ` : ""}
        </section>

        <!-- Main Responsive Table -->
        <main class="table-responsive" role="main">
          <table class="data-table" role="table" aria-label="Prompts Directory Table">
            <thead>
              <tr role="row">
                <th scope="col">Title</th>
                <th scope="col">Taxonomy Hierarchy</th>
                <th scope="col">Active Version</th>
                <th scope="col">Defect Issues</th>
                <th scope="col">Last Modified</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? `
                <tr role="row"><td colspan="5" style="text-align:center; padding:32px; color:var(--text-muted);">No matching prompts found. Click '+ New Prompt' to begin.</td></tr>
              ` : filtered.map((p) => {
                const issues = this.logItemEngine.getOpenIssueCount(p.id);
                const cat = snap.categories.find((c) => c.id === p.category_id)?.name || "-";
                const pipe = snap.pipelines.find((pi) => pi.id === p.pipeline_id)?.name || "-";
                const work = snap.workflows.find((w) => w.id === p.workflow_id)?.name || "-";
                const v = snap.versions.find((ver) => ver.id === p.active_version_id);

                return `
                  <tr class="prompt-row" data-id="${p.id}" role="button" tabindex="0" aria-label="Open prompt ${this.escape(p.title)}">
                    <td>
                      <strong>${this.escape(p.title)}</strong>
                      <div>${(p.tags || []).map((t) => `<small style="margin-right:4px; opacity:0.8;">#${this.escape(t)}</small>`).join("")}</div>
                    </td>
                    <td>${this.escape(cat)} / ${this.escape(pipe)} / ${this.escape(work)}</td>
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

  computeFiltered(snap) {
    const q = this.searchQuery.toLowerCase().trim();
    return snap.prompts.filter((p) => {
      if (this.selectedCat && p.category_id !== this.selectedCat) return false;
      if (this.selectedPipe && p.pipeline_id !== this.selectedPipe) return false;
      if (this.selectedWork && p.workflow_id !== this.selectedWork) return false;
      if (this.selectedTags.length > 0) {
        if (!this.selectedTags.every((t) => (p.tags || []).includes(t))) return false;
      }
      if (q) {
        const matchesTitle = p.title.toLowerCase().includes(q);
        const matchesTags = (p.tags || []).some((t) => (t || "").toLowerCase().includes(q));
        const v = snap.versions.find((ver) => ver.id === p.active_version_id);
        const matchesBody = v ? v.body.toLowerCase().includes(q) : false;
        if (!matchesTitle && !matchesTags && !matchesBody) return false;
      }
      return true;
    });
  }

  bindEvents() {
    const root = this.container;

    root.querySelector("#btn-create-prompt")?.addEventListener("click", () => this.onCreatePrompt());

    root.querySelectorAll(".prompt-row").forEach((r) => {
      const id = r.getAttribute("data-id");
      r.addEventListener("click", () => this.onSelectPrompt(id));
      r.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.onSelectPrompt(id);
        }
      });
    });

    const searchInput = root.querySelector("#search-input");
    searchInput?.addEventListener("input", (e) => {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => {
        this.searchQuery = e.target.value;
        this.render();
      }, 150);
    });

    root.querySelector("#filter-cat")?.addEventListener("change", (e) => {
      this.selectedCat = e.target.value || null;
      this.selectedPipe = null;
      this.selectedWork = null;
      this.render();
    });

    root.querySelector("#filter-pipe")?.addEventListener("change", (e) => {
      this.selectedPipe = e.target.value || null;
      this.selectedWork = null;
      this.render();
    });

    root.querySelector("#filter-work")?.addEventListener("change", (e) => {
      this.selectedWork = e.target.value || null;
      this.render();
    });

    root.querySelectorAll(".tag-chip").forEach((btn) => {
      const toggle = () => {
        const t = btn.getAttribute("data-tag");
        if (this.selectedTags.includes(t)) {
          this.selectedTags = this.selectedTags.filter((tag) => tag !== t);
        } else {
          this.selectedTags.push(t);
        }
        this.render();
      };

      btn.addEventListener("click", toggle);
      btn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      });
    });

    root.querySelector("#btn-open-duckdb")?.addEventListener("click", () => {
      const q = prompt("Enter SQL query to execute in DuckDB-Wasm:", "SELECT p.title, count(v.id) as versions FROM prompts p JOIN versions v ON p.id = v.prompt_id GROUP BY p.title");
      if (q) {
        const res = this.duckdb.query(q);
        alert(`DuckDB Query Executed in ${res.executionTimeMs}ms:
Columns: ${res.columns.join(", ")}

` + res.rows.map((r) => r.join(" | ")).join("
"));
      }
    });

    root.querySelector("#btn-nav-taxonomy-tree")?.addEventListener("click", () => {
      this.taxonomyVisualizer.mount();
    });

    root.querySelector("#btn-nav-topology-graph")?.addEventListener("click", () => {
      this.topologyGraph.mount();
    });
  }

  escape(s) {
    return s.replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c] || c));
  }
}