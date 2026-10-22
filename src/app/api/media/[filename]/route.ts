import {readFile} from 'node:fs/promises';
import path from 'node:path';
export const runtime='nodejs';
const types:Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',avif:'image/avif',glb:'model/gltf-binary',gltf:'model/gltf+json',mp4:'video/mp4'};
export async function GET(_:Request,{params}:{params:Promise<{filename:string}>}){const {filename}=await params;if(!/^[a-f0-9-]{36}\.(jpg|jpeg|png|webp|avif|glb|gltf|mp4)$/.test(filename))return new Response('Not found',{status:404});try{const file=await readFile(path.join(process.cwd(),'.data/uploads',filename));return new Response(file,{headers:{'Content-Type':types[filename.split('.').pop()!],'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Content-Disposition':`inline; filename="${filename}"`}});}catch{return new Response('Not found',{status:404});}}
