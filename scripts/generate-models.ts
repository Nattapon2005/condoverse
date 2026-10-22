import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob: Blob) {
    blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type};base64,${Buffer.from(b).toString("base64")}`;
      this.onloadend?.();
    });
  }
}
Object.defineProperty(globalThis, "FileReader", { value: NodeFileReader });
const materials = {
  stone: new THREE.MeshStandardMaterial({ color: "#e8e5dc", roughness: 0.9 }),
  oak: new THREE.MeshStandardMaterial({ color: "#b99672", roughness: 0.8 }),
  glass: new THREE.MeshStandardMaterial({
    color: "#718e9d",
    metalness: 0.3,
    roughness: 0.25,
  }),
  dark: new THREE.MeshStandardMaterial({ color: "#34464d", roughness: 0.6 }),
  white: new THREE.MeshStandardMaterial({ color: "#f5f1e8" }),
  fabric: new THREE.MeshStandardMaterial({ color: "#cdc2b0" }),
  green: new THREE.MeshStandardMaterial({ color: "#687b57" }),
  water: new THREE.MeshStandardMaterial({
    color: "#6eaaad",
    metalness: 0.4,
    roughness: 0.2,
  }),
};
function box(
  parent: THREE.Object3D,
  name: string,
  size: [number, number, number],
  pos: [number, number, number],
  mat: THREE.Material,
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.name = name;
  m.position.set(...pos);
  parent.add(m);
  return m;
}
function group(parent: THREE.Object3D, name: string) {
  const g = new THREE.Group();
  g.name = name;
  parent.add(g);
  return g;
}
function room() {
  const scene = new THREE.Group();
  scene.name = "Room_Type_A";
  const arch = group(scene, "Architecture");
  box(arch, "Oak floor", [8, 0.18, 8], [0, -0.09, 0], materials.oak);
  box(arch, "North wall", [8, 2.8, 0.14], [0, 1.4, -4], materials.stone);
  box(arch, "West wall", [0.14, 2.8, 8], [-4, 1.4, 0], materials.stone);
  box(
    arch,
    "Bedroom divider",
    [0.12, 2.5, 3],
    [0.7, 1.25, -2.5],
    materials.stone,
  );
  box(
    arch,
    "Bathroom wall",
    [3.1, 2.5, 0.14],
    [2.45, 1.25, 0.8],
    materials.stone,
  );
  box(
    arch,
    "Bathroom partition",
    [0.12, 2.5, 1.8],
    [0.7, 1.25, 2.9],
    materials.stone,
  );
  const living = group(scene, "Living");
  box(living, "Sofa base", [2.5, 0.55, 1], [-2.4, 0.3, 1.1], materials.fabric);
  box(living, "Sofa back", [2.5, 0.7, 0.2], [-2.4, 0.8, 1.5], materials.fabric);
  box(
    living,
    "Sofa arm left",
    [0.2, 0.45, 1],
    [-3.55, 0.65, 1.1],
    materials.fabric,
  );
  box(
    living,
    "Sofa arm right",
    [0.2, 0.45, 1],
    [-1.25, 0.65, 1.1],
    materials.fabric,
  );
  box(
    living,
    "Coffee table",
    [1.45, 0.12, 0.75],
    [-2.2, 0.45, -0.25],
    materials.oak,
  );
  box(
    living,
    "Coffee base",
    [0.8, 0.4, 0.4],
    [-2.2, 0.2, -0.25],
    materials.dark,
  );
  box(living, "Woven rug", [3.3, 0.025, 2.7], [-2, 0.03, 0.4], materials.white);
  const bed = group(scene, "Bedroom");
  box(bed, "Bed base", [2, 0.4, 2.5], [2.3, 0.25, -2.1], materials.oak);
  box(bed, "Mattress", [1.95, 0.3, 2.4], [2.3, 0.57, -2.1], materials.white);
  box(bed, "Duvet", [1.96, 0.08, 1.6], [2.3, 0.76, -1.7], materials.fabric);
  box(bed, "Headboard", [2.1, 1.1, 0.15], [2.3, 0.55, -3.4], materials.fabric);
  box(
    bed,
    "Pillow 1",
    [0.75, 0.12, 0.45],
    [1.83, 0.82, -2.95],
    materials.white,
  );
  box(
    bed,
    "Pillow 2",
    [0.75, 0.12, 0.45],
    [2.77, 0.82, -2.95],
    materials.white,
  );
  box(bed, "Nightstand", [0.45, 0.55, 0.45], [3.6, 0.28, -3], materials.oak);
  const kitchen = group(scene, "Kitchen");
  box(
    kitchen,
    "Kitchen cabinets",
    [3.3, 0.9, 0.65],
    [-2.1, 0.45, -3.55],
    materials.oak,
  );
  box(
    kitchen,
    "Stone counter",
    [3.4, 0.08, 0.75],
    [-2.1, 0.94, -3.55],
    materials.white,
  );
  box(kitchen, "Stove", [0.7, 0.025, 0.48], [-2.9, 1, -3.5], materials.dark);
  box(kitchen, "Sink", [0.65, 0.02, 0.45], [-1.25, 1, -3.5], materials.glass);
  box(
    kitchen,
    "Upper cabinets",
    [3.3, 0.7, 0.4],
    [-2.1, 2.1, -3.7],
    materials.white,
  );
  box(kitchen, "Island", [1.7, 0.95, 0.7], [-2, 0.48, -1.9], materials.oak);
  const bath = group(scene, "Bathroom");
  box(
    bath,
    "Tile floor",
    [3.15, 0.03, 3.1],
    [2.4, 0.025, 2.4],
    materials.stone,
  );
  box(bath, "Vanity", [0.6, 0.9, 1.2], [3.55, 0.45, 1.6], materials.oak);
  box(bath, "Basin", [0.62, 0.12, 0.65], [3.55, 0.95, 1.6], materials.white);
  box(bath, "Shower tray", [1.4, 0.12, 1.4], [3.15, 0.1, 3.2], materials.white);
  box(bath, "Shower glass", [0.04, 2, 1.4], [2.4, 1, 3.2], materials.glass);
  const balcony = group(scene, "Balcony");
  box(
    balcony,
    "Balcony deck",
    [8, 0.16, 1.2],
    [0, -0.08, 4.6],
    materials.stone,
  );
  box(
    balcony,
    "Balcony railing",
    [8, 1, 0.05],
    [0, 0.5, 5.15],
    materials.glass,
  );
  const furniture = group(scene, "Furniture");
  box(
    furniture,
    "Dining table",
    [1.2, 0.08, 1.2],
    [-0.2, 0.78, 2.55],
    materials.oak,
  );
  box(
    furniture,
    "Dining base",
    [0.25, 0.73, 0.25],
    [-0.2, 0.37, 2.55],
    materials.dark,
  );
  for (const x of [-1.1, 0.7]) {
    box(
      furniture,
      `Chair ${x}`,
      [0.45, 0.5, 0.5],
      [x, 0.27, 2.55],
      materials.fabric,
    );
  }
  return scene;
}
async function saveModel(name: string, obj: THREE.Object3D) {
  const scene = new THREE.Scene();
  scene.add(obj);
  const result = await new GLTFExporter().parseAsync(scene, { binary: true });
  await writeFile(`public/${name}`, Buffer.from(result as ArrayBuffer));
  console.log(`Generated ${name}`);
}
async function panorama(
  scene: THREE.Object3D,
  origin: THREE.Vector3,
  name: string,
) {
  const width = 1024,
    height = 512;
  scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.push(o);
  });
  const ray = new THREE.Raycaster();
  const direction = new THREE.Vector3();
  const pixels = Buffer.alloc(width * height * 3);
  const light = new THREE.Vector3(-0.5, 1, 0.6).normalize();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const theta = (x / width) * Math.PI * 2,
        phi = (y / height) * Math.PI;
      direction.set(
        -Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta),
      );
      ray.set(origin, direction);
      const hit = ray.intersectObjects(meshes, false)[0];
      if (hit) {
        const mat = (hit.object as THREE.Mesh)
          .material as THREE.MeshStandardMaterial;
        color.copy(mat.color);
        normal
          .copy(hit.face!.normal)
          .transformDirection(hit.object.matrixWorld);
        color.multiplyScalar(0.55 + 0.4 * Math.max(0, normal.dot(light)));
      } else
        color.setRGB(
          0.58 + 0.15 * Math.max(0, direction.y),
          0.7 + 0.1 * Math.max(0, direction.y),
          0.77 + 0.1 * Math.max(0, direction.y),
        );
      color.convertLinearToSRGB();
      const i = (y * width + x) * 3;
      pixels[i] = Math.min(255, color.r * 255);
      pixels[i + 1] = Math.min(255, color.g * 255);
      pixels[i + 2] = Math.min(255, color.b * 255);
    }
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 85 })
    .toFile(`public/panoramas/${name}.jpg`);
  console.log(`Generated panorama ${name}`);
}
async function main() {
  for (const dir of ["models/buildings", "models/rooms", "panoramas"])
    await mkdir(`public/${dir}`, { recursive: true });
  const r = room();
  await saveModel("models/rooms/type-a.glb", r);
  const building = new THREE.Group();
  building.name = "Building";
  const land = group(building, "Landscape");
  box(land, "Site plinth", [23, 0.5, 18], [0, -0.5, 0], materials.stone);
  box(land, "Garden", [20, 0.1, 3], [0, -0.18, 6.5], materials.green);
  box(land, "Pool", [8, 0.1, 2.5], [-4, -0.12, 6.5], materials.water);
  const exterior = group(building, "Exterior");
  box(exterior, "Core", [2, 38, 3], [0, 19, 0], materials.dark);
  const lobby = group(building, "Lobby");
  box(lobby, "Lobby glazing", [15, 2.4, 9], [0, 1.2, 0], materials.glass);
  for (let f = 1; f <= 12; f++) {
    const floor = group(building, `Floor_${String(f).padStart(2, "0")}`);
    floor.position.y = 2.4 + (f - 1) * 2.8;
    box(floor, `Slab_${f}`, [16, 0.22, 10], [0, 0, 0], materials.stone);
    box(floor, `Corridor_${f}`, [15, 0.08, 1], [0, 0.15, 0], materials.oak);
    for (let i = 1; i <= 6; i++) {
      const rn = `${String(f).padStart(2, "0")}${String(i).padStart(2, "0")}`;
      const g = group(floor, `Room_${rn}`);
      g.position.set((((i - 1) % 3) - 1) * 5, 0, i <= 3 ? -2.6 : 2.6);
      box(g, `Glazing_${rn}`, [4.6, 2.4, 3.8], [0, 1.3, 0], materials.glass);
      box(g, `Interior_${rn}`, [4.5, 0.05, 3.7], [0, 0.17, 0], materials.oak);
      box(g, `Mullion_${rn}`, [0.12, 2.55, 4], [2.35, 1.3, 0], materials.dark);
      box(
        g,
        `Balcony_${rn}`,
        [4.8, 0.16, 0.8],
        [0, 0.28, i <= 3 ? -2.3 : 2.3],
        materials.stone,
      );
      box(
        g,
        `Railing_${rn}`,
        [4.7, 0.8, 0.05],
        [0, 0.75, i <= 3 ? -2.65 : 2.65],
        materials.glass,
      );
    }
  }
  const roof = group(building, "Roof");
  box(roof, "Roof slab", [16.5, 0.5, 10.5], [0, 36.1, 0], materials.stone);
  box(roof, "Roof garden", [8, 0.25, 6], [-3, 36.5, 0], materials.green);
  await saveModel("models/buildings/residence.glb", building);
  await panorama(r, new THREE.Vector3(-2, 1.6, 2.8), "sample-living");
  await panorama(r, new THREE.Vector3(2.2, 1.6, -0.4), "sample-bedroom");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
