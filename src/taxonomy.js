// Module: src/taxonomy.js
// UUIDv7: 01a22e94-4a40-7014-9cc7-43146b9c93f7
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: dffb3803401e92e454590f18005aee60b8cf980895bc6d1f3bc50cfdbbd6e06c

import { StorageError } from "./types.js";
import { UUIDv7Generator } from "./uuid.js";

export class TaxonomyEngine {
  constructor(storageController) {
    this.storageController = storageController;
  }

  createCategory(name) {
    if (!name?.trim()) throw new Error("Category name cannot be blank.");
    let created = null;

    const result = this.storageController.commitTransaction((draft) => {
      const category = {
        id: UUIDv7Generator.generate(),
        name: name.trim(),
        updated_at: new Date().toISOString(),
      };
      draft.categories.push(category);
      created = category;
    });

    if (!result.success || !created) throw result.error || new Error("Failed to create category");
    return created;
  }

  createPipeline(categoryId, name) {
    if (!name?.trim()) throw new Error("Pipeline name cannot be blank.");
    let created = null;

    const result = this.storageController.commitTransaction((draft) => {
      const parent = draft.categories.find((c) => c.id === categoryId);
      if (!parent) throw new StorageError("FOREIGN_KEY_VIOLATION", "Parent Category does not exist.");

      const pipeline = {
        id: UUIDv7Generator.generate(),
        category_id: categoryId,
        name: name.trim(),
        updated_at: new Date().toISOString(),
      };
      draft.pipelines.push(pipeline);
      created = pipeline;
    });

    if (!result.success || !created) throw result.error || new Error("Failed to create pipeline");
    return created;
  }

  createWorkflow(pipelineId, name) {
    if (!name?.trim()) throw new Error("Workflow name cannot be blank.");
    let created = null;

    const result = this.storageController.commitTransaction((draft) => {
      const parent = draft.pipelines.find((p) => p.id === pipelineId);
      if (!parent) throw new StorageError("FOREIGN_KEY_VIOLATION", "Parent Pipeline does not exist.");

      const workflow = {
        id: UUIDv7Generator.generate(),
        pipeline_id: pipelineId,
        name: name.trim(),
        updated_at: new Date().toISOString(),
      };
      draft.workflows.push(workflow);
      created = workflow;
    });

    if (!result.success || !created) throw result.error || new Error("Failed to create workflow");
    return created;
  }

  applyPromptTaxonomyCascade(draft, promptId, newCategoryId, newPipelineId, newWorkflowId) {
    const prompt = draft.prompts.find((p) => p.id === promptId);
    if (!prompt) throw new StorageError("RECORD_NOT_FOUND", `Prompt '${promptId}' missing.`);

    if (newCategoryId !== null) {
      const exists = draft.categories.some((c) => c.id === newCategoryId);
      prompt.category_id = exists ? newCategoryId : null;
    } else {
      prompt.category_id = null;
    }

    if (newPipelineId !== null && prompt.category_id !== null) {
      const valid = draft.pipelines.find((p) => p.id === newPipelineId && p.category_id === prompt.category_id);
      prompt.pipeline_id = valid ? valid.id : null;
    } else {
      prompt.pipeline_id = null;
    }

    if (newWorkflowId !== null && prompt.pipeline_id !== null) {
      const valid = draft.workflows.find((w) => w.id === newWorkflowId && w.pipeline_id === prompt.pipeline_id);
      prompt.workflow_id = valid ? valid.id : null;
    } else {
      prompt.workflow_id = null;
    }

    prompt.updated_at = new Date().toISOString();
  }
}