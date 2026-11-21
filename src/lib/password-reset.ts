import { createHash, randomBytes } from "node:crypto";

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

export function createResetToken() {
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  return { rawToken, tokenHash, expiresAt };
}

export function hashResetToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function isResetTokenUsable(
  record: { expiresAt: Date; usedAt: Date | null } | null,
  now = new Date(),
) {
  return Boolean(record && !record.usedAt && record.expiresAt > now);
}

