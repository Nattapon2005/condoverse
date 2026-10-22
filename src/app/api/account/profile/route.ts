import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { MAX_AVATAR_BYTES, prepareAvatar } from "@/lib/profile-image";

export const runtime = "nodejs";
async function saveProfile(req: Request, photoOnly = false) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    if (Number(req.headers.get("content-length")) > MAX_AVATAR_BYTES + 65536) throw new AppError("เลือกรูปขนาดไม่เกิน 5 MB", 413);
    const multipart = req.headers.get("content-type")?.includes("multipart/form-data");
    const form = multipart ? await req.formData() : null;
    if (photoOnly && !form) throw new AppError("กรุณาเลือกรูปโปรไฟล์");
    const raw = photoOnly ? null : form ? { name: form.get("name"), phone: form.get("phone") } : await req.json();
    const data = photoOnly ? {} : z.object({ name: z.string().trim().min(2).max(100), phone: z.string().trim().max(30) }).parse(raw);
    let avatar: string | null | undefined;
    const file = form?.get("avatar");
    if (file instanceof File && file.size) {
      if (file.size > MAX_AVATAR_BYTES) throw new AppError("เลือกรูปขนาดไม่เกิน 5 MB", 413);
      try { avatar = await prepareAvatar(Buffer.from(await file.arrayBuffer())); }
      catch { throw new AppError("ไม่สามารถอ่านรูปได้ กรุณาเลือก JPG, PNG หรือ WebP ที่ไม่เกิน 5 MB"); }
    } else if (form?.get("removeAvatar") === "true") avatar = null;
    if (photoOnly && avatar === undefined) throw new AppError("กรุณาเลือกรูปโปรไฟล์");
    await db.user.update({ where: { id: user.id }, data: { ...data, ...(avatar !== undefined ? { avatar } : {}) } });
    return Response.json({ ok: true, ...(avatar !== undefined ? { avatar } : {}) });
  } catch (error) { return errorResponse(error); }
}
export async function POST(req: Request) { return saveProfile(req); }
export async function PATCH(req: Request) { return saveProfile(req, true); }
