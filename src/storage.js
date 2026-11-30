// Module: src/storage.js
// UUIDv7: 01a22e94-4a40-7012-8d1c-48182467d336
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 7d603e4037474426b78a99211f4522898bdf31b55fe532d24a7c5280f15205ed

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

      if (this.isQuotaExceededError(err)) {
        const quotaError = new StorageError(
          "QUOTA_EXCEEDED",
          "Browser storage capacity exceeded. Please export your data and purge resolved historical logs.",
          err
        );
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
    if (typeof payload !== "object" || payload === null) {
      throw new StorageError("SCHEMA_CORRUPTION", "Payload must be a non-null object.");
    }
    if (payload.schema_version !== SCHEMA_VERSION) {
      throw new StorageError("SCHEMA_CORRUPTION", `Invalid schema_version: ${payload.schema_version}`);
    }
    if (payload.theme !== "light" && payload.theme !== "dark") {
      throw new StorageError("SCHEMA_CORRUPTION", "Invalid theme attribute.");
    }
    if (!payload.updated_at || isNaN(Date.parse(payload.updated_at))) {
      throw new StorageError("SCHEMA_CORRUPTION", "Invalid updated_at timestamp.");
    }

    const collections = ["categories", "pipelines", "workflows", "prompts", "versions", "log_items"];
    for (const key of collections) {
      if (!Array.isArray(payload[key])) {
        throw new StorageError("SCHEMA_CORRUPTION", `Required collection '${key}' must be an array.`);
      }
      for (let i = 0; i < payload[key].length; i++) {
        const item = payload[key][i];
        if (typeof item !== "object" || item === null || typeof item.id !== "string" || item.id.trim() === "") {
          throw new StorageError("SCHEMA_CORRUPTION", `Collection '${key}' contains malformed entity at index ${i}.`);
        }
      }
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
      snippets: [],
      exemplars: [],
      test_fixtures: []
    };
  }

  persistDirect(envelope) {
    this.storageBackend.setItem(STORAGE_KEY, JSON.stringify(envelope));
  }

  isQuotaExceededError(err) {
    return (
      err instanceof DOMException &&
      (err.code === 22 || err.code === 1014 || err.name === "QuotaExceededError" || err.name === "NS_ERROR_DOM_QUOTA_REACHED")
    );
  }

  dispatchAlertEvent(eventName, message) {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent(eventName, { detail: { message, timestamp: new Date().toISOString() } }));
    }
  }
}