// Module: src/log_items.js
// UUIDv7: 01a22ecb-38c0-7012-a0c3-bf5366246039
// SemVer: 4.0.2
// SHA256: 08f780ed518928ab32f3145ffb1d31b060e176a019ed4da82d747e49cd90c19c

import { UUIDv7Generator } from "./uuid.js";

export class LogItemEngine {
  constructor(storageController) { this.storageController = storageController; }

  createLogItem(pId, vId, type, content) {
    let created = null;
    this.storageController.commitTransaction((draft) => {
      const item = {
        id: UUIDv7Generator.generate(),
        prompt_id: pId,
        version_id: vId,
        type,
        status: type === "note" ? "resolved" : "open",
        content: content.trim(),
        created_at: new Date().toISOString()
      };
      draft.log_items.push(item);
      created = item;
    });
    return created;
  }

  toggleIssueStatus(id) {
    this.storageController.commitTransaction((draft) => {
      const item = draft.log_items.find((li) => li.id === id);
      if (item && item.type === "issue") {
        item.status = item.status === "open" ? "resolved" : "open";
      }
    });
  }

  getOpenIssueCount(pId) {
    return (this.storageController.getSnapshot().log_items || [])
      .filter((li) => li.prompt_id === pId && li.type === "issue" && li.status === "open").length;
  }
}