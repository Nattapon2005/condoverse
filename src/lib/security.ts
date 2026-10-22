import { createHash } from "node:crypto";
import { db } from "./db";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { isAllowedRequestOrigin } from "./request-origin";
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function limit(key: string, max = 10, windowMs = 600000) {
  const hash = createHash("sha256").update(key).digest("hex");
  const now = new Date();
  await db.rateLimit.deleteMany({
    where: { key: hash, expiresAt: { lte: now } },
  });
  const entry = await db.rateLimit.upsert({
    where: { key: hash },
    create: { key: hash, count: 1, expiresAt: new Date(Date.now() + windowMs) },
    update: { count: { increment: 1 } },
  });
  if (entry.count > max)
    throw new AppError("Too many attempts. Please try again later.", 429);
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && !isAllowedRequestOrigin(origin, request.url, process.env.NEXTAUTH_URL))
    throw new AppError("Request origin is not allowed.", 403);
}
export function errorResponse(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code))
    return Response.json({ error: "ข้อมูลซ้ำหรือมีการแก้ไขพร้อมกัน กรุณาตรวจรายการเดิมและลองใหม่" }, { status: 409 });
  if (error instanceof AppError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError)
    return Response.json(
      { error: error.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; ") },
      { status: 400 },
    );
  console.error(
    "[CondoVerse]",
    error instanceof Error ? error.message : "Unknown server error",
  );
  return Response.json(
    { error: "This service is temporarily unavailable. Please try again." },
    { status: 503 },
  );
}
