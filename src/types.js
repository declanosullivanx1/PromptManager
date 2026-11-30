// Module: src/types.js
// UUIDv7: 01a22e94-4a40-700e-8bcb-d2da73ddf38e
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: fedf10f7bb870399994c8383598c3ba7c020e71452aa3bc2a02d3659d25d6533

export class StorageError extends Error {
  constructor(code, message, originalError = null) {
    super(message);
    this.name = "StorageError";
    this.code = code;
    this.originalError = originalError;
  }
}