import { z } from "zod";

export type LocationResult = {
  label: string;
  latitude: number;
  longitude: number;
};

export const coordinate = (min: number, max: number) =>
  z.preprocess(
    (value) => typeof value === "string" && value.trim() !== "" ? Number(value) : value,
    z.number().finite().min(min).max(max),
  );

const feature = z.object({
  geometry: z.object({
    type: z.literal("Point"),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  }),
  properties: z.record(z.string(), z.unknown()),
});

export function parseLocations(data: unknown): LocationResult[] {
  const response = z.object({ features: z.array(z.unknown()) }).parse(data);
  return response.features.flatMap((raw) => {
    const parsed = feature.safeParse(raw);
    if (!parsed.success) return [];
    const { geometry, properties: p } = parsed.data;
    const parts = [p.name, p.housenumber, p.street, p.district, p.city, p.state, p.postcode, p.country]
      .filter((part): part is string => typeof part === "string" && part.trim().length > 0);
    const label = [...new Set(parts)].join(", ");
    return label ? [{ label, longitude: geometry.coordinates[0], latitude: geometry.coordinates[1] }] : [];
  }).slice(0, 5);
}
