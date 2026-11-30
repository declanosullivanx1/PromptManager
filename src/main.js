// Module: src/main.js
// UUIDv7: 01a22ecb-38c0-7019-9c3f-89dcd7d3306c
// SemVer: 4.0.2
// SHA256: 28b7d912f81bc76b458590ffc71ba6186b6e44bae9d42c9c0d9e8f69eb0ff6f7

import { StorageController } from "./storage.js";
import { TaxonomyEngine } from "./taxonomy.js";
import { VersioningEngine } from "./versioning.js";
import { IntegrityGuardEngine } from "./integrity.js";
import { LogItemEngine } from "./log_items.js";
import { SerializationEngine } from "./serialization.js";
import { DynamicAuditEngine } from "./telemetry.js";
import { BannerController } from "./banner.js";
import { PromptTableComponent } from "./prompt_table.js";
import { WorkspaceComponent } from "./workspace.js";
import { PwaManager } from "./pwa_manager.js";
import { CommandPalette } from "./palette.js";
import { UUIDv7Generator } from "./uuid.js";

export class Application {
  constructor() {
    this.storageController = new StorageController();
    this.taxonomyEngine = new TaxonomyEngine(this.storageController);
    this.versioningEngine = new VersioningEngine(this.storageController);
    this.integrityEngine = new IntegrityGuardEngine(this.storageController);
    this.logItemEngine = new LogItemEngine(this.storageController);
    this.serializationEngine = new SerializationEngine(this.storageController);
    this.auditEngine = new DynamicAuditEngine(this.storageController);
    this.bannerController = new BannerController();
    this.pwaManager = new PwaManager();
    this.palette = new CommandPalette();
    this.root = document.getElementById("app") || document.body;
  }

  bootstrap() {
    this.bannerController.init();
    this.storageController.initialize();
    this.pwaManager.register();
    this.palette.mount();
    this.registerCommands();
    this.seedIfEmpty();

    window.addEventListener("hashchange", () => this.handleRoute());
    window.addEventListener("storage:committed", () => this.auditEngine.renderHUDToDOM());

    this.handleRoute();
    this.auditEngine.renderHUDToDOM();
    this.bindEvents();
  }

  registerCommands() {
    this.palette.register({ id: "nav-dir", title: "Go to Directory", action: () => { window.location.hash = "#/"; } });
    this.palette.register({ id: "action-new", title: "Create Prompt", action: () => this.createNewPrompt() });
    this.palette.register({ id: "action-theme", title: "Toggle Theme", action: () => document.getElementById("btn-theme-toggle")?.click() });
  }

  handleRoute() {
    const hash = window.location.hash;
    const match = hash.match(/^#\/prompt\/([0-9a-fA-F-]+)$/);

    if (match) {
      try {
        this.mountWorkspace(match[1]);
      } catch (e) {
        window.location.hash = "#/";
        this.mountTable();
      }
    } else {
      this.mountTable();
    }
    this.auditEngine.renderHUDToDOM();
  }

  mountTable() {
    this.root.innerHTML = `<div id="table-mount"></div>`;
    new PromptTableComponent(
      document.getElementById("table-mount"),
      this.storageController,
      this.logItemEngine,
      (id) => { window.location.hash = `#/prompt/${id}`; },
      () => this.createNewPrompt()
    ).mount();
  }

  mountWorkspace(promptId) {
    this.root.innerHTML = `<div id="ws-mount"></div>`;
    new WorkspaceComponent(
      document.getElementById("ws-mount"),
      this.storageController,
      this.taxonomyEngine,
      this.versioningEngine,
      this.integrityEngine,
      this.logItemEngine,
      () => { window.location.hash = "#/"; }
    ).mount(promptId);
  }

  createNewPrompt() {
    const pId = UUIDv7Generator.generate();
    const vId = UUIDv7Generator.generate();

    this.storageController.commitTransaction((draft) => {
      draft.prompts.push({
        id: pId,
        title: "Untitled Prompt",
        category_id: null,
        pipeline_id: null,
        workflow_id: null,
        active_version_id: vId,
        updated_at: new Date().toISOString()
      });
      draft.versions.push({
        id: vId,
        prompt_id: pId,
        version_num: 1,
        body: "Enter prompt instructions...",
        system_notes: "Initial creation",
        created_at: new Date().toISOString()
      });
    });

    window.location.hash = `#/prompt/${pId}`;
  }

  bindEvents() {
    document.addEventListener("click", (e) => {
      if (e.target.id === "btn-theme-toggle") {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        document.documentElement.style.colorScheme = next;
        this.storageController.commitTransaction((d) => { d.theme = next; });
      }

      if (e.target.id === "btn-export-backup") {
        const json = this.serializationEngine.exportStateAsJSON();
        const blob = new Blob([json], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `prompt_manager_backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
      }
    });

    document.addEventListener("change", (e) => {
      if (e.target.id === "input-import-file") {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const parsed = this.serializationEngine.parseAndValidate(ev.target?.result);
            if (confirm("Click OK to Merge by ID, or Cancel to Overwrite All.")) {
              this.serializationEngine.executeMergeById(parsed);
            } else {
              this.serializationEngine.executeOverwrite(parsed);
            }
            this.handleRoute();
          } catch (err) {
            this.bannerController.showBanner(err.message, "danger");
          }
        };
        reader.readAsText(file);
      }
    });
  }

  seedIfEmpty() {
    const snap = this.storageController.getSnapshot();
    if (snap.prompts.length === 0) {
      this.storageController.commitTransaction((draft) => {
        const cat = { id: "019364a0-0001-7000-8000-000000000001", name: "Production", updated_at: new Date().toISOString() };
        const pipe = { id: "019364a0-0002-7000-8000-000000000002", category_id: cat.id, name: "Support", updated_at: new Date().toISOString() };
        const work = { id: "019364a0-0003-7000-8000-000000000003", pipeline_id: pipe.id, name: "Triage", updated_at: new Date().toISOString() };
        const pId = "019364a0-0004-7000-8000-000000000004";
        const vId = "019364a0-0005-7000-8000-000000000005";

        draft.categories.push(cat);
        draft.pipelines.push(pipe);
        draft.workflows.push(work);
        draft.prompts.push({
          id: pId,
          title: "Production Escalation Router",
          category_id: cat.id,
          pipeline_id: pipe.id,
          workflow_id: work.id,
          active_version_id: vId,
          updated_at: new Date().toISOString(),
        });
        draft.versions.push({
          id: vId,
          prompt_id: pId,
          version_num: 1,
          body: "Classify incoming tickets into technical, billing, or general queries.",
          system_notes: "Initial v1 baseline",
          created_at: new Date().toISOString(),
        });
      });
    }
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => new Application().bootstrap());
}