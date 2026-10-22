import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse, limit, sameOrigin } from "@/lib/security";
import { parseLocations, type LocationResult } from "@/lib/geocoding";

const cache = new Map<string, { expires: number; results: LocationResult[] }>();

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireAdmin();
    const { query } = z.object({ query: z.string().trim().min(3).max(300) }).parse(await request.json());
    await limit(`geocode:user:${user.id}`, 30, 60000);
    const endpoint = process.env.PHOTON_GEOCODING_URL || "https://photon.komoot.io/api/";
    const key = `${endpoint}:${query.toLowerCase()}`;
    const cached = cache.get(key);
    if (cached && cached.expires > Date.now()) return Response.json({ results: cached.results });
    // Shared database throttle covers all administrators and server processes.
    await limit("geocode:application", 1, 1100);
    const url = new URL(endpoint);
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "5");
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "CondoVerse/1.0 (property address search)" },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!response.ok) throw new AppError("Location search is unavailable. Try again later or enter coordinates manually.", 503);
    const results = parseLocations(await response.json());
    if (cache.size >= 200) cache.delete(cache.keys().next().value!);
    cache.set(key, { results, expires: Date.now() + 86400000 });
    return Response.json({ results });
  } catch (error) {
    return errorResponse(error);
  }
}
