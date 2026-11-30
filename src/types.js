// Module: src/types.js
// UUIDv7: 01a22ecb-38c0-700a-99dc-b7055fcdb28b
// SemVer: 4.0.2
// SHA256: fedf10f7bb870399994c8383598c3ba7c020e71452aa3bc2a02d3659d25d6533

export class StorageError extends Error {
  constructor(code, message, originalError = null) {
    super(message);
    this.name = "StorageError";
    this.code = code;
    this.originalError = originalError;
  }
}