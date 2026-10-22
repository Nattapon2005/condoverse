import { getProject } from "@/lib/projects";
import { errorResponse, AppError } from "@/lib/security";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const p = await getProject((await params).slug);
    if (!p) throw new AppError("Project not found.", 404);
    return Response.json(p);
  } catch (e) {
    return errorResponse(e);
  }
}
