import { z } from "zod";
const optionalText = z.string().trim().max(190).nullish();
const optionalNumber = (schema: z.ZodNumber) => z.preprocess(v => v === "" || v === null ? null : v, z.coerce.number().pipe(schema).nullish());
const money = optionalNumber(z.number().min(0).max(999999999999));
const count = optionalNumber(z.number().int().min(1).max(100000));
export const listingFields = {
  listingType: z.enum(["SALE", "RENT", "BOTH"]).optional(),
  rentalPrice: money,
  commonFee: money,
  depositMonths: optionalNumber(z.number().int().min(0).max(36)),
  minimumLeaseMonths: optionalNumber(z.number().int().min(1).max(120)),
  availableFrom: z.preprocess(v => v === "" || v === null ? null : v, z.coerce.date().nullish()),
};
export const projectDetailFields = {
  ...listingFields,
  developer: optionalText,
  completionYear: optionalNumber(z.number().int().min(1800).max(2200)),
  totalBuildings: count, totalFloors: count, totalUnits: count,
  constructionStatus: z.enum(["PLANNED", "UNDER_CONSTRUCTION", "COMPLETED"]).nullish(),
  tenure: z.enum(["FREEHOLD", "LEASEHOLD", "OTHER"]).nullish(),
  contactRole: z.enum(["OWNER", "AGENT", "DEVELOPER"]).nullish(),
  contactEmail: z.preprocess(v => v === "" ? null : v, z.email().max(190).nullish()),
  contactLine: optionalText,
  publicContactFields: z.preprocess(v => v === null ? [] : v, z.array(z.enum(["contactName", "contactPhone", "contactEmail", "contactLine"])).max(4).optional()),
};
export const projectDetailsSchema = z.object(projectDetailFields).refine(rentalTermsValid, { message: "กรุณาระบุค่าเช่ารายเดือนมากกว่า 0 สำหรับประกาศเช่า", path: ["rentalPrice"] });
export function rentalTermsValid(value: { listingType?: string; rentalPrice?: unknown }) {
  return !["RENT", "BOTH"].includes(value.listingType || "SALE") || Number(value.rentalPrice) > 0;
}
export const roomDetailFields = {
  ...listingFields,
  furnishing: z.enum(["UNFURNISHED", "PARTLY_FURNISHED", "FULLY_FURNISHED"]).nullish(),
  balconySqm: optionalNumber(z.number().min(0).max(2000)),
  parkingSpaces: optionalNumber(z.number().int().min(0).max(20)),
};
export const projectQualityFields: Record<string, string> = {
  name: "ชื่อโครงการ", description: "รายละเอียด", developer: "ผู้พัฒนา", completionYear: "ปีสร้างเสร็จ",
  totalBuildings: "จำนวนอาคาร", totalFloors: "จำนวนชั้น", totalUnits: "จำนวนยูนิต", constructionStatus: "สถานะก่อสร้าง", tenure: "กรรมสิทธิ์",
  address: "บ้านเลขที่/ถนน", countryCode: "รหัสประเทศ", province: "จังหวัด", district: "อำเภอ", subdistrict: "ตำบล", postalCode: "รหัสไปรษณีย์",
  latitude: "ละติจูด", longitude: "ลองจิจูด", coverImage: "ภาพปก", gallery: "แกลเลอรี", amenities: "สิ่งอำนวยความสะดวก",
  contactName: "ผู้ติดต่อ", contactPhone: "โทรศัพท์", contactRole: "ประเภทผู้ติดต่อ",
};
export function projectQuality(value: Record<string, unknown>) {
  const checks = { ...projectQualityFields, ...(["RENT", "BOTH"].includes(String(value.listingType)) ? { rentalPrice: "ค่าเช่ารายเดือน", minimumLeaseMonths: "สัญญาเช่าขั้นต่ำ", depositMonths: "เงินประกัน (เดือน)" } : { startingPrice: "ราคาขายเริ่มต้น" }) };
  const missing = Object.entries(checks).filter(([key]) => value[key] == null || value[key] === "" || (Array.isArray(value[key]) && !value[key].length) || (key === "coverImage" && value[key] === "/images/residence.jpg")).map(([,label]) => label);
  return { score: Math.round((1 - missing.length / Object.keys(checks).length) * 100), missing };
}
