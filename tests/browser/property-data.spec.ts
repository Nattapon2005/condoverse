import "dotenv/config";
import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
test.use({trace:"off"});
async function login(page:Page,admin=true) {
  await page.goto(`/login?callbackUrl=${admin?"/admin":"/dashboard"}`);
  await page.getByLabel("Email address").fill((admin?process.env.SEED_ADMIN_EMAIL:process.env.SEED_USER_EMAIL)!);
  await page.getByLabel("Password",{exact:true}).fill((admin?process.env.SEED_ADMIN_PASSWORD:process.env.SEED_USER_PASSWORD)!);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(`http://localhost:3000/${admin?"admin":"dashboard"}`);
  const session = await page.request.get("/api/auth/session").then(r=>r.json());
  expect(session.user.email).toBe(admin?process.env.SEED_ADMIN_EMAIL:process.env.SEED_USER_EMAIL);
}
test("detailed project edits, private documents, public contacts and audit pages",async({page,browser},info)=>{
  test.setTimeout(120000);
  const db=new PrismaClient(), suffix=randomUUID();
  let projectId="",documentId="";
  const name=`Data fixture ${suffix}`;
  try {
    await login(page);
    const body={name,slug:`data-${suffix}`,description:"Property data integration",address:"1",country:"ประเทศไทย",province:"กรุงเทพมหานคร",district:"พระนคร",subdistrict:"พระบรมมหาราชวัง",postalCode:"10200",latitude:13.75,longitude:100.5,startingPrice:3000000,coverImage:"/images/residence.jpg",status:"ACTIVE",published:true,listingType:"BOTH",rentalPrice:20000,developer:"Data developer",completionYear:2024,totalBuildings:2,totalFloors:20,totalUnits:100,constructionStatus:"COMPLETED",tenure:"FREEHOLD",contactName:"Private contact",contactPhone:"0800000000",contactEmail:"visible@example.invalid",contactRole:"OWNER",publicContactFields:["contactEmail"]};
    const created=await page.request.post("/api/admin/projects",{data:body});expect(created.status(),await created.text()).toBe(201);projectId=(await created.json()).id;
    const duplicate=await page.request.post("/api/admin/projects",{data:{...body,slug:`duplicate-${suffix}`}});expect(duplicate.status()).toBe(409);
    const publicData=await page.request.get(`/api/projects/${body.slug}`).then(r=>r.json());expect(publicData.contactEmail).toBe(body.contactEmail);expect(publicData.contactPhone).toBeUndefined();expect(publicData.contactName).toBeUndefined();
    await page.goto(`/admin/projects?edit=${projectId}`);
    const dialog=page.getByRole("dialog");await expect(dialog).toBeVisible();
    await dialog.getByLabel("ผู้พัฒนาโครงการ",{exact:true}).fill("Updated data developer");
    await dialog.getByLabel("ยืนยันว่าได้ตรวจสอบความถูกต้องของข้อมูลครั้งนี้แล้ว").check();
    await dialog.getByLabel("เหตุผล / บันทึกการแก้ไข").fill("ตรวจสอบกับเอกสารแล้ว");
    await dialog.getByRole("button",{name:"Save changes",exact:true}).click();await expect(dialog).not.toBeVisible();
    const saved=await db.project.findUniqueOrThrow({where:{id:projectId}});expect(saved.developer).toBe("Updated data developer");expect(saved.lastVerifiedAt).not.toBeNull();expect(saved.provinceCode).toBe("10");expect(Number(saved.rentalPrice)).toBe(20000);
    await page.goto(`/admin/projects?edit=${projectId}`);await expect(dialog).toBeVisible();
    await dialog.getByLabel("ไฟล์เอกสาร",{exact:true}).setInputFiles({name:"ownership-fixture.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4\nFixture document\n%%EOF")});
    await dialog.getByRole("button",{name:"อัปโหลดเอกสารส่วนตัว",exact:true}).click();
    await expect(dialog.getByRole("link",{name:"ownership-fixture.pdf"})).toBeVisible();
    documentId=(await db.privateDocument.findFirstOrThrow({where:{projectId}})).id;
    const download=await page.request.get(`/api/admin/documents/${documentId}`);expect(download.status()).toBe(200);expect(download.headers()["cache-control"]).toContain("no-store");
    const anonymous=await browser.newContext({baseURL:"http://localhost:3000"});
    try { expect((await anonymous.request.get(`/api/admin/documents/${documentId}`)).status()).toBe(401);const customer=await anonymous.newPage();await login(customer,false);expect((await anonymous.request.get(`/api/admin/documents/${documentId}`)).status()).toBe(403); } finally {await anonymous.close();}
    await dialog.getByRole("button",{name:"Cancel",exact:true}).click();
    await page.goto(`/admin/history?entity=projects&recordId=${projectId}`);await expect(page.getByText("ตรวจสอบกับเอกสารแล้ว",{exact:false})).toBeVisible();await page.screenshot({path:`artifacts/property-history-${info.project.name}.png`,fullPage:true});
    await page.goto("/admin/data-quality");await expect(page.getByRole("heading",{name:"คุณภาพข้อมูล",exact:true})).toBeVisible();await expect(page.getByRole("heading",{name,exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();await page.screenshot({path:`artifacts/property-quality-${info.project.name}.png`,fullPage:true});
    expect((await page.request.delete(`/api/admin/documents/${documentId}`)).status()).toBe(200);
    expect(await db.auditLog.count({where:{recordId:documentId}})).toBe(3);
  } finally { if(projectId){await db.privateDocument.deleteMany({where:{projectId}});await db.project.delete({where:{id:projectId}});await db.auditLog.deleteMany({where:{recordId:{in:[projectId,documentId]}}});}await db.$disconnect(); }
});
