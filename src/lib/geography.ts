import rows from "@/content/thailand-geography.json";
export const thaiAddress = rows;
export const isThailand = (country: string) => ["ประเทศไทย", "thailand", "th"].includes(country.trim().toLowerCase());
export function addressMatches(value: { country: string; province: string; district: string; subdistrict?: string | null; postalCode?: string | null }) {
  if (!isThailand(value.country)) return true;
  return rows.some(r => (r.provinceNameTh === value.province || r.provinceNameEn === value.province)
    && (r.districtNameTh === value.district || r.districtNameEn === value.district)
    && (!value.subdistrict || r.subdistrictNameTh === value.subdistrict || r.subdistrictNameEn === value.subdistrict)
    && (!value.postalCode || String(r.postalCode) === value.postalCode));
}
