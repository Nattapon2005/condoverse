import { mkdir, writeFile, access } from "node:fs/promises";
const assets = [
  [
    "textures/earth/day.jpg",
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_day_4096.jpg",
  ],
  [
    "textures/earth/night.jpg",
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_night_4096.jpg",
  ],
  [
    "textures/earth/clouds.png",
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_clouds_1024.png",
  ],
  [
    "images/residence.jpg",
    "https://images.unsplash.com/photo-1712229131055-1252ef716dfe?auto=format&fit=crop&w=1800&q=85",
  ],
];
for (const [file, url] of assets) {
  const path = `public/${file}`;
  if (
    await access(path).then(
      () => true,
      () => false,
    )
  )
    continue;
  await mkdir(path.slice(0, path.lastIndexOf("/")), { recursive: true });
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status}: ${url}`);
  await writeFile(path, Buffer.from(await r.arrayBuffer()));
  console.log(`Saved ${file}`);
}
