import {readFile,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

const version=path.resolve(process.argv[2] || 'artifacts/condo-models/2026-10-02-v2');
const folder=path.join(version,'the-room-sukhumvit-38');
const manifest=JSON.parse(await readFile(path.join(folder,'manifests/model_manifest.json'),'utf8'));
const loader=new GLTFLoader();
let rays=0,floorCount=0,rooms=0;
const files=[];
const roomAncestor=o=>{for(;o;o=o.parent)if(/^Room_\d+$/.test(o.name))return o;return null;};
for(const entry of manifest.exports){
  const file=path.join(version,entry.file);
  const bytes=await readFile(file);
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  const names=doc.nodes.map(n=>n.name).filter(Boolean);
  assert.equal(new Set(names).size,names.length);
  for(const x of [...doc.buffers||[],...doc.images||[]])assert.ok(!x.uri||x.uri.startsWith('data:'));
  assert.ok(!(doc.extensionsRequired||[]).some(x=>/draco|meshopt/i.test(x)));
  const {scene}=await new Promise((res,rej)=>loader.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',res,rej));
  scene.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(scene);
  assert.ok(!bounds.isEmpty());assert.ok([...bounds.min,...bounds.max].every(Number.isFinite));
  const floorFile=entry.file.includes('/floors/');
  if(floorFile){
    floorCount++;
    const units=[];scene.traverse(o=>{if(/^Room_\d+$/.test(o.name))units.push(o);});
    for(const room of units){
      rooms++;
      const center=new THREE.Box3().setFromObject(room).getCenter(new THREE.Vector3());
      // Sample three interior points, not only the centre.
      for(const dx of [-.5,0,.5]){
        const ray=new THREE.Raycaster(new THREE.Vector3(center.x+dx,bounds.max.y+10,center.z),new THREE.Vector3(0,-1,0));
        const hit=ray.intersectObject(scene,true)[0];
        assert.equal(roomAncestor(hit?.object)?.name,room.name,`${entry.file}: blocked ${room.name} offset ${dx}`);rays++;
      }
    }
  }
  if(entry.file.endsWith('/building_a.glb')){
    const floor=scene.getObjectByName('Floor_10'),neighbor=scene.getObjectByName('Floor_09');
    assert.ok(floor&&neighbor);
    const mesh=[];floor.traverse(o=>{if(o.isMesh)mesh.push(o);});
    const before=mesh.map(o=>o.getWorldPosition(new THREE.Vector3()));
    const fixed=neighbor.getWorldPosition(new THREE.Vector3());
    floor.position.x+=50;scene.updateMatrixWorld(true);
    mesh.forEach((o,i)=>assert.ok(Math.abs(o.getWorldPosition(new THREE.Vector3()).x-before[i].x-50)<1e-4));
    assert.ok(neighbor.getWorldPosition(new THREE.Vector3()).distanceTo(fixed)<1e-5);
    floor.position.x-=50;scene.updateMatrixWorld(true);
    assert.ok(bounds.max.y>80&&bounds.max.y<90,'Expected Y-up approximately 85m tower');
  }
  files.push({file:entry.file,bytes:bytes.length,nodes:names.length,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},passed:true});
  scene.traverse(o=>{o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material]).filter(Boolean))m.dispose();});
}
assert.equal(floorCount,26);
for(const media of JSON.parse(await readFile(path.join(folder,'manifests/room_media.json'),'utf8')))assert.ok((await readFile(path.join(folder,media.path))).length);
const report={checkedAt:new Date().toISOString(),passed:true,files:files.length,floors:floorCount,demonstrationRooms:rooms,topDownRaycasts:rays,scope:'GLTFLoader, self-contained GLBs, finite bounds, Y-up, unique names, three raycasts per room, floor movement and media existence. Live website and verified plans excluded.',exports:files};
await writeFile(path.join(folder,'threejs-validation.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,exports:undefined}));
