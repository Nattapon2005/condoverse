import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { getRoom } from "@/lib/projects";
const target = z
  .object({
    projectId: z.string().min(1).optional(),
    roomId: z.string().min(1).optional(),
  })
  .refine((v) => Boolean(v.projectId) !== Boolean(v.roomId));
type Context = { params: Promise<{ section: string }> };
export async function GET(req: Request, { params }: Context) {
  try {
    const u = await currentUser();
    const { section } = await params;
    if (section !== "favorites") throw new AppError("Not found.", 404);
    if(!u)return Response.json({saved:false});
    const q = new URL(req.url).searchParams;
    const t = target.parse({
      projectId: q.get("projectId") || undefined,
      roomId: q.get("roomId") || undefined,
    });
    return Response.json({
      saved: Boolean(
        await db.favorite.findFirst({ where: { userId: u.id, ...t } }),
      ),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(req: Request, { params }: Context) {
  try {
    sameOrigin(req);
    const u = await currentUser();
    const { section } = await params;
    if(!u){if(section==='recent')return Response.json({ok:true});throw new AppError('Please sign in to continue.',401);}
    const raw = await req.json();
    const t = target.parse(raw);
    if (
      (t.projectId &&
        !(await db.project.findFirst({
          where: { id: t.projectId, published: true, status: "ACTIVE" },
        }))) ||
      (t.roomId && !(await getRoom(t.roomId)))
    )
      throw new AppError("Residence not found.", 404);
    if (section === "favorites") {
      const existing = await db.favorite.findFirst({
        where: { userId: u.id, ...t },
      });
      if (existing) await db.favorite.delete({ where: { id: existing.id } });
      else await db.favorite.create({ data: { userId: u.id, ...t } });
      return Response.json({ saved: !existing });
    }
    if (section === "recent") {
      const where = t.projectId
        ? { userId_projectId: { userId: u.id, projectId: t.projectId } }
        : { userId_roomId: { userId: u.id, roomId: t.roomId! } };
      await db.recentView.upsert({
        where,
        create: { userId: u.id, ...t },
        update: { viewedAt: new Date() },
      });
      return Response.json({ ok: true });
    }
    throw new AppError("Not found.", 404);
  } catch (e) {
    return errorResponse(e);
  }
}
