import { test } from "node:test";
import assert from "node:assert/strict";
import { coordinate, parseLocations } from "../src/lib/geocoding";

test("Photon longitude/latitude order is converted correctly and invalid locations are ignored", () => {
  const result = parseLocations({ features: [
    { geometry: { type: "Point", coordinates: [100.5018, 13.7563] }, properties: { name: "Bangkok", city: "Bangkok", country: "Thailand" } },
    { geometry: { type: "Point", coordinates: [200, 13] }, properties: { name: "Invalid" } },
    { geometry: { type: "Point", coordinates: [0, 0] }, properties: { name: "Equator" } },
  ] });
  assert.deepEqual(result, [
    { label: "Bangkok, Thailand", latitude: 13.7563, longitude: 100.5018 },
    { label: "Equator", latitude: 0, longitude: 0 },
  ]);
  assert.deepEqual(parseLocations({ features: [] }), []);
  assert.throws(() => parseLocations({ error: "unavailable" }));
});

test("coordinates reject missing, blank and out-of-range input while retaining zero", () => {
  const latitude = coordinate(-90, 90);
  for (const input of ["", " ", null, undefined, false, 91, -91, Infinity, "NaN"]) {
    assert.equal(latitude.safeParse(input).success, false);
  }
  assert.equal(latitude.parse("13.7563"), 13.7563);
  assert.equal(latitude.parse(0), 0);
});
