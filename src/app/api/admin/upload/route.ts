import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { parseModel } from "@/lib/models";
import { audit } from "@/lib/audit";
import type { AssetType, Prisma } from "@prisma/client";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const actor = await requireAdmin();
    if (Number(req.headers.get("content-length")) > 55 * 1024 * 1024)
      throw new AppError("Maximum upload size is 50 MB.", 413);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 50 * 1024 * 1024)
      throw new AppError("Choose a file smaller than 50 MB.");
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const types: Record<string, AssetType> = {
      jpg: "IMAGE",
      jpeg: "IMAGE",
      png: "IMAGE",
      webp: "IMAGE",
      avif: "IMAGE",
      glb: "GLB",
      gltf: "GLTF",
      mp4: "VIDEO",
    };
    if (!types[ext])
      throw new AppError("Supported: JPG, PNG, WebP, AVIF, GLB, GLTF and MP4.");
    const buffer = Buffer.from(await file.arrayBuffer());
    let metadata: Prisma.InputJsonValue = { size: file.size };
    if (["glb", "gltf"].includes(ext))
      metadata = { ...metadata, nodes: parseModel(buffer, ext) };
    else {
      const valid =
        ext === "jpg" || ext === "jpeg"
          ? buffer[0] === 255 && buffer[1] === 216
          : ext === "png"
            ? buffer.subarray(1, 4).toString() === "PNG"
            : ext === "webp"
              ? buffer.subarray(8, 12).toString() === "WEBP"
              : buffer.subarray(4, 8).toString() === "ftyp";
      if (!valid)
        throw new AppError("File contents do not match the extension.");
    }
    let url: string;
    const name = `${randomUUID()}.${ext}`;
    if (
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
    ) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      });
      const result = await new Promise<{ secure_url: string }>(
        (resolve, reject) => {
          cloudinary.uploader
            .upload_stream(
              {
                resource_type: ["glb", "gltf"].includes(ext) ? "raw" : "auto",
                folder: "condoverse",
              },
              (err, result) => {
                if (err || !result) reject(err);
                else resolve(result);
              },
            )
            .end(buffer);
        },
      );
      url = result.secure_url;
    } else {
      if (process.env.NODE_ENV === "production" && process.env.MEDIA_STORAGE !== 'local')
        throw new AppError(
          "Configure Cloudinary or explicitly enable persistent local media storage before uploading.",
          503,
        );
      await mkdir(path.join(process.cwd(), ".data/uploads"), {
        recursive: true,
      });
      await writeFile(path.join(process.cwd(), ".data/uploads", name), buffer);
      url = `/api/media/${name}`;
    }
    const role = form.get("type");
    const type =
      types[ext] === "IMAGE" &&
      ["PANORAMA", "FLOOR_PLAN", "TEXTURE"].includes(String(role))
        ? (String(role) as AssetType)
        : types[ext];
    return Response.json(
      await db.$transaction(async tx => { const asset = await tx.asset.create({
        data: {
          name: file.name.slice(0, 190),
          type,
          url,
          metadata,
          projectId: String(form.get("projectId") || "") || null,
        },
      }); await audit(tx,actor,"assets",asset.id,"UPLOAD",null,asset); return asset; }),
      { status: 201 },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
