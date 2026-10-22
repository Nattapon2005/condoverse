import { test } from "node:test";
import assert from "node:assert/strict";
import { addressMatches, thaiAddress } from "../src/lib/geography";
import { submissionSchema } from "../src/lib/submissions";
test("Thai address catalog covers 77 provinces and validates parent relationships", () => {
  assert.equal(new Set(thaiAddress.map(r => r.provinceCode)).size, 77);
  const row = thaiAddress[0];
  const address = { country: "ประเทศไทย", province: row.provinceNameTh, district: row.districtNameTh, subdistrict: row.subdistrictNameTh, postalCode: String(row.postalCode) };
  assert.equal(addressMatches(address), true);
  assert.equal(addressMatches({ ...address, province: "เชียงใหม่" }), false);
  assert.equal(addressMatches({ ...address, postalCode: "99999" }), false);
  const submission = { ...address, projectName: "Test", addressLine: "1", description: "", latitude: 13.75, longitude: 100.5, startingPrice: 1000000, contactName: "Test", contactPhone: "0800000000" };
  assert.equal(submissionSchema.safeParse(submission).success, true);
  assert.equal(submissionSchema.safeParse({ ...submission, district: "Invalid" }).success, false);
});
