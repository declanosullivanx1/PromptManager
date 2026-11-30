// Module: src/taxonomy.js
// UUIDv7: 01a22ecb-38c0-700d-94c5-5d2938996f9a
// SemVer: 4.0.2
// SHA256: 6dfa8a02655fb9e1d4ce26cf7450fd07ea5bac622a9bf282d7269c6bd2b45593

import { StorageError } from "./types.js";
import { UUIDv7Generator } from "./uuid.js";

export class TaxonomyEngine {
  constructor(storageController) {
    this.storageController = storageController;
  }

  createCategory(name) {
    if (!name?.trim()) throw new Error("Category name required.");
    let created = null;
    this.storageController.commitTransaction((draft) => {
      const c = { id: UUIDv7Generator.generate(), name: name.trim(), updated_at: new Date().toISOString() };
      draft.categories.push(c);
      created = c;
    });
    return created;
  }

  createPipeline(categoryId, name) {
    if (!name?.trim()) throw new Error("Pipeline name required.");
    let created = null;
    this.storageController.commitTransaction((draft) => {
      if (!draft.categories.some((c) => c.id === categoryId)) throw new StorageError("FOREIGN_KEY_VIOLATION", "Category missing");
      const p = { id: UUIDv7Generator.generate(), category_id: categoryId, name: name.trim(), updated_at: new Date().toISOString() };
      draft.pipelines.push(p);
      created = p;
    });
    return created;
  }

  createWorkflow(pipelineId, name) {
    if (!name?.trim()) throw new Error("Workflow name required.");
    let created = null;
    this.storageController.commitTransaction((draft) => {
      if (!draft.pipelines.some((p) => p.id === pipelineId)) throw new StorageError("FOREIGN_KEY_VIOLATION", "Pipeline missing");
      const w = { id: UUIDv7Generator.generate(), pipeline_id: pipelineId, name: name.trim(), updated_at: new Date().toISOString() };
      draft.workflows.push(w);
      created = w;
    });
    return created;
  }

  applyPromptTaxonomyCascade(draft, promptId, newCatId, newPipeId, newWorkId) {
    const prompt = draft.prompts.find((p) => p.id === promptId);
    if (!prompt) return;

    prompt.category_id = newCatId && draft.categories.some((c) => c.id === newCatId) ? newCatId : null;
    prompt.pipeline_id = newPipeId && prompt.category_id && draft.pipelines.some((p) => p.id === newPipeId && p.category_id === prompt.category_id) ? newPipeId : null;
    prompt.workflow_id = newWorkId && prompt.pipeline_id && draft.workflows.some((w) => w.id === newWorkId && w.pipeline_id === prompt.pipeline_id) ? newWorkId : null;
    prompt.updated_at = new Date().toISOString();
  }
}