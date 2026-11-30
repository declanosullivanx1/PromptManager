// Module: src/log_items.js
// UUIDv7: 01a22e94-4a40-701e-88d5-fcc8b962be87
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: f8c10b191826122a5de2cf0f7a534806acd42f8757ce875194030129a08c6bf6

import { StorageError } from "./types.js";
import { UUIDv7Generator } from "./uuid.js";

export class LogItemEngine {
  constructor(storageController) {
    this.storageController = storageController;
  }

  createLogItem(promptId, versionId, type, content) {
    const trimmed = content.trim();
    if (!trimmed) throw new Error("Content cannot be empty.");

    let created = null;
    const result = this.storageController.commitTransaction((draft) => {
      const prompt = draft.prompts.find((p) => p.id === promptId);
      if (!prompt) throw new StorageError("RECORD_NOT_FOUND", "Prompt not found.");

      if (versionId !== null) {
        const vExists = draft.versions.some((v) => v.id === versionId && v.prompt_id === promptId);
        if (!vExists) throw new StorageError("FOREIGN_KEY_VIOLATION", "Version not found on prompt.");
      }

      const item = {
        id: UUIDv7Generator.generate(),
        prompt_id: promptId,
        version_id: versionId,
        type,
        status: type === "note" ? "resolved" : "open",
        content: trimmed,
        created_at: new Date().toISOString(),
      };

      draft.log_items.push(item);
      prompt.updated_at = new Date().toISOString();
      created = item;
    });

    if (!result.success || !created) throw result.error || new Error("Failed to create log item.");
    return created;
  }

  toggleIssueStatus(logItemId) {
    let updated = null;
    const result = this.storageController.commitTransaction((draft) => {
      const item = draft.log_items.find((li) => li.id === logItemId);
      if (!item) throw new StorageError("RECORD_NOT_FOUND", "LogItem not found.");
      if (item.type === "note") throw new Error("Notes cannot have their status toggled.");

      item.status = item.status === "open" ? "resolved" : "open";
      const prompt = draft.prompts.find((p) => p.id === item.prompt_id);
      if (prompt) prompt.updated_at = new Date().toISOString();
      updated = { ...item };
    });

    if (!result.success || !updated) throw result.error || new Error("Failed to toggle status.");
    return updated;
  }

  getOpenIssueCount(promptId) {
    return this.storageController.getSnapshot().log_items.filter(
      (li) => li.prompt_id === promptId && li.type === "issue" && li.status === "open"
    ).length;
  }
}