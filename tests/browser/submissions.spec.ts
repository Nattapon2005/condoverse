import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { hash } from 'bcryptjs';

test('property partner submits a mapped address and admin approves a draft', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The full form and review journey runs once on desktop.');
  const db = new PrismaClient();
  const suffix = randomUUID();
  const password = `Fixture-${suffix}`;
  const passwordHash = await hash(password, 10);
  const resident = await db.user.create({ data: { name: 'Condo partner fixture', email: `partner-${suffix}@example.invalid`, passwordHash } });
  const admin = await db.user.create({ data: { name: 'Condo admin fixture', email: `partner-admin-${suffix}@example.invalid`, passwordHash, role: 'ADMIN' } });
  let submissionId = '';
  let projectId = '';
  async function signIn(email: string, callback: string) {
    await page.goto(`/login?callbackUrl=${callback}`);
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(`http://localhost:3000${callback}`);
  }
  try {
    await signIn(resident.email, '/list-your-condo');
    await page.getByLabel('ชื่อคอนโด / โครงการ').fill(`Partner fixture ${suffix}`);
    await page.getByLabel('บ้านเลขที่และถนน').fill('1771/1 ถ. พัฒนาการ');
    await page.getByLabel('จังหวัด').selectOption('กรุงเทพมหานคร');
    await page.getByLabel('เขต / อำเภอ').selectOption('สวนหลวง');
    await page.getByLabel('แขวง / ตำบล').selectOption('สวนหลวง');
    await expect(page.getByLabel('รหัสไปรษณีย์')).toHaveValue('10250');
    await page.getByLabel('ราคาเริ่มต้น (บาท)').fill('3200000');
    await page.getByLabel('ชื่อผู้ติดต่อ').fill('Partner fixture');
    await page.getByLabel('เบอร์โทรผู้ติดต่อ').fill('0800000000');
    await page.getByText('รายละเอียดโครงการ ราคา และผู้ติดต่อเพิ่มเติม',{exact:true}).click();
    await page.getByLabel('ผู้พัฒนาโครงการ',{exact:true}).fill('Submission developer');
    await page.getByLabel('ประเภทประกาศ',{exact:true}).selectOption('BOTH');
    await page.getByLabel('ค่าเช่ารายเดือน (บาท)',{exact:true}).fill('18000');
    await page.getByLabel('ละติจูด').fill('13.735');
    await page.getByLabel('ลองจิจูด').fill('100.62');
    await page.screenshot({ path: 'test-results/condo-submission-form.png', fullPage: true });
    await page.getByRole('button', { name: 'ส่งข้อมูลคอนโด' }).click();
    await expect(page.locator('.condo-form .notice[role="status"]')).toContainText('ส่งข้อมูลแล้ว');
    const submission = await db.condoSubmission.findFirstOrThrow({ where: { ownerId: resident.id, projectName: `Partner fixture ${suffix}` } });
    submissionId = submission.id;
    expect(submission.postalCode).toBe('10250');

    await signIn(admin.email, '/admin/submissions');
    const card = page.locator('.submission-card').filter({ hasText: `Partner fixture ${suffix}` });
    await expect(card).toContainText('1771/1 ถ. พัฒนาการ');
    await expect(card.getByRole('link', { name: /View map/ })).toBeVisible();
    await card.getByRole('button', { name: 'Approve as draft' }).click();
    await expect(card).toContainText('APPROVED');
    projectId = (await db.condoSubmission.findUniqueOrThrow({ where: { id: submissionId } })).projectId!;
    const project = await db.project.findUniqueOrThrow({ where: { id: projectId } });
    expect(project.published).toBe(false);
    expect(project.latitude).toBe(13.735);
    expect(project.subdistrict).toBe('สวนหลวง');
    expect(project.postalCode).toBe('10250');
    expect(project.contactPhone).toBe('0800000000');
    expect(project.developer).toBe('Submission developer');
    expect(project.listingType).toBe('BOTH');
    expect(Number(project.rentalPrice)).toBe(18000);
    await page.screenshot({ path: 'test-results/condo-submission-review.png', fullPage: true });
    await card.getByRole('link', { name: 'Edit project draft' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByLabel('Project name')).toHaveValue(`Partner fixture ${suffix}`);
  } finally {
    const owned = await db.condoSubmission.findMany({ where: { ownerId: resident.id }, select: { projectId: true } });
    await db.condoSubmission.deleteMany({ where: { ownerId: resident.id } });
    const projectIds = [...new Set([projectId, ...owned.map((item) => item.projectId)].filter((id): id is string => Boolean(id)))];
    if (projectIds.length) await db.project.deleteMany({ where: { id: { in: projectIds } } });
    await db.user.deleteMany({ where: { id: { in: [resident.id, admin.id] } } });
    await db.$disconnect();
  }
});
