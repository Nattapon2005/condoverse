import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { entitySchemas } from "../src/lib/admin";
import { getProject } from "../src/lib/projects";
test("project details persist in MySQL and contacts are excluded from public results", async () => {
  const data = entitySchemas.projects.parse({ name: "Address integration test", slug: `address-test-${randomUUID()}`, description: "Temporary integration fixture", address: "1", country: "ประเทศไทย", province: "กรุงเทพมหานคร", district: "พระนคร", subdistrict: "พระบรมมหาราชวัง", postalCode: "10200", contactName: "Fixture contact", contactPhone: "0800000000", latitude: 13.75, longitude: 100.5, startingPrice: 1000000, coverImage: "/images/residence.jpg", status: "ACTIVE", published: true });
  const project = await db.project.create({ data: { ...data, sequence: undefined } });
  try {
    const saved = await db.project.findUniqueOrThrow({ where: { id: project.id } });
    assert.equal(saved.subdistrict, data.subdistrict);
    assert.equal(saved.postalCode, "10200");
    assert.equal(saved.contactPhone, "0800000000");
    const publicProject = await getProject(project.slug);
    assert.ok(publicProject);
    assert.equal("contactPhone" in publicProject, false);
    assert.equal("contactName" in publicProject, false);
  } finally { await db.project.delete({ where: { id: project.id } }); }
});
after(() => db.$disconnect());
