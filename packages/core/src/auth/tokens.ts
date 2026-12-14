import { createHash, randomBytes } from "node:crypto";

export function newToken(): string {
  return `ort_${randomBytes(32).toString("base64url")}`;
}

/** A fast hash is enough: tokens are 256 random bits, not passwords. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
