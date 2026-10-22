import { AppError } from "./security";
export type GltfDocument = {
  nodes?: { name?: string }[];
  buffers?: { uri?: string }[];
  images?: { uri?: string }[];
  asset?: { version?: string };
};
export function parseModel(buffer: Buffer, extension: string) {
  let json: GltfDocument;
  if (extension === "glb") {
    if (
      buffer.length < 20 ||
      buffer.readUInt32LE(0) !== 0x46546c67 ||
      buffer.readUInt32LE(4) !== 2 ||
      buffer.readUInt32LE(8) !== buffer.length ||
      buffer.readUInt32LE(16) !== 0x4e4f534a
    )
      throw new AppError("Invalid GLB 2.0 file.");
    const length = buffer.readUInt32LE(12);
    if (length > buffer.length - 20)
      throw new AppError("Invalid GLB JSON chunk.");
    json = JSON.parse(
      buffer
        .subarray(20, 20 + length)
        .toString("utf8")
        .trim(),
    );
  } else json = JSON.parse(buffer.toString("utf8"));
  if (json.asset?.version !== "2.0")
    throw new AppError("Only GLTF 2.0 is supported.");
  if (
    [...(json.buffers || []), ...(json.images || [])].some(
      (item) => item.uri && !item.uri.startsWith("data:"),
    )
  )
    throw new AppError(
      "Export a self-contained GLB or GLTF with embedded textures. External file references are not supported.",
    );
  const names = (json.nodes || []).flatMap((n) => (n.name ? [n.name] : []));
  if (new Set(names).size !== names.length)
    throw new AppError("Model node names must be unique for reliable mapping.");
  return names;
}
export function validateMappingTarget(mapping: {
  floorId?: string | null;
  roomId?: string | null;
}) {
  if (Number(Boolean(mapping.floorId)) + Number(Boolean(mapping.roomId)) !== 1)
    throw new AppError("Map each node to exactly one floor or room.");
}
