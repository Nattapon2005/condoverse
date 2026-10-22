import type { Field } from "./config";
export const listingFields: Field[] = [
  { key: "listingType", label: "ประเภทประกาศ", kind: "select", options: ["SALE", "RENT", "BOTH"], default: "SALE" },
  { key: "rentalPrice", label: "ค่าเช่ารายเดือน (บาท)", kind: "number" },
  { key: "commonFee", label: "ค่าส่วนกลาง (บาท / ตร.ม. / เดือน)", kind: "number" },
  { key: "depositMonths", label: "เงินประกัน (เดือน)", kind: "number" },
  { key: "minimumLeaseMonths", label: "ระยะเช่าขั้นต่ำ (เดือน)", kind: "number" },
  { key: "availableFrom", label: "วันที่พร้อมเข้าอยู่", kind: "date" },
];
export const projectDetails: Field[] = [
  { key: "developer", label: "ผู้พัฒนาโครงการ" },
  { key: "completionYear", label: "ปีสร้างเสร็จ / กำหนดเสร็จ (ค.ศ.)", kind: "number" },
  { key: "totalBuildings", label: "จำนวนอาคารทั้งหมด", kind: "number" },
  { key: "totalFloors", label: "จำนวนชั้นสูงสุด", kind: "number" },
  { key: "totalUnits", label: "จำนวนยูนิตทั้งหมด", kind: "number" },
  { key: "constructionStatus", label: "สถานะการก่อสร้าง", kind: "select", options: ["PLANNED", "UNDER_CONSTRUCTION", "COMPLETED"] },
  { key: "tenure", label: "ประเภทกรรมสิทธิ์", kind: "select", options: ["FREEHOLD", "LEASEHOLD", "OTHER"] },
  ...listingFields,
  { key: "contactRole", label: "ประเภทผู้ติดต่อ", kind: "select", options: ["OWNER", "AGENT", "DEVELOPER"] },
  { key: "contactEmail", label: "อีเมลผู้ติดต่อ" },
  { key: "contactLine", label: "LINE ID ผู้ติดต่อ" },
  { key: "publicContactFields", label: "ข้อมูลผู้ติดต่อที่อนุญาตให้แสดงสาธารณะ", kind: "checks", options: ["contactName", "contactPhone", "contactEmail", "contactLine"], default: [] },
];
export const roomDetails: Field[] = [
  ...listingFields,
  { key: "furnishing", label: "เฟอร์นิเจอร์", kind: "select", options: ["UNFURNISHED", "PARTLY_FURNISHED", "FULLY_FURNISHED"] },
  { key: "balconySqm", label: "พื้นที่ระเบียง (ตร.ม.)", kind: "number" },
  { key: "parkingSpaces", label: "จำนวนที่จอดรถ", kind: "number" },
];
