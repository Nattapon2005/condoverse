import { createHash } from "node:crypto";
import { thaiAddress, isThailand } from "./geography";
import countries from "@/content/country-codes.json";
export type PropertyAddress = { name?: string; projectName?: string; country: string; province: string; district: string; subdistrict?: string | null };
const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
export function addressCodes(value: PropertyAddress) {
  const country = countries.find(c => [c.code, c.th, c.en].some(name => normalize(name) === normalize(value.country)));
  const row = isThailand(value.country) ? thaiAddress.find(r => [r.provinceNameTh,r.provinceNameEn].includes(value.province) && [r.districtNameTh,r.districtNameEn].includes(value.district) && (!value.subdistrict || [r.subdistrictNameTh,r.subdistrictNameEn].includes(value.subdistrict))) : undefined;
  return { countryCode: isThailand(value.country) ? "TH" : country?.code || null, provinceCode: row ? String(row.provinceCode) : null, districtCode: row ? String(row.districtCode) : null, subdistrictCode: row && value.subdistrict ? String(row.subdistrictCode) : null };
}
export function propertyIdentity(value: PropertyAddress) {
  const codes = addressCodes(value);
  const parts = [value.name || value.projectName || "", codes.countryCode || value.country, codes.provinceCode || value.province, codes.districtCode || value.district];
  return { ...codes, duplicateKey: createHash("sha256").update(parts.map(normalize).join("|")).digest("hex") };
}
