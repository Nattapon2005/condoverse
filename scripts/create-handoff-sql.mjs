import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { hash } from "bcryptjs";
// Generate a portable schema and synthetic records. Never read the live database.
if (process.env.NODE_ENV === "production") {
  throw new Error("Demo SQL generation is disabled in production.");
}
const password = process.env.DEMO_ACCOUNT_PASSWORD;
if (!password || password.length < 14 || Buffer.byteLength(password, "utf8") > 72) {
  throw new Error("Set DEMO_ACCOUNT_PASSWORD to at least 14 characters and at most 72 UTF-8 bytes. Use a unique password for this local demo only.");
}
const schema = execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "diff", "--from-empty", "--to-schema-datamodel", "prisma/schema.prisma", "--script"], { encoding: "utf8" });
const passwordHash = await hash(password, 12);
const now = "2026-10-18 12:00:00.000";
function value(v) {
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return "CONVERT(0x" + Buffer.from(String(v), "utf8").toString("hex") + " USING utf8mb4)";
}
const records = [];
function row(table, data) {
  records.push(`INSERT INTO \`${table}\` (${Object.keys(data).map(key => `\`${key}\``).join(", ")}) VALUES (${Object.values(data).map(value).join(", ")});`);
}
for (const [id, name, email, role] of [["demo-admin", "Demo Administrator", "admin@demo.invalid", "ADMIN"], ["demo-owner", "Demo Property Owner", "owner@demo.invalid", "USER"]]) {
  row("User", { id, name, email, passwordHash, role, createdAt: now, updatedAt: now });
}
row("Project", { id: "demo-project", name: "CondoVerse Demo Residence", slug: "demo-residence", description: "โครงการตัวอย่างสำหรับนำเสนองาน ข้อมูล ราคา และห้องเป็นข้อมูลสมมติ", address: "Demo Road, Bangkok", district: "Demo district", province: "Bangkok", country: "Thailand", latitude: 13.736, longitude: 100.568, startingPrice: 3200000, coverImage: "/images/residence.jpg", published: true, status: "ACTIVE", createdAt: now, updatedAt: now });
for (const [id, name, url] of [["demo-building-model", "Sample building", "/models/buildings/residence.glb"], ["demo-room-model", "Sample room", "/models/rooms/type-a.glb"]]) {
  row("Asset", { id, name, type: "GLB", url, projectId: "demo-project", metadata: JSON.stringify({ sample: true }), createdAt: now, updatedAt: now });
}
row("RoomType", { id: "demo-type", name: "One bedroom", description: "ห้องตัวอย่าง", bedrooms: 1, bathrooms: 1, sizeSqm: 35, modelAssetId: "demo-room-model", createdAt: now, updatedAt: now });
row("Building", { id: "demo-building", projectId: "demo-project", name: "Building A", slug: "building-a", description: "Sample building", floorCount: 12, modelAssetId: "demo-building-model", status: "ACTIVE", createdAt: now, updatedAt: now });
for (let n = 1; n <= 12; n++) {
  const floorId = `demo-floor-${n}`;
  row("Floor", { id: floorId, buildingId: "demo-building", floorNumber: n, name: `Floor ${String(n).padStart(2,"0")}`, createdAt: now, updatedAt: now });
  row("ModelMapping", { id: `demo-floor-map-${n}`, assetId: "demo-building-model", nodeName: `Floor_${String(n).padStart(2,"0")}`, floorId });
  for (let r = 1; r <= 2; r++) row("Room", { id: `demo-room-${n}-${r}`, floorId, roomTypeId: "demo-type", roomNumber: `${n}${String(r).padStart(2,"0")}`, price: 3200000 + n * 10000, status: "AVAILABLE", direction: "North", viewDescription: "Demo city view", published: true, createdAt: now, updatedAt: now });
}
row("CondoSubmission", { id: "demo-submission", ownerId: "demo-owner", projectName: "Owner listing example", description: "คำขอตัวอย่างสำหรับให้แอดมินพิจารณา", addressLine: "1 Demo Street", subdistrict: "Marina", district: "Marina", province: "Singapore", postalCode: "018956", country: "Singapore", latitude: 1.283, longitude: 103.86, startingPrice: 5000000, contactName: "Demo Property Owner", contactPhone: "0800000000", status: "PENDING", createdAt: now, updatedAt: now });
row("OwnerSubscription", { id: "demo-subscription", userId: "demo-owner", cycle: "MONTHLY", amount: 299, status: "PENDING", createdAt: now, updatedAt: now });
mkdirSync("docs/handoff", { recursive: true });
writeFileSync("docs/handoff/condoverse-demo.sql", "-- CondoVerse academic demonstration: schema + synthetic sample data only.\n-- Import into a NEW EMPTY database; never use on an existing database.\n-- No production secrets, personal records or live database export.\nSET NAMES utf8mb4;\n\n" + schema + "\nSTART TRANSACTION;\n" + records.join("\n") + "\nCOMMIT;\n");
console.log("Created docs/handoff/condoverse-demo.sql with synthetic demo accounts and records; no live data was read.");
