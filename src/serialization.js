// Module: src/serialization.js
// UUIDv7: 01a22e94-4a40-701c-9076-ee0321dad14c
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 484a19823cd11a67eb7433ca29dd8a0ac35c77417e35211bfbd9be10a550f841

import { StorageError } from "./types.js";
import { SCHEMA_VERSION } from "./storage.js";

export class SerializationEngine {
  constructor(storageController) {
    this.storageController = storageController;
  }

  exportStateAsJSON() {
    return JSON.stringify(this.storageController.getSnapshot(), null, 2);
  }

  parseAndValidate(rawJSON) {
    let parsed;
    try {
      parsed = JSON.parse(rawJSON);
    } catch (e) {
      throw new StorageError("SCHEMA_CORRUPTION", "Invalid JSON syntax.", e);
    }

    if (typeof parsed !== "object" || parsed === null || parsed.schema_version !== SCHEMA_VERSION) {
      throw new StorageError("SCHEMA_CORRUPTION", "Unsupported or invalid schema envelope.");
    }

    const collections = ["categories", "pipelines", "workflows", "prompts", "versions", "log_items"];
    for (const key of collections) {
      if (!Array.isArray(parsed[key])) throw new StorageError("SCHEMA_CORRUPTION", `Missing collection: ${key}`);
    }

    return parsed;
  }

  executeOverwrite(incoming) {
    const clean = this.sanitizeTopologicalDAG(incoming);
    const result = this.storageController.commitTransaction((draft) => {
      draft.schema_version = clean.schema_version;
      draft.theme = clean.theme || "light";
      draft.updated_at = new Date().toISOString();
      draft.categories = clean.categories;
      draft.pipelines = clean.pipelines;
      draft.workflows = clean.workflows;
      draft.prompts = clean.prompts;
      draft.versions = clean.versions;
      draft.log_items = clean.log_items;
    });

    if (!result.success) throw result.error;
  }

  executeMergeById(incoming) {
    const result = this.storageController.commitTransaction((draft) => {
      const upsert = (target, source) => {
        const map = new Map(target.map((i) => [i.id, i]));
        source.forEach((i) => map.set(i.id, structuredClone(i)));
        return Array.from(map.values());
      };

      draft.categories = upsert(draft.categories, incoming.categories || []);
      draft.pipelines = upsert(draft.pipelines, incoming.pipelines || []);
      draft.workflows = upsert(draft.workflows, incoming.workflows || []);
      draft.versions = upsert(draft.versions, incoming.versions || []);
      draft.log_items = upsert(draft.log_items, incoming.log_items || []);
      draft.prompts = upsert(draft.prompts, incoming.prompts || []);

      const clean = this.sanitizeTopologicalDAG(draft);
      draft.categories = clean.categories;
      draft.pipelines = clean.pipelines;
      draft.workflows = clean.workflows;
      draft.prompts = clean.prompts;
      draft.versions = clean.versions;
      draft.log_items = clean.log_items;
    });

    if (!result.success) throw result.error;
  }

  sanitizeTopologicalDAG(env) {
    const clean = structuredClone(env);
    const validCategoryIds = new Set(clean.categories.map((c) => c.id));
    clean.pipelines = clean.pipelines.filter((p) => validCategoryIds.has(p.category_id));

    const validPipelineIds = new Set(clean.pipelines.map((p) => p.id));
    clean.workflows = clean.workflows.filter((w) => validPipelineIds.has(w.pipeline_id));

    const validWorkflowIds = new Set(clean.workflows.map((w) => w.id));
    const validVersionIds = new Set(clean.versions.map((v) => v.id));

    const pipeMap = new Map(clean.pipelines.map((p) => [p.id, p]));
    const workMap = new Map(clean.workflows.map((w) => [w.id, w]));

    for (const prompt of clean.prompts) {
      if (prompt.category_id && !validCategoryIds.has(prompt.category_id)) {
        prompt.category_id = null;
        prompt.pipeline_id = null;
        prompt.workflow_id = null;
      }
      if (prompt.pipeline_id) {
        const p = pipeMap.get(prompt.pipeline_id);
        if (!p || p.category_id !== prompt.category_id) {
          prompt.pipeline_id = null;
          prompt.workflow_id = null;
        }
      }
      if (prompt.workflow_id) {
        const w = workMap.get(prompt.workflow_id);
        if (!w || w.pipeline_id !== prompt.pipeline_id) {
          prompt.workflow_id = null;
        }
      }
      if (!validVersionIds.has(prompt.active_version_id)) {
        const versions = clean.versions.filter((v) => v.prompt_id === prompt.id).sort((a, b) => b.version_num - a.version_num);
        if (versions.length > 0) prompt.active_version_id = versions[0].id;
      }
    }

    for (const item of clean.log_items) {
      if (item.version_id && !validVersionIds.has(item.version_id)) {
        item.version_id = null;
      }
    }

    return clean;
  }
}