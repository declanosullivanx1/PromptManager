// Module: src/integrity.js
// UUIDv7: 01a22ecb-38c0-7010-835e-ee5f67e3245d
// SemVer: 4.0.2
// SHA256: 263ebdceb652a3f259a9a1f6a01980cc0b95697c5e62cc9f1e1fd40d7ac6069e

import { StorageError } from "./types.js";

export class IntegrityGuardEngine {
  constructor(storageController) { this.storageController = storageController; }

  inspectVersionDeletion(pId, vId) {
    const snap = this.storageController.getSnapshot();
    const pVers = snap.versions.filter((v) => v.prompt_id === pId);
    if (!pVers.some((v) => v.id === vId)) return { canDelete: false, reason: "Version does not belong to prompt." };
    if (pVers.length <= 1) return { canDelete: false, reason: "Cannot delete sole version." };
    if (snap.log_items.some((li) => li.version_id === vId && li.type === "issue" && li.status === "open")) {
      return { canDelete: false, reason: "Open issues attached to version." };
    }
    return { canDelete: true };
  }

  deleteVersion(pId, vId) {
    const check = this.inspectVersionDeletion(pId, vId);
    if (!check.canDelete) throw new StorageError("INTEGRITY_LOCK", check.reason);

    this.storageController.commitTransaction((draft) => {
      const p = draft.prompts.find((pr) => pr.id === pId);
      draft.log_items.forEach((li) => { if (li.version_id === vId) li.version_id = null; });
      draft.versions = draft.versions.filter((v) => v.id !== vId);
      if (p.active_version_id === vId) {
        const remaining = draft.versions.filter((v) => v.prompt_id === pId).sort((a, b) => b.version_num - a.version_num);
        p.active_version_id = remaining[0].id;
      }
      p.updated_at = new Date().toISOString();
    });
  }
}