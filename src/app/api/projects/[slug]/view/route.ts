import { db } from "@/lib/db";
import { errorResponse } from "@/lib/security";

type Context = { params: Promise<{ slug: string }> };

export async function POST(_: Request, { params }: Context) {
  try {
    const { slug } = await params;
    if (!slug || slug.length > 191) return Response.json({ ok: false }, { status: 400 });
    await db.project.updateMany({
      where: { slug, published: true, status: "ACTIVE" },
      data: { viewCount: { increment: 1 } },
    });
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

