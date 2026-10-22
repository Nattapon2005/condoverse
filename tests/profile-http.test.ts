import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import sharp from "sharp";
import { db } from "../src/lib/db";

test("members and admins can persist their own profile and photo; unauthorized writes are blocked", async () => {
  const base = "http://127.0.0.1:3000";
  const password = `Fixture-${randomUUID()}`;
  const ids: string[] = [];
  try {
    const png = await sharp({ create: { width: 40, height: 60, channels: 3, background: "#bb88dd" } }).png().toBuffer();
    for (const role of ["USER", "ADMIN"] as const) {
      const user = await db.user.create({ data: { name: "Profile fixture", email: `profile-${randomUUID()}@example.invalid`, passwordHash: await hash(password, 10), role } });
      ids.push(user.id);
      const csrf = await fetch(`${base}/api/auth/csrf`);
      const cookies = csrf.headers.getSetCookie().map(value => value.split(";")[0]);
      const { csrfToken } = await csrf.json();
      const auth = await fetch(`${base}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { cookie: cookies.join("; "), origin: base, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ email: user.email, password, csrfToken, callbackUrl: `${base}/dashboard`, json: "true" }) });
      cookies.push(...auth.headers.getSetCookie().map(value => value.split(";")[0]));
      const cookie = cookies.join("; ");
      assert.ok(cookie.includes("next-auth.session-token="));
      const photo = new FormData();
      photo.set("avatar", new Blob([new Uint8Array(png)], { type: "image/png" }), "photo.png");
      const uploaded = await fetch(`${base}/api/account/profile`, { method: "PATCH", headers: { cookie, origin: base }, body: photo });
      assert.equal(uploaded.status, 200);
      const uploadedPhoto = await uploaded.json();
      const photoUser = await db.user.findUniqueOrThrow({ where: { id: user.id } });
      assert.equal(photoUser.avatar, uploadedPhoto.avatar);
      assert.equal(photoUser.name, user.name, "Photo upload must not overwrite unsaved profile fields");
      assert.equal(photoUser.phone, user.phone);
      assert.equal((await fetch(`${base}/api/account/profile`, { method: "PATCH", headers: { cookie, origin: "https://untrusted.invalid" }, body: photo })).status, 403);
      const form = () => { const data = new FormData(); data.set("name", "Updated profile"); data.set("phone", "0812345678"); return data; };
      const data = form(); data.set("avatar", new Blob([new Uint8Array(png)], { type: "image/png" }), "avatar.png"); data.set("role", role === "USER" ? "ADMIN" : "USER"); data.set("id", "another-account");
      const saved = await fetch(`${base}/api/account/profile`, { method: "POST", headers: { cookie, origin: base }, body: data });
      assert.equal(saved.status, 200, await saved.text());
      const updated = await db.user.findUniqueOrThrow({ where: { id: user.id } });
      assert.equal(updated.name, "Updated profile"); assert.equal(updated.phone, "0812345678"); assert.equal(updated.role, role); assert.ok(updated.avatar?.startsWith("data:image/webp;base64,"));
      const page = await fetch(`${base}${role === "ADMIN" ? "/admin/profile" : "/dashboard/profile"}`, { headers: { cookie } });
      assert.equal(page.status, 200); assert.ok((await page.text()).includes("profile-editor"));
      assert.equal((await fetch(`${base}/api/account/profile`, { method: "POST", headers: { cookie, origin: "https://untrusted.invalid" }, body: form() })).status, 403);
      const invalid = form(); invalid.set("avatar", new Blob(["not an image"], { type: "image/png" }), "invalid.png");
      assert.equal((await fetch(`${base}/api/account/profile`, { method: "POST", headers: { cookie, origin: base }, body: invalid })).status, 400);
      assert.equal((await db.user.findUniqueOrThrow({ where: { id: user.id } })).avatar, updated.avatar);
      const remove = form(); remove.set("removeAvatar", "true");
      assert.equal((await fetch(`${base}/api/account/profile`, { method: "POST", headers: { cookie, origin: base }, body: remove })).status, 200);
      assert.equal((await db.user.findUniqueOrThrow({ where: { id: user.id } })).avatar, null);
    }
    assert.equal((await fetch(`${base}/api/account/profile`, { method: "POST", headers: { origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ name: "Guest", phone: "" }) })).status, 401);
    assert.equal((await fetch(`${base}/api/account/profile`, { method: "PATCH", headers: { origin: base }, body: new FormData() })).status, 401);
  } finally { await db.user.deleteMany({ where: { id: { in: ids } } }); await db.$disconnect(); }
});
