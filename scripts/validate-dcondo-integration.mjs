import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const folder='artifacts/condo-models/2026-10-10-dcondo-v2/dcondo-rin';
const receipt=JSON.parse(await readFile(`${folder}/website-import.json`,'utf8'));
const get=async url=>{const r=await fetch(`http://127.0.0.1:3000${url}`);assert.equal(r.status,200,url);return r;};
const project=await(await get('/api/projects/nimman-garden-residence')).json();
assert.equal(project.buildings.length,2);assert.equal(project.roomCount,256);
const nodes=new Map();let checkedFiles=0,mappings=0;
for(const [file,expected] of Object.entries(receipt.sourceFiles)) {
  const url=`${receipt.publicBase}/${file}`;
  const bytes=Buffer.from(await(await get(url)).arrayBuffer());
  assert.equal(bytes.length,expected.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256);
  if(file.endsWith('.glb')){const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());nodes.set(url,new Set(doc.nodes.map(n=>n.name)));}
  checkedFiles++;
}
for(const code of ['A','B']) {
  const building=project.buildings.find(b=>b.id===`demo-dcondo-v2-building-${code.toLowerCase()}`);
  assert.ok(building);assert.equal(building.floors.length,8);
  for(const floor of building.floors) {
    assert.equal(floor.rooms.length,16);
    const label=String(floor.floorNumber).padStart(2,'0');
    const fm=building.modelAsset.mappings.filter(m=>m.floorId===floor.id);
    assert.equal(fm.length,1);assert.equal(fm[0].nodeName,`${code}_Floor_${label}`);
    for(const room of floor.rooms) {
      assert.match(room.roomNumber,new RegExp(`^DEMO-${code}-${label}-\\d{2}$`));
      assert.equal(room.roomType.modelAsset.metadata.demonstration,true);
      assert.ok(nodes.has(room.roomType.modelAsset.url));
      assert.equal(room.roomType.gallery.length,7);
      for(const url of room.roomType.gallery)assert.ok(url.startsWith(receipt.publicBase+'/'));
      for(const asset of [building.modelAsset,floor.modelAsset]){
        const rm=asset.mappings.filter(m=>m.roomId===room.id);
        assert.equal(rm.length,1);assert.equal(rm[0].nodeName,`${code}_Room_${label}${room.roomNumber.slice(-2)}`);
      }
    }
  }
  for(const asset of [building.modelAsset,...building.floors.map(f=>f.modelAsset)])for(const m of asset.mappings){
    assert.ok(nodes.get(asset.url)?.has(m.nodeName));assert.notEqual(Boolean(m.floorId),Boolean(m.roomId));mappings++;
  }
}
assert.equal(checkedFiles,27);assert.equal(mappings,528);
const report={checkedAt:new Date().toISOString(),passed:true,buildings:2,floors:16,demonstrationRooms:256,mappings,httpFilesWithMatchingHash:checkedFiles,scope:'Actual public API, building-specific floor/room mappings, HTTP bytes and SHA-256, interior and media links. Browser interaction reported separately.'};
await writeFile(`${folder}/website-integration-validation.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
