import 'dotenv/config';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db } from '../src/lib/db';
import { hash } from 'bcryptjs';
const base='http://localhost:3000';
async function login(email: string, password: string) {
  const csrf = await fetch(`${base}/api/auth/csrf`);
  const cookies = csrf.headers.getSetCookie().map((value) => value.split(';')[0]);
  const token = await csrf.json();
  const response = await fetch(`${base}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', cookie: cookies.join('; '), origin: base },
    body: new URLSearchParams({ email, password, csrfToken: token.csrfToken, callbackUrl: `${base}/dashboard`, json: 'true' }),
    redirect: 'manual',
  });
  cookies.push(...response.headers.getSetCookie().map((value) => value.split(';')[0]));
  assert.ok(cookies.some((value) => value.startsWith('next-auth.session-token=') || value.startsWith('__Secure-next-auth.session-token=')),
    `Login failed with HTTP ${response.status}; response: ${await response.text()}`);
  return cookies.join('; ');
}
async function createAccounts() {
  const suffix = randomUUID();
  const password = `Fixture-${suffix}`;
  const passwordHash = await hash(password, 10);
  const resident = await db.user.create({ data: { name: 'HTTP fixture resident', email: `http-resident-${suffix}@example.invalid`, passwordHash } });
  const admin = await db.user.create({ data: { name: 'HTTP fixture admin', email: `http-admin-${suffix}@example.invalid`, passwordHash, role: 'ADMIN' } });
  return { resident, admin, password };
}

test('HTTP admin authorization, session persistence, and role spoofing protection',async()=>{
  const accounts = await createAccounts();
  try {
    assert.equal((await fetch(`${base}/api/admin/users`)).status,401);
    const userCookie = await login(accounts.resident.email, accounts.password);
    const session = await fetch(`${base}/api/auth/session`,{headers:{cookie:userCookie}}).then(r=>r.json());
    assert.ok(session.user?.id);
    assert.equal((await fetch(`${base}/api/admin/users`,{headers:{cookie:userCookie}})).status,403);
    const spoof = await fetch(`${base}/api/admin/projects`,{method:'POST',headers:{cookie:userCookie,'Content-Type':'application/json',origin:base},body:JSON.stringify({role:'ADMIN'})});
    assert.equal(spoof.status,403);
    const adminCookie = await login(accounts.admin.email, accounts.password);
    const users = await fetch(`${base}/api/admin/users`,{headers:{cookie:adminCookie}});
    assert.equal(users.status,200);
    const body = await users.text();
    assert.equal(body.includes('passwordHash'),false);
    const crossSite = await fetch(`${base}/api/admin/projects`,{method:'POST',headers:{cookie:adminCookie,'Content-Type':'application/json',origin:'https://untrusted.invalid'},body:'{}'});
    assert.equal(crossSite.status,403);
  } finally {
    await db.user.deleteMany({ where: { id: { in: [accounts.resident.id, accounts.admin.id] } } });
  }
});

test('resident condo submission requires admin review and creates a private project draft', async () => {
  assert.equal((await fetch(`${base}/api/submissions`)).status, 401);
  const accounts = await createAccounts();
  const resident = await login(accounts.resident.email, accounts.password);
  const admin = await login(accounts.admin.email, accounts.password);
  const name = `Condo integration ${randomUUID()}`;
  let submissionId = '';
  let projectId = '';
  try {
    const created = await fetch(`${base}/api/submissions`, {
      method: 'POST', headers: { cookie: resident, origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectName: name, description: 'Fixture', addressLine: '1771/1 ถ. พัฒนาการ',
        subdistrict: 'สวนหลวง', district: 'สวนหลวง', province: 'กรุงเทพมหานคร', postalCode: '10250',
        country: 'ประเทศไทย', latitude: 13.735, longitude: 100.62, startingPrice: 3200000,
        contactName: 'Fixture', contactPhone: '0800000000' }),
    });
    assert.equal(created.status, 201, await created.clone().text());
    submissionId = (await created.json()).id;
    const forbidden = await fetch(`${base}/api/admin/submissions/${submissionId}`, {
      method: 'PATCH', headers: { cookie: resident, origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'APPROVED' }),
    });
    assert.equal(forbidden.status, 403);
    const approved = await fetch(`${base}/api/admin/submissions/${submissionId}`, {
      method: 'PATCH', headers: { cookie: admin, origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'APPROVED' }),
    });
    assert.equal(approved.status, 200, await approved.clone().text());
    projectId = (await approved.json()).projectId;
    const project = await db.project.findUniqueOrThrow({ where: { id: projectId } });
    assert.equal(project.published, false);
    assert.equal(project.address, '1771/1 ถ. พัฒนาการ, สวนหลวง, สวนหลวง, กรุงเทพมหานคร, 10250, ประเทศไทย');
    assert.equal(project.latitude, 13.735);
    assert.equal(project.longitude, 100.62);
    const repeat = await fetch(`${base}/api/admin/submissions/${submissionId}`, {
      method: 'PATCH', headers: { cookie: admin, origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'APPROVED' }),
    });
    assert.equal(repeat.status, 409);
  } finally {
    if (submissionId) await db.condoSubmission.deleteMany({ where: { id: submissionId } });
    if (projectId) await db.project.deleteMany({ where: { id: projectId } });
    await db.user.deleteMany({ where: { id: { in: [accounts.resident.id, accounts.admin.id] } } });
  }
});
