// Module: src/storage.js
// UUIDv7: 01a22ecb-38c0-700c-be6b-ab6a3cdc8b1b
// SemVer: 4.0.2
// SHA256: 52ea65ccd7f294ea5f454c15ecec5dff1690c1176c99bb622596ebc126dea42d

import { StorageError } from "./types.js";

export const STORAGE_KEY = "prompt_manager_v1";
export const SCHEMA_VERSION = 1;

export class StorageController {
  constructor(storageBackend = window.localStorage) {
    this.storageBackend = storageBackend;
    this.inMemoryCache = null;
    this.transactionDepth = 0;
    this.activeWorkingDraft = null;
  }

  initialize() {
    const raw = this.storageBackend.getItem(STORAGE_KEY);
    if (!raw) {
      const freshEnvelope = this.createPristineEnvelope();
      this.persistDirect(freshEnvelope);
      this.inMemoryCache = structuredClone(freshEnvelope);
      return this.inMemoryCache;
    }

    try {
      const parsed = JSON.parse(raw);
      this.validateSchema(parsed);
      this.inMemoryCache = structuredClone(parsed);
      return this.inMemoryCache;
    } catch (err) {
      const error = new StorageError("SCHEMA_CORRUPTION", `Storage error: ${err.message}`, err);
      this.dispatchAlertEvent("storage:schema-corruption", error.message);
      throw error;
    }
  }

  getSnapshot() {
    if (!this.inMemoryCache) return this.initialize();
    return structuredClone(this.inMemoryCache);
  }

  commitTransaction(mutator) {
    if (this.transactionDepth > 0 && this.activeWorkingDraft) {
      try {
        mutator(this.activeWorkingDraft);
        return { success: true, data: this.activeWorkingDraft };
      } catch (nestedErr) {
        return {
          success: false,
          error: nestedErr instanceof StorageError ? nestedErr : new StorageError("SCHEMA_CORRUPTION", nestedErr.message, nestedErr),
        };
      }
    }

    this.transactionDepth++;
    const previousSnapshot = this.getSnapshot();
    this.activeWorkingDraft = structuredClone(previousSnapshot);

    try {
      mutator(this.activeWorkingDraft);
      this.activeWorkingDraft.updated_at = new Date().toISOString();
      this.validateSchema(this.activeWorkingDraft);

      const serialized = JSON.stringify(this.activeWorkingDraft);
      this.storageBackend.setItem(STORAGE_KEY, serialized);

      this.inMemoryCache = this.activeWorkingDraft;
      this.dispatchAlertEvent("storage:committed", "Committed successfully.");
      return { success: true, data: structuredClone(this.activeWorkingDraft) };
    } catch (err) {
      this.inMemoryCache = previousSnapshot;

      if (err instanceof DOMException && (err.code === 22 || err.code === 1014 || err.name === "QuotaExceededError")) {
        const quotaError = new StorageError("QUOTA_EXCEEDED", "Storage quota exceeded.", err);
        this.dispatchAlertEvent("storage:quota-exceeded", quotaError.message);
        return { success: false, error: quotaError };
      }

      return {
        success: false,
        error: err instanceof StorageError ? err : new StorageError("SCHEMA_CORRUPTION", err.message, err),
      };
    } finally {
      this.transactionDepth = 0;
      this.activeWorkingDraft = null;
    }
  }

  validateSchema(payload) {
    if (typeof payload !== "object" || payload === null) throw new StorageError("SCHEMA_CORRUPTION", "Payload must be object.");
    if (payload.schema_version !== SCHEMA_VERSION) throw new StorageError("SCHEMA_CORRUPTION", "Schema version mismatch.");
    if (payload.theme !== "light" && payload.theme !== "dark") throw new StorageError("SCHEMA_CORRUPTION", "Invalid theme.");

    const collections = ["categories", "pipelines", "workflows", "prompts", "versions", "log_items"];
    for (const key of collections) {
      if (!Array.isArray(payload[key])) throw new StorageError("SCHEMA_CORRUPTION", `Missing collection: ${key}`);
    }
  }

  createPristineEnvelope() {
    return {
      schema_version: 1,
      theme: "light",
      updated_at: new Date().toISOString(),
      categories: [],
      pipelines: [],
      workflows: [],
      prompts: [],
      versions: [],
      log_items: [],
      test_fixtures: []
    };
  }

  persistDirect(envelope) {
    this.storageBackend.setItem(STORAGE_KEY, JSON.stringify(envelope));
  }

  dispatchAlertEvent(eventName, message) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(eventName, { detail: { message, timestamp: new Date().toISOString() } }));
    }
  }
}