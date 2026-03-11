import { describe, it, expect } from "vitest";
import { encrypt, decrypt } from "../crypto";
import { randomBytes } from "node:crypto";

// Generate a valid 64-char hex key (32 bytes)
const TEST_KEY = randomBytes(32).toString("hex");
const WRONG_KEY = randomBytes(32).toString("hex");

describe("crypto", () => {
  describe("encrypt/decrypt round-trip", () => {
    it("should encrypt and decrypt a simple string", () => {
      const plaintext = "hello world";
      const encrypted = encrypt(plaintext, TEST_KEY);
      const decrypted = decrypt(encrypted, TEST_KEY);
      expect(decrypted).toBe(plaintext);
    });

    it("should encrypt and decrypt an empty string", () => {
      const plaintext = "";
      const encrypted = encrypt(plaintext, TEST_KEY);
      const decrypted = decrypt(encrypted, TEST_KEY);
      expect(decrypted).toBe(plaintext);
    });

    it("should encrypt and decrypt unicode text", () => {
      const plaintext = "こんにちは世界 🌍 émojis & spëcial çhars";
      const encrypted = encrypt(plaintext, TEST_KEY);
      const decrypted = decrypt(encrypted, TEST_KEY);
      expect(decrypted).toBe(plaintext);
    });

    it("should encrypt and decrypt a long string", () => {
      const plaintext = "a]".repeat(10000);
      const encrypted = encrypt(plaintext, TEST_KEY);
      const decrypted = decrypt(encrypted, TEST_KEY);
      expect(decrypted).toBe(plaintext);
    });

    it("should produce different ciphertexts for the same plaintext (random IV)", () => {
      const plaintext = "same input";
      const encrypted1 = encrypt(plaintext, TEST_KEY);
      const encrypted2 = encrypt(plaintext, TEST_KEY);
      expect(encrypted1).not.toBe(encrypted2);
    });
  });

  describe("decryption with wrong key", () => {
    it("should throw when decrypting with a different key", () => {
      const plaintext = "secret data";
      const encrypted = encrypt(plaintext, TEST_KEY);
      expect(() => decrypt(encrypted, WRONG_KEY)).toThrow();
    });
  });

  describe("tampered ciphertext", () => {
    it("should throw when ciphertext is tampered with", () => {
      const encrypted = encrypt("data", TEST_KEY);
      const buf = Buffer.from(encrypted, "base64");
      // Flip a byte in the ciphertext region
      buf[14] = buf[14]! ^ 0xff;
      const tampered = buf.toString("base64");
      expect(() => decrypt(tampered, TEST_KEY)).toThrow();
    });
  });
});
