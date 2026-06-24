import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ENVELOPE_VERSION = "v1";

export function parseCredentialKey(value: string): Buffer {
  const key = Buffer.from(value, "base64");

  const normalizedInput = value.replace(/=+$/, "");
  const normalizedCanonical = key.toString("base64").replace(/=+$/, "");
  if (key.length !== 32 || normalizedInput !== normalizedCanonical) {
    throw new Error("BOT_CREDENTIALS_KEY 必须是 32 字节的标准 Base64 密钥（不含非法字符）");
  }

  return key;
}

export class CredentialCipher {
  constructor(private readonly key: Buffer) {}

  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();

    return [ENVELOPE_VERSION, iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
  }

  decrypt(envelope: string): string {
    const [version, ivValue, tagValue, ciphertextValue, extra] = envelope.split(".");

    if (
      version !== ENVELOPE_VERSION ||
      !ivValue ||
      !tagValue ||
      ciphertextValue === undefined ||
      extra !== undefined
    ) {
      throw new Error("无法识别的机器人凭据格式");
    }

    const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(ivValue, "base64url"));
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextValue, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  }
}
