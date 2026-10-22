import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { AppError, errorResponse, limit, sameOrigin } from "@/lib/security";
import { parseLocations } from "@/lib/geocoding";

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    const { query } = z.object({ query: z.string().trim().min(3).max(300) }).parse(await request.json());
    await limit(`submission-geocode:${user.id}`, 20, 60000);
    await limit("geocode:application", 1, 1100);
    const url = new URL(process.env.PHOTON_GEOCODING_URL || "https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "5");
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "CondoVerse/1.0 (property address search)" },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!response.ok) throw new AppError("Location search is unavailable. Enter coordinates manually or try again later.", 503);
    return Response.json({ results: parseLocations(await response.json()) });
  } catch (error) { return errorResponse(error); }
}
