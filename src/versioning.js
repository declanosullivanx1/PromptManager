// Module: src/versioning.js
// UUIDv7: 01a22e94-4a40-7018-b0e6-809497c27666
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 494aebb40717fc1deb12d8cfc181195779a6f26ba2b2972ac87ffaf67962a047

import { StorageError } from "./types.js";
import { UUIDv7Generator } from "./uuid.js";

export class VersioningEngine {
  constructor(storageController) {
    this.storageController = storageController;
  }

  createDraft(promptId) {
    const snapshot = this.storageController.getSnapshot();
    const prompt = snapshot.prompts.find((p) => p.id === promptId);
    if (!prompt) throw new StorageError("RECORD_NOT_FOUND", `Prompt '${promptId}' not found.`);

    const active = snapshot.versions.find((v) => v.id === prompt.active_version_id);
    if (!active) throw new StorageError("RECORD_NOT_FOUND", "Active version missing on prompt.");

    return {
      promptId,
      baseVersionId: active.id,
      baseBody: active.body,
      baseSystemNotes: active.system_notes,
      body: active.body,
      systemNotes: active.system_notes,
      isDirty: false,
    };
  }

  updateDraft(draft, newBody, newSystemNotes) {
    const isDirty = newBody !== draft.baseBody || newSystemNotes !== draft.baseSystemNotes;
    return { ...draft, body: newBody, systemNotes: newSystemNotes, isDirty };
  }

  commitNewVersion(draft) {
    if (!draft.isDirty) throw new StorageError("INTEGRITY_LOCK", "Cannot save: Draft has not been modified.");
    let createdVersion = null;

    const result = this.storageController.commitTransaction((envelope) => {
      const prompt = envelope.prompts.find((p) => p.id === draft.promptId);
      if (!prompt) throw new StorageError("RECORD_NOT_FOUND", "Prompt missing.");

      const promptVersions = envelope.versions.filter((v) => v.prompt_id === draft.promptId && !v.is_branch);
      const nextVersionNum = promptVersions.reduce((max, v) => Math.max(max, v.version_num), 0) + 1;
      const timestamp = new Date().toISOString();

      const versionRecord = Object.freeze({
        id: UUIDv7Generator.generate(),
        prompt_id: draft.promptId,
        version_num: nextVersionNum,
        body: draft.body,
        system_notes: draft.systemNotes,
        created_at: timestamp,
        is_branch: false,
      });

      envelope.versions.push(versionRecord);
      prompt.active_version_id = versionRecord.id;
      prompt.updated_at = timestamp;

      createdVersion = versionRecord;
    });

    if (!result.success || !createdVersion) throw result.error || new Error("Failed to commit version.");
    return createdVersion;
  }

  getPromptHistory(promptId) {
    const snapshot = this.storageController.getSnapshot();
    return Object.freeze(
      snapshot.versions
        .filter((v) => v.prompt_id === promptId)
        .sort((a, b) => a.version_num - b.version_num)
    );
  }
}