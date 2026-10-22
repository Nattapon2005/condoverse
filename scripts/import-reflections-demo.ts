/** Expand existing demo inventory without replacing any existing room record. */
import {config} from 'dotenv';
import {Prisma,PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseModel} from '../src/lib/models';
config({path:'.env.local',quiet:true});config({path:'.env',quiet:true});
const db=new PrismaClient(),version='2026-10-11-reflections-v2',prefix='demo-reflections-v2';
const source=`artifacts/condo-models/${version}/reflections-keppel-bay`,publicBase=`/models/reflections-keppel-bay/${version}`,slug='the-straits';
const counts:Record<string,number>={A:41,B:24,C:41,D:24,E:41,F:24};
type Row={asset_file:string;node_name:string;target_type:string;building_code:string;floor_label:string;room_number:string};
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
const json=async(f:string)=>JSON.parse(await readFile(f,'utf8'));
const aid=(f:string)=>`${prefix}-asset-${createHash('sha256').update(f).digest('hex').slice(0,16)}`;
async function main(){
 const manifest=await json(`${source}/manifests/model_manifest.json`);
 assert.equal(manifest.version,version);assert.equal(manifest.accuracy,'PHOTO_GUIDED_DEMONSTRATION');
 const check=await json(`artifacts/condo-models/${version}/threejs-validation.json`),blend=await json(`${source}/blender-reimport-validation.json`);
 assert.ok(check.results.some((r:{files:number;passed:boolean;topDownRoomRaycasts:number})=>r.passed&&r.files===203&&r.topDownRoomRaycasts===1560));assert.ok(blend.passed&&blend.floors===195);
 const [header,...lines]=(await readFile(`${source}/manifests/node_mapping.csv`,'utf8')).trim().split(/\r?\n/),columns=header.split(',');
 const rows=lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[columns[i],v])) as Row);
 const floorRows=rows.filter(r=>r.target_type==='floor'),roomRows=rows.filter(r=>r.target_type==='room'&&/^models\/building_[a-f]\.glb$/.test(r.asset_file));
 assert.equal(rows.length,3315);assert.equal(floorRows.length,195);assert.equal(roomRows.length,1560);
 const media:{path:string}[]=await json(`${source}/manifests/room_media.json`),rt=manifest.room_types[0];
 const files=[...new Set(['models/project.glb',...rows.map(r=>r.asset_file),rt.model,...media.map(m=>m.path)])] as string[];
 assert.equal(files.length,210);
 const prepared=new Map<string,{bytes:Buffer;nodes:string[];sha256:string}>();
 for(const f of files){assert.ok(!f.includes('..')&&!path.isAbsolute(f));const bytes=await readFile(`${source}/${f}`),nodes=f.endsWith('.glb')?parseModel(bytes,'glb'):[];for(const r of rows.filter(r=>r.asset_file===f))assert.ok(nodes.includes(r.node_name));prepared.set(f,{bytes,nodes,sha256:hash(bytes)});}
 const project=await db.project.findUniqueOrThrow({where:{slug},include:{buildings:{include:{floors:{include:{rooms:true}}}},assets:{include:{mappings:true}}}});
 if(project.buildings.some(b=>b.id===`${prefix}-building-b`)){
   assert.equal(project.buildings.length,6);assert.equal(project.buildings.flatMap(b=>b.floors).length,195);assert.equal(project.buildings.flatMap(b=>b.floors.flatMap(f=>f.rooms)).length,1560);
   for(const [f,p] of prepared){const asset=project.assets.find(a=>a.id===aid(f));assert.ok(asset);assert.equal(asset.url,`${publicBase}/${f}`);assert.equal(hash(await readFile(`public${asset.url}`)),p.sha256);assert.equal(asset.mappings.length,rows.filter(r=>r.asset_file===f).length);}
   console.log(JSON.stringify({status:'already-imported-and-verified',buildings:6,floors:195,rooms:1560,files:210}));return;
 }
 assert.equal(project.buildings.length,1,'Different inventory; stop rather than infer identity');
 const original=project.buildings[0];assert.equal(original.name,'Building A');assert.equal(original.floors.length,12);
 const oldRooms=original.floors.flatMap(f=>f.rooms);assert.equal(oldRooms.length,72);
 const oldTypes=await db.roomType.findMany({where:{id:{in:[...new Set(oldRooms.map(r=>r.roomTypeId))]}}});
 assert.ok(oldTypes.every(t=>t.description.toLowerCase().includes('illustrative')),'Existing inventory is not confirmed demo');
 const bid=(c:string)=>c==='A'?original.id:`${prefix}-building-${c.toLowerCase()}`;
 const fid=(c:string,l:string)=>c==='A'?(original.floors.find(f=>f.floorNumber===Number(l))?.id??`${prefix}-a-floor-${l}`):`${prefix}-${c.toLowerCase()}-floor-${l}`;
 const rid=(r:Row)=>original.floors.find(f=>r.building_code==='A'&&f.floorNumber===Number(r.floor_label))?.rooms.find(x=>x.roomNumber===r.room_number)?.id??`${prefix}-${r.building_code.toLowerCase()}-room-${r.room_number}`;
 for(const f of original.floors){assert.equal(f.rooms.length,6);assert.ok(f.rooms.every(r=>roomRows.some(row=>row.building_code==='A'&&Number(row.floor_label)===f.floorNumber&&row.room_number===r.roomNumber)));}
 const plan={slug,version,buildings:6,floors:195,rooms:1560,preservedRooms:72,newRooms:1488,mappings:3315,files:210,apply:process.argv.includes('--apply')};console.log(JSON.stringify({status:'preflight-passed',...plan}));if(!plan.apply)return;
 const backup=`.cache/reflections-integration/${new Date().toISOString().replace(/[:.]/g,'-')}`;await mkdir(backup,{recursive:true});
 const oldBookings=await db.booking.findMany({where:{roomId:{in:oldRooms.map(r=>r.id)}},orderBy:{id:'asc'}});
 await writeFile(`${backup}/before.json`,JSON.stringify({project,oldTypes,bookings:oldBookings},null,2),{flag:'wx'});
 for(const [f,p] of prepared){const dest=`public${publicBase}/${f}`;await mkdir(path.dirname(dest),{recursive:true});try{await copyFile(`${source}/${f}`,dest,constants.COPYFILE_EXCL);}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;}assert.equal(hash(await readFile(dest)),p.sha256);}
 await db.$transaction(async tx=>{
   const current=await tx.building.findUniqueOrThrow({where:{id:original.id}});assert.equal(current.updatedAt.toISOString(),original.updatedAt.toISOString());assert.equal(await tx.building.count({where:{projectId:project.id}}),1);
   for(const [f,p] of prepared)await tx.asset.create({data:{id:aid(f),projectId:project.id,name:`Reflections demo v2 · ${path.basename(f)}`,type:f.endsWith('.glb')?'GLB':'IMAGE',url:`${publicBase}/${f}`,metadata:{demonstration:true,version,source:`${source}/${f}`,sha256:p.sha256,bytes:p.bytes.length,nodes:p.nodes,...(f===rt.model?{walkStart:[0,1.6,0],floorY:0}:{})}}});
   await tx.roomType.create({data:{id:`${prefix}-type-a`,name:'Type A · illustrative interior',description:'Generic 80 sqm demonstration interior and 15 sqm balcony; not a verified Reflections unit plan. Images are renders; prices and availability are samples.',bedrooms:rt.bedrooms,bathrooms:rt.bathrooms,sizeSqm:rt.sizeSqm,modelAssetId:aid(rt.model),gallery:media.map(m=>`${publicBase}/${m.path}`),hotspots:rt.hotspots}});
   for(const [c,count] of Object.entries(counts)){
     if(c==='A')await tx.building.update({where:{id:original.id},data:{floorCount:count,modelAssetId:aid('models/building_a.glb')}});
     else await tx.building.create({data:{id:bid(c),projectId:project.id,name:`Building ${c}`,slug:`building-${c.toLowerCase()}-demo-v2`,description:'Photo-guided demonstration. Labels, floor layouts, dimensions, prices and availability are illustrative.',floorCount:count,modelAssetId:aid(`models/building_${c.toLowerCase()}.glb`)}});
   }
   for(const f of floorRows){const old=original.floors.find(x=>f.building_code==='A'&&x.floorNumber===Number(f.floor_label)),modelAssetId=aid(`models/floors/${f.building_code.toLowerCase()}_floor_${f.floor_label}.glb`);if(old){const changed=await tx.floor.updateMany({where:{id:old.id,updatedAt:old.updatedAt},data:{modelAssetId}});assert.equal(changed.count,1);}else await tx.floor.create({data:{id:fid(f.building_code,f.floor_label),buildingId:bid(f.building_code),floorNumber:Number(f.floor_label),name:`Floor ${f.floor_label}`,modelAssetId}});}
   const oldIds=new Set(oldRooms.map(r=>r.id));
   await tx.room.createMany({data:roomRows.filter(r=>!oldIds.has(rid(r))).map(r=>({id:rid(r),floorId:fid(r.building_code,r.floor_label),roomTypeId:`${prefix}-type-a`,roomNumber:`DEMO-${r.building_code}-${r.floor_label}-${r.room_number.slice(2)}`,price:project.startingPrice,status:'AVAILABLE' as const,direction:'Unknown',viewDescription:'Demonstration unit; unverified floor plan, direction, price and availability.',published:true}))});
   await tx.modelMapping.createMany({data:rows.map(r=>({assetId:aid(r.asset_file),nodeName:r.node_name,floorId:r.target_type==='floor'?fid(r.building_code,r.floor_label):null,roomId:r.target_type==='room'?rid(r):null}))});
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:120000});
 const currentRooms=await db.room.findMany({where:{id:{in:oldRooms.map(r=>r.id)}},orderBy:{id:'asc'}});
 const preserved=JSON.stringify(currentRooms)===JSON.stringify([...oldRooms].sort((a,b)=>a.id.localeCompare(b.id)));
 const bookingsPreserved=JSON.stringify(await db.booking.findMany({where:{roomId:{in:oldRooms.map(r=>r.id)}},orderBy:{id:'asc'}}))===JSON.stringify(oldBookings);
 const receipt={...plan,appliedAt:new Date().toISOString(),backup:`${backup}/before.json`,publicBase,buildingIds:Object.fromEntries(Object.keys(counts).map(c=>[c,bid(c)])),existingRoomIds:oldRooms.map(r=>r.id),existingRoomsUnchanged:preserved,existingBookingsUnchanged:bookingsPreserved,sourceFiles:Object.fromEntries([...prepared].map(([f,p])=>[f,{bytes:p.bytes.length,sha256:p.sha256}]))};
 await writeFile(`${source}/website-import.json`,JSON.stringify(receipt,null,2));assert.ok(preserved&&bookingsPreserved,'Concurrent change detected; inspect backup');console.log(JSON.stringify({status:'imported',backup,preservedRooms:72,existingRoomsUnchanged:preserved,existingBookingsUnchanged:bookingsPreserved}));
}
main().finally(()=>db.$disconnect()).catch(e=>{console.error(e.message);process.exitCode=1;});
