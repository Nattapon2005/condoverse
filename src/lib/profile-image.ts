import sharp from "sharp";

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export async function prepareAvatar(bytes: Buffer): Promise<string> {
  if (!bytes.length || bytes.length > MAX_AVATAR_BYTES) throw new Error("เลือกรูปขนาดไม่เกิน 5 MB");
  const image = sharp(bytes, { limitInputPixels: 25000000, animated: false });
  const metadata = await image.metadata();
  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("รองรับเฉพาะ JPG, PNG และ WebP");
  const output = await image.rotate().resize(384, 384, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
  return `data:image/webp;base64,${output.toString("base64")}`;
}
