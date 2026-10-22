import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { MAX_AVATAR_BYTES, prepareAvatar } from "../src/lib/profile-image";

test("profile photos are cropped to a small square WebP", async () => {
  const input = await sharp({ create: { width: 600, height: 300, channels: 3, background: "#ab88dd" } }).png().toBuffer();
  const avatar = await prepareAvatar(input);
  assert.ok(avatar.startsWith("data:image/webp;base64,"));
  const metadata = await sharp(Buffer.from(avatar.split(",")[1], "base64")).metadata();
  assert.equal(metadata.width, 384);
  assert.equal(metadata.height, 384);
  assert.equal(metadata.format, "webp");
});
test("profile photos reject oversized, corrupt and vector inputs", async () => {
  await assert.rejects(prepareAvatar(Buffer.alloc(MAX_AVATAR_BYTES + 1)));
  await assert.rejects(prepareAvatar(Buffer.from("not an image")));
  await assert.rejects(prepareAvatar(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" /></svg>')));
});
