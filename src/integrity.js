// Module: src/integrity.js
// UUIDv7: 01a22e94-4a40-701a-b8a1-a22a54cad936
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 9ba9df4648d36951e922c25dcdabd6ec199ea433297420ff214eff4aa1bb86b5

import { StorageError } from "./types.js";

export class IntegrityGuardEngine {
  constructor(storageController) {
    this.storageController = storageController;
  }

  inspectVersionDeletion(promptId, versionId) {
    const snapshot = this.storageController.getSnapshot();
    const prompt = snapshot.prompts.find((p) => p.id === promptId);
    if (!prompt) return { canDelete: false, reason: "Prompt not found." };

    const promptVersions = snapshot.versions.filter((v) => v.prompt_id === promptId);
    const targetVersion = promptVersions.find((v) => v.id === versionId);
    if (!targetVersion) return { canDelete: false, reason: "Version does not belong to prompt." };

    if (promptVersions.length <= 1) {
      return { canDelete: false, reason: "Cannot delete the sole version of a prompt." };
    }

    const openIssues = snapshot.log_items.filter((li) => li.version_id === versionId && li.type === "issue" && li.status === "open");
    if (openIssues.length > 0) {
      return { canDelete: false, reason: `Cannot delete: ${openIssues.length} open issue(s) attached.` };
    }

    return { canDelete: true };
  }

  deleteVersion(promptId, versionId) {
    const preflight = this.inspectVersionDeletion(promptId, versionId);
    if (!preflight.canDelete) throw new StorageError("INTEGRITY_LOCK", preflight.reason);

    const result = this.storageController.commitTransaction((draft) => {
      const prompt = draft.prompts.find((p) => p.id === promptId);

      draft.log_items.forEach((li) => {
        if (li.version_id === versionId) li.version_id = null;
      });

      draft.versions = draft.versions.filter((v) => v.id !== versionId);

      if (prompt.active_version_id === versionId) {
        const remaining = draft.versions
          .filter((v) => v.prompt_id === promptId)
          .sort((a, b) => b.version_num - a.version_num);
        prompt.active_version_id = remaining[0].id;
      }

      prompt.updated_at = new Date().toISOString();
    });

    if (!result.success) throw result.error;
  }
}