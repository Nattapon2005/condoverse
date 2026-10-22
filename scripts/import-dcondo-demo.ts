/** Additive, versioned dcondo import. Dry-run unless --apply is supplied. */
import { config } from "dotenv";
import { Prisma, PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { parseModel } from "../src/lib/models";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
const db = new PrismaClient();
const version = "2026-10-10-dcondo-v2";
const source = `artifacts/condo-models/${version}/dcondo-rin`;
const publicBase = `/models/dcondo-rin/${version}`;
const slug = "nimman-garden-residence";
const prefix = "demo-dcondo-v2";
const codes = ["A", "B"];
type Row = { asset_file: string; node_name: string; target_type: string; building_code: string; floor_label: string; room_number: string };
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const json = async (file: string) => JSON.parse(await readFile(file, "utf8"));
const buildingId = (code: string) => `${prefix}-building-${code.toLowerCase()}`;
const floorId = (code: string, floor: string) => `${prefix}-${code.toLowerCase()}-floor-${floor}`;
const roomId = (r: Row) => `${prefix}-${r.building_code.toLowerCase()}-room-${r.room_number}`;
const roomNumber = (r: Row) => `DEMO-${r.building_code}-${r.floor_label}-${r.room_number.slice(2)}`;
const assetId = (file: string) => `${prefix}-asset-${createHash("sha256").update(file).digest("hex").slice(0,16)}`;

async function main() {
  const manifest = await json(`${source}/manifests/model_manifest.json`);
  const validation = await json(`artifacts/condo-models/${version}/threejs-validation.json`);
  const blender = await json(`${source}/blender-reimport-validation.json`);
  assert.equal(manifest.code, "dcondo-rin");
  assert.equal(manifest.version, version);
  assert.equal(manifest.accuracy, "PHOTO_GUIDED_DEMONSTRATION");
  assert.ok(validation.results.some((r: {project: string; passed: boolean; files: number; topDownRoomRaycasts: number}) => r.project === "dcondo rin" && r.passed && r.files === 20 && r.topDownRoomRaycasts === 256));
  assert.ok(blender.passed && blender.all_floor_movement_checks && blender.floors === 16);
  const [header,...lines] = (await readFile(`${source}/manifests/node_mapping.csv`,"utf8")).trim().split(/\r?\n/);
  const columns=header.split(",");
  const rows=lines.map(line=>Object.fromEntries(line.split(",").map((value,i)=>[columns[i],value])) as Row);
  const roomRows=rows.filter(r=>r.target_type === "room" && /^models\/building_[ab]\.glb$/.test(r.asset_file));
  const floorRows=rows.filter(r=>r.target_type === "floor");
  assert.equal(rows.length,528);assert.equal(roomRows.length,256);assert.equal(floorRows.length,16);
  assert.equal(new Set(roomRows.map(roomId)).size,256);
  for (const code of codes) {
    assert.equal(floorRows.filter(r=>r.building_code===code).length,8);
    for(let n=1;n<=8;n++) {
      const label=String(n).padStart(2,"0");
      assert.equal(roomRows.filter(r=>r.building_code===code && r.floor_label===label).length,16);
    }
  }
  const media: {path:string;type:string}[]=await json(`${source}/manifests/room_media.json`);
  const roomType=manifest.room_types[0];
  // Include the overview in Asset Library as well as selectable building assets.
  const files=[...new Set(["models/project.glb",...rows.map(r=>r.asset_file),roomType.model,...media.map(m=>m.path)])] as string[];
  assert.equal(files.length,27);
  const prepared=new Map<string,{bytes:Buffer;nodes:string[];sha256:string}>();
  for(const file of files) {
    assert.ok(!file.includes("..") && !path.isAbsolute(file));
    const bytes=await readFile(path.join(source,file));
    const nodes=file.endsWith(".glb")?parseModel(bytes,"glb"):[];
    for(const r of rows.filter(r=>r.asset_file===file))assert.ok(nodes.includes(r.node_name),`Missing ${r.node_name}`);
    prepared.set(file,{bytes,nodes,sha256:hash(bytes)});
  }
  const project=await db.project.findUniqueOrThrow({where:{slug},include:{buildings:{include:{floors:{include:{rooms:true}}}},assets:{include:{mappings:true}}}});
  if(project.buildings.length) {
    assert.equal(project.buildings.length,2,"Different inventory exists; no overwrite allowed");
    for(const code of codes) {
      const building=project.buildings.find(b=>b.id===buildingId(code));
      assert.ok(building);assert.equal(building.floors.length,8);
      assert.equal(building.floors.flatMap(f=>f.rooms).length,128);
    }
    for(const [file,p] of prepared) {
      const asset=project.assets.find(a=>a.id===assetId(file));
      assert.ok(asset);assert.equal(asset.url,`${publicBase}/${file}`);
      assert.equal(hash(await readFile(`public${asset.url}`)),p.sha256);
      const expected=rows.filter(r=>r.asset_file===file);
      assert.equal(asset.mappings.length,expected.length);
      for(const r of expected)assert.ok(asset.mappings.some(m=>m.nodeName===r.node_name && m.floorId===(r.target_type==="floor"?floorId(r.building_code,r.floor_label):null) && m.roomId===(r.target_type==="room"?roomId(r):null)));
    }
    console.log(JSON.stringify({status:"already-imported-and-verified",files:27,mappings:528,rooms:256}));return;
  }
  const plan={slug,version,buildings:2,floors:16,illustrativeRooms:256,mappings:528,files:27,apply:process.argv.includes("--apply")};
  console.log(JSON.stringify({status:"preflight-passed",...plan}));
  if(!plan.apply)return;
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");
  const backup=`.cache/dcondo-integration/${stamp}`;
  await mkdir(backup,{recursive:true});
  await writeFile(`${backup}/before.json`,JSON.stringify(project,null,2),{flag:"wx"});
  for(const [file,item] of prepared) {
    const destination=`public${publicBase}/${file}`;
    await mkdir(path.dirname(destination),{recursive:true});
    try {await copyFile(path.join(source,file),destination,constants.COPYFILE_EXCL);}
    catch(error){if((error as NodeJS.ErrnoException).code!=="EEXIST")throw error;}
    assert.equal(hash(await readFile(destination)),item.sha256,`Public asset differs: ${file}`);
  }
  await db.$transaction(async tx=>{
    assert.equal(await tx.building.count({where:{projectId:project.id}}),0,"Inventory changed after preflight");
    for(const [file,item] of prepared)await tx.asset.create({data:{
      id:assetId(file),projectId:project.id,name:`dcondo rin demo v2 · ${path.basename(file)}`,
      type:file.endsWith(".glb")?"GLB":"IMAGE",url:`${publicBase}/${file}`,
      metadata:{demonstration:true,version,source:`${source}/${file}`,sha256:item.sha256,bytes:item.bytes.length,nodes:item.nodes,...(file===roomType.model?{walkStart:[0,1.6,0],floorY:0}:{})},
    }});
    await tx.roomType.create({data:{id:`${prefix}-type-a`,name:"Type A · illustrative interior",description:"Shared generic 80 m² demonstration interior with 15 m² balcony. Not a verified dcondo floor plan or room area. Images are renders. Prices and availability are demonstration data.",bedrooms:roomType.bedrooms,bathrooms:roomType.bathrooms,sizeSqm:roomType.sizeSqm,modelAssetId:assetId(roomType.model),gallery:media.map(m=>`${publicBase}/${m.path}`),hotspots:roomType.hotspots}});
    for(const code of codes)await tx.building.create({data:{id:buildingId(code),projectId:project.id,slug:`building-${code.toLowerCase()}-demo-v2`,name:`Building ${code}`,floorCount:8,description:"Photo-guided demonstration. Site layout, room numbers, dimensions and interior are illustrative; not verified sale inventory.",modelAssetId:assetId(`models/building_${code.toLowerCase()}.glb`)}});
    for(const f of floorRows)await tx.floor.create({data:{id:floorId(f.building_code,f.floor_label),buildingId:buildingId(f.building_code),floorNumber:Number(f.floor_label),name:`Floor ${f.floor_label}`,modelAssetId:assetId(`models/floors/${f.building_code.toLowerCase()}_floor_${f.floor_label}.glb`)}});
    await tx.room.createMany({data:roomRows.map(r=>({id:roomId(r),floorId:floorId(r.building_code,r.floor_label),roomTypeId:`${prefix}-type-a`,roomNumber:roomNumber(r),price:project.startingPrice,status:"AVAILABLE" as const,direction:"Unknown",viewDescription:"Demonstration unit — unverified layout, orientation, price and availability. Shared illustrative interior.",published:true}))});
    await tx.modelMapping.createMany({data:rows.map(r=>({assetId:assetId(r.asset_file),nodeName:r.node_name,floorId:r.target_type==="floor"?floorId(r.building_code,r.floor_label):null,roomId:r.target_type==="room"?roomId(r):null}))});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:60000});
  const receipt={...plan,appliedAt:new Date().toISOString(),backup:`${backup}/before.json`,publicBase,buildingIds:codes.map(buildingId),sourceFiles:Object.fromEntries([...prepared].map(([f,p])=>[f,{bytes:p.bytes.length,sha256:p.sha256}]))};
  await writeFile(`${source}/website-import.json`,JSON.stringify(receipt,null,2));
  console.log(JSON.stringify({status:"imported",receipt:`${source}/website-import.json`,backup}));
}
main().finally(()=>db.$disconnect()).catch(error=>{console.error(error.message);process.exitCode=1;});
