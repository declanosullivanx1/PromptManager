// Module: src/versioning.js
// UUIDv7: 01a22ecb-38c0-700f-b373-7298b87eec40
// SemVer: 4.0.2
// SHA256: 579cc29a86d9bd92e8abd0bbc20bf88a32bc300dc61e1d01f8c7dc76f3adb977

import { StorageError } from "./types.js";
import { UUIDv7Generator } from "./uuid.js";

export class VersioningEngine {
  constructor(storageController) { this.storageController = storageController; }

  createDraft(promptId) {
    const snap = this.storageController.getSnapshot();
    const prompt = snap.prompts.find((p) => p.id === promptId);
    if (!prompt) throw new StorageError("RECORD_NOT_FOUND", "Prompt missing.");
    const active = snap.versions.find((v) => v.id === prompt.active_version_id);
    return {
      promptId,
      baseVersionId: active ? active.id : "",
      baseBody: active ? active.body : "",
      baseSystemNotes: active ? active.system_notes : "",
      body: active ? active.body : "",
      systemNotes: active ? active.system_notes : "",
      isDirty: false
    };
  }

  updateDraft(draft, newBody, newNotes) {
    const isDirty = newBody !== draft.baseBody || newNotes !== draft.baseSystemNotes;
    return { ...draft, body: newBody, systemNotes: newNotes, isDirty };
  }

  commitNewVersion(draft) {
    if (!draft.isDirty) throw new StorageError("INTEGRITY_LOCK", "Draft unmodified.");
    let created = null;

    this.storageController.commitTransaction((env) => {
      const p = env.prompts.find((item) => item.id === draft.promptId);
      const vers = env.versions.filter((v) => v.prompt_id === draft.promptId);
      const nextNum = vers.reduce((m, v) => Math.max(m, v.version_num), 0) + 1;
      const rec = {
        id: UUIDv7Generator.generate(),
        prompt_id: draft.promptId,
        version_num: nextNum,
        body: draft.body,
        system_notes: draft.systemNotes,
        created_at: new Date().toISOString()
      };
      env.versions.push(rec);
      p.active_version_id = rec.id;
      p.updated_at = rec.created_at;
      created = rec;
    });

    return created;
  }

  getPromptHistory(pId) {
    return (this.storageController.getSnapshot().versions || [])
      .filter((v) => v.prompt_id === pId)
      .sort((a, b) => a.version_num - b.version_num);
  }
}