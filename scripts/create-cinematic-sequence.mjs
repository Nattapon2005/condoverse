// Build a scroll-scrubbed photographic sequence, not a replacement for the 3D model.
// Sources and attribution are recorded in public/images/seoul-cinematic/sources.json.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const output = "public/images/seoul-cinematic";
const sourceDirectory = ".cache/lh-images";
let urls;
try {
  urls = JSON.parse(
    await fs.readFile(path.join(sourceDirectory, "urls.json"), "utf8"),
  );
} catch {
  const manifest = JSON.parse(
    await fs.readFile(path.join(output, "sources.json"), "utf8"),
  );
  urls = [];
  for (const source of manifest.sources)
    urls[Number.parseInt(source.file)] = source.url;
  urls[12] = manifest.editorial;
}
const sourceIds = [3, 0, 2];
await fs.mkdir(sourceDirectory, { recursive: true });
for (const id of [...sourceIds, 12]) {
  const filename = path.join(sourceDirectory, `${id}.jpg`);
  try {
    await fs.access(filename);
  } catch {
    const response = await fetch(urls[id], {
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok)
      throw new Error(`Source download failed: ${response.status}`);
    await fs.writeFile(filename, Buffer.from(await response.arrayBuffer()));
  }
}
await fs.mkdir(output, { recursive: true });
await sharp(path.join(sourceDirectory, "3.jpg"))
  .resize(1920, 1080, { fit: "cover" })
  .webp({ quality: 85 })
  .toFile(path.join(output, "cover.webp"));
await sharp(path.join(sourceDirectory, "12.jpg"))
  .resize(1100, 1250, { fit: "cover" })
  .webp({ quality: 85 })
  .toFile(path.join(output, "living.webp"));
const sources = sourceIds.map((id) => ({ file: `${id}.jpg`, url: urls[id] }));
await fs.writeFile(
  path.join(output, "sources.json"),
  JSON.stringify(
    {
      reference: "https://www.lh.co.th/th/the-room/the-room-sukhumvit-38",
      credit: "Land & Houses — The Room Sukhumvit 38",
      use: "Photographic concept reference for the fictional Seoul Garden UI; not actual Seoul Garden property photography.",
      frames: 96,
      sources,
      editorial: urls[12],
    },
    null,
    2,
  ),
);

for (const [variant, width, height] of [
  ["desktop", 1600, 900],
  ["mobile", 720, 1080],
]) {
  await fs.mkdir(path.join(output, variant), { recursive: true });
  const buffers = await Promise.all(
    sourceIds.map((id) =>
      sharp(path.join(sourceDirectory, `${id}.jpg`))
        .resize(width * 2, height * 2, { fit: "cover", position: "centre" })
        .toBuffer(),
    ),
  );
  async function shot(index, progress) {
    const zoom = 1 + progress * 0.17;
    const w = Math.round((width * 2) / zoom),
      h = Math.round((height * 2) / zoom);
    const left = Math.round((width * 2 - w) * (0.4 + progress * 0.2));
    const top = Math.round((height * 2 - h) * (0.25 + progress * 0.45));
    return sharp(buffers[index])
      .extract({ left, top, width: w, height: h })
      .resize(width, height)
      .toBuffer();
  }
  for (let frame = 0; frame < 96; frame++) {
    const p = frame / 95;
    const scene = p < 0.48 ? 0 : p < 0.82 ? 1 : 2;
    const progress =
      scene === 0
        ? p / 0.48
        : scene === 1
          ? (p - 0.48) / 0.34
          : (p - 0.82) / 0.18;
    let result = sharp(await shot(scene, progress));
    const blend =
      p >= 0.36 && p < 0.48
        ? (p - 0.36) / 0.12
        : p >= 0.7 && p < 0.82
          ? (p - 0.7) / 0.12
          : 0;
    if (blend > 0) {
      const next = await sharp(await shot(scene + 1, 0))
        .ensureAlpha(blend)
        .png()
        .toBuffer();
      result = result.composite([{ input: next }]);
    }
    await result
      .webp({ quality: 73 })
      .toFile(
        path.join(
          output,
          variant,
          `${String(frame + 1).padStart(4, "0")}.webp`,
        ),
      );
  }
  console.log(`${variant}: 96 WebP frames generated`);
}
