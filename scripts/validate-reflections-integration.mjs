import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const folder='artifacts/condo-models/2026-10-11-reflections-v2/reflections-keppel-bay';
const receipt=JSON.parse(await readFile(`${folder}/website-import.json`,'utf8'));
const get=async url=>{const r=await fetch(`http://127.0.0.1:3000${url}`);assert.equal(r.status,200,url);return r;};
const project=await(await get('/api/projects/the-straits')).json();
assert.equal(project.buildings.length,6);assert.equal(project.roomCount,1560);
assert.ok(receipt.existingRoomsUnchanged&&receipt.existingBookingsUnchanged);
const oldIds=new Set(receipt.existingRoomIds),nodes=new Map();let checkedFiles=0,mappings=0,oldCount=0,floors=0;
for(const [file,expected] of Object.entries(receipt.sourceFiles)){
 const url=`${receipt.publicBase}/${file}`,bytes=Buffer.from(await(await get(url)).arrayBuffer());
 assert.equal(bytes.length,expected.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256);
 if(file.endsWith('.glb')){const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());nodes.set(url,new Set(doc.nodes.map(n=>n.name)));}checkedFiles++;
}
for(const [code,count] of Object.entries({A:41,B:24,C:41,D:24,E:41,F:24})){
 const building=project.buildings.find(b=>b.id===receipt.buildingIds[code]);assert.ok(building);assert.equal(building.floors.length,count);
 for(const floor of building.floors){
  floors++;assert.equal(floor.rooms.length,8);const label=String(floor.floorNumber).padStart(2,'0');
  const fm=building.modelAsset.mappings.filter(m=>m.floorId===floor.id);assert.equal(fm.length,1);assert.equal(fm[0].nodeName,`${code}_Floor_${label}`);
  for(const room of floor.rooms){
   if(oldIds.has(room.id)){oldCount++;assert.equal(code,'A');assert.match(room.roomNumber,/^\d{4}$/);}
   else{assert.match(room.roomNumber,new RegExp(`^DEMO-${code}-${label}-\\d{2}$`));assert.equal(room.roomType.modelAsset.metadata.demonstration,true);assert.ok(nodes.has(room.roomType.modelAsset.url));assert.equal(room.roomType.gallery.length,7);for(const url of room.roomType.gallery)assert.ok(url.startsWith(receipt.publicBase+'/'));}
   for(const asset of [building.modelAsset,floor.modelAsset]){const rm=asset.mappings.filter(m=>m.roomId===room.id);assert.equal(rm.length,1);assert.equal(rm[0].nodeName,`${code}_Room_${label}${room.roomNumber.slice(-2)}`);}
  }
 }
 for(const asset of [building.modelAsset,...building.floors.map(f=>f.modelAsset)])for(const m of asset.mappings){assert.ok(nodes.get(asset.url)?.has(m.nodeName));assert.notEqual(Boolean(m.floorId),Boolean(m.roomId));mappings++;}
}
assert.equal(checkedFiles,210);assert.equal(mappings,3315);assert.equal(oldCount,72);assert.equal(floors,195);
const report={checkedAt:new Date().toISOString(),passed:true,buildings:6,floors,demonstrationRooms:1560,preservedRooms:oldCount,mappings,httpFilesWithMatchingHash:checkedFiles,scope:'Public API, building/floor/room mapping identity, HTTP SHA-256, interior and media links. Browser interaction reported separately.'};
await writeFile(`${folder}/website-integration-validation.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
