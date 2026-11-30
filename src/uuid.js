// Module: src/uuid.js
// UUIDv7: 01a22e94-4a40-7010-915c-e920a0d84d7e
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 34662786328f209d7ced3d61615239aa391855b17c588c23a4b2df6976cd2a77

export class UUIDv7Generator {
  static lastTimestamp = -1;
  static sequenceCounter = 0;

  static generate() {
    let now = Date.now();
    if (now <= this.lastTimestamp) {
      now = this.lastTimestamp;
      this.sequenceCounter = (this.sequenceCounter + 1) & 0x0fff;
      if (this.sequenceCounter === 0) now = ++this.lastTimestamp;
    } else {
      this.lastTimestamp = now;
      const randSeed = new Uint8Array(2);
      crypto.getRandomValues(randSeed);
      this.sequenceCounter = ((randSeed[0] << 8) | randSeed[1]) & 0x0fff;
    }

    const bytes = new Uint8Array(16);
    bytes[0] = Math.floor(now / 0x10000000000) & 0xff;
    bytes[1] = Math.floor(now / 0x100000000) & 0xff;
    bytes[2] = Math.floor(now / 0x1000000) & 0xff;
    bytes[3] = Math.floor(now / 0x10000) & 0xff;
    bytes[4] = Math.floor(now / 0x100) & 0xff;
    bytes[5] = now & 0xff;

    bytes[6] = 0x70 | ((this.sequenceCounter >>> 8) & 0x0f);
    bytes[7] = this.sequenceCounter & 0xff;

    const randomEntropy = new Uint8Array(8);
    crypto.getRandomValues(randomEntropy);
    bytes.set(randomEntropy, 8);

    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    return [...bytes].map((b, i) => {
      const hex = b.toString(16).padStart(2, "0");
      return i === 4 || i === 6 || i === 8 || i === 10 ? `-${hex}` : hex;
    }).join("");
  }
}