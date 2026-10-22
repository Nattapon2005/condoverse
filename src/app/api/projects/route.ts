import { getProjects } from "@/lib/projects";
import { errorResponse } from "@/lib/security";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await getProjects());
  } catch (e) {
    return errorResponse(e);
  }
}
