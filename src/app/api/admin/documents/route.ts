import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
export const runtime = "nodejs";
const metadata = { id: true, name: true, category: true, mimeType: true, size: true, createdAt: true, projectId: true } as const;
export async function GET(request: Request) {
  try {
    await requireAdmin();
    const projectId = z.string().min(1).max(191).parse(new URL(request.url).searchParams.get("projectId"));
    return Response.json(await db.privateDocument.findMany({ where: { projectId }, select: metadata, orderBy: { createdAt: "desc" } }), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const actor = await requireAdmin();
    if (Number(request.headers.get("content-length")) > 6 * 1024 * 1024) throw new AppError("ไฟล์ใหญ่เกิน 5 MB",413);
    const form = await request.formData();
    const projectId = z.string().min(1).max(191).parse(form.get("projectId"));
    const category = z.enum(["OWNERSHIP", "AGENT_AUTHORIZATION", "OTHER"]).parse(form.get("category"));
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) throw new AppError("เลือกไฟล์ PDF, PNG หรือ JPEG ขนาดไม่เกิน 5 MB");
    const bytes = Buffer.from(await file.arrayBuffer());
    const mimeType = bytes.subarray(0,5).toString() === "%PDF-" ? "application/pdf" : bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "image/png" : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "image/jpeg" : null;
    if (!mimeType) throw new AppError("ชนิดไฟล์ไม่รองรับ");
    const result = await db.$transaction(async tx => {
      const document = await tx.privateDocument.create({ data: { projectId, category, name: file.name.replace(/[\r\n\/\\]/g,"_").slice(0,190), mimeType, size: file.size, content: bytes, uploadedById: actor.id }, select: metadata });
      await audit(tx, actor, "documents", document.id, "UPLOAD", null, document);
      return document;
    });
    return Response.json(result, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
