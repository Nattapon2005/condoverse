import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
type Context = { params: Promise<{ id: string }> };
export async function GET(_: Request, { params }: Context) {
  try {
    const actor = await requireAdmin();
    const { id } = await params;
    const file = await db.privateDocument.findUnique({ where: { id } });
    if (!file) throw new AppError("Document not found.",404);
    await db.$transaction(tx => audit(tx, actor, "documents", id, "DOWNLOAD", null, { projectId: file.projectId, name: file.name }));
    return new Response(new Uint8Array(file.content), { headers: { "Content-Type": file.mimeType, "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" } });
  } catch (error) { return errorResponse(error); }
}
export async function DELETE(request: Request, { params }: Context) {
  try {
    sameOrigin(request);
    const actor = await requireAdmin();
    const { id } = await params;
    await db.$transaction(async tx => {
      const file = await tx.privateDocument.delete({ where: { id }, select: { id:true,projectId:true,name:true,category:true,size:true } });
      await audit(tx, actor, "documents", id, "DELETE", file);
    });
    return Response.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
