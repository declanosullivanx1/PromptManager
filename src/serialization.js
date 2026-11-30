// Module: src/serialization.js
// UUIDv7: 01a22ecb-38c0-7011-a011-5ed62620157e
// SemVer: 4.0.2
// SHA256: fc379bcb04734343c7c77d4e02548b21dea741a5da55c0354ce791934470bbd4

import { StorageError } from "./types.js";
import { SCHEMA_VERSION } from "./storage.js";

export class SerializationEngine {
  constructor(storageController) { this.storageController = storageController; }

  exportStateAsJSON() {
    return JSON.stringify(this.storageController.getSnapshot(), null, 2);
  }

  parseAndValidate(rawJSON) {
    try {
      const parsed = JSON.parse(rawJSON);
      if (!parsed || parsed.schema_version !== SCHEMA_VERSION) throw new Error("Incompatible schema.");
      return parsed;
    } catch (e) {
      throw new StorageError("SCHEMA_CORRUPTION", e.message);
    }
  }

  executeOverwrite(incoming) {
    this.storageController.commitTransaction((draft) => {
      Object.assign(draft, incoming, { updated_at: new Date().toISOString() });
    });
  }

  executeMergeById(incoming) {
    this.storageController.commitTransaction((draft) => {
      const upsert = (t, s) => {
        const m = new Map((t || []).map((i) => [i.id, i]));
        (s || []).forEach((i) => m.set(i.id, i));
        return Array.from(m.values());
      };
      draft.categories = upsert(draft.categories, incoming.categories);
      draft.pipelines = upsert(draft.pipelines, incoming.pipelines);
      draft.workflows = upsert(draft.workflows, incoming.workflows);
      draft.prompts = upsert(draft.prompts, incoming.prompts);
      draft.versions = upsert(draft.versions, incoming.versions);
      draft.log_items = upsert(draft.log_items, incoming.log_items);
    });
  }
}