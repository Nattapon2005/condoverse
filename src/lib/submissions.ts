import { z } from "zod";
import { coordinate } from "./geocoding";
import { addressMatches } from "./geography";
import { projectDetailsSchema } from "./property-details";

const shortText = z.string().trim().min(1).max(190);
export const submissionSchema = z.object({
  details: projectDetailsSchema.optional(),
  projectName: shortText,
  description: z.string().trim().max(10000),
  addressLine: shortText,
  subdistrict: shortText,
  district: shortText,
  province: shortText,
  postalCode: z.string().trim().min(3).max(20),
  country: shortText,
  latitude: coordinate(-90, 90),
  longitude: coordinate(-180, 180),
  startingPrice: z.coerce.number().positive().max(999999999999),
  contactName: shortText,
  contactPhone: z.string().trim().min(6).max(30),
}).refine(addressMatches, { message: "จังหวัด อำเภอ ตำบล หรือรหัสไปรษณีย์ไม่สัมพันธ์กัน", path: ["province"] }).refine((value) => fullAddress(value).length <= 190, {
  message: "The combined address is too long. Shorten the address fields.",
});

export function fullAddress(value: {
  addressLine: string;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
  country: string;
}) {
  return [value.addressLine, value.subdistrict, value.district, value.province, value.postalCode, value.country].join(", ");
}
