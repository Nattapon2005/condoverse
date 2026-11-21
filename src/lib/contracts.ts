import { randomBytes } from "node:crypto";

export function generateContractNumber(now = new Date()) {
  const year = now.getUTCFullYear();
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `CV-${year}-${suffix}`;
}

