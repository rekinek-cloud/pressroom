// Provider keys are kept encrypted (AES-256-GCM) with the one key the container is started with.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

function master(): Buffer {
  const value = process.env.PRESSROOM_SECRET;
  if (!value || value.length < 24) throw new Error("PRESSROOM_SECRET is missing or too short");
  return createHash("sha256").update(value).digest();
}

export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", master(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

export function decrypt(stored: string): string {
  const [iv, tag, data] = stored.split(".").map((v) => Buffer.from(v, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", master(), iv!);
  decipher.setAuthTag(tag!);
  return Buffer.concat([decipher.update(data!), decipher.final()]).toString("utf8");
}

/** A separate secret for another purpose, from the same key. */
export function derived(purpose: string): string {
  return createHmac("sha256", master()).update(purpose).digest("hex");
}
