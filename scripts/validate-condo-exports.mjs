import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const root=path.resolve(process.argv[2] || 'artifacts/condo-models/2026-09-30-v1');
const projects=(await readdir(root,{withFileTypes:true})).filter(d=>d.isDirectory());
const loader=new GLTFLoader();
const results=[];
async function load(file){
  const data=await readFile(file);
  assert.equal(data.readUInt32LE(0),0x46546c67);assert.equal(data.readUInt32LE(4),2);assert.equal(data.readUInt32LE(8),data.length);
  const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
  const names=doc.nodes.map(n=>n.name).filter(Boolean);assert.equal(new Set(names).size,names.length);
  assert.ok(!(doc.extensionsRequired||[]).some(x=>/compression|meshopt|draco/i.test(x)));
  for(const resource of [...doc.buffers||[],...doc.images||[]])assert.ok(!resource.uri||resource.uri.startsWith('data:'));
  const buffer=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  const gltf=await new Promise((resolve,reject)=>loader.parse(buffer,'',resolve,reject));
  gltf.scene.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(gltf.scene);
  assert.ok(!bounds.isEmpty());assert.ok([...bounds.min,...bounds.max].every(Number.isFinite));
  return {scene:gltf.scene,doc,bounds};
}
function dispose(scene){scene.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});}
function roomAncestor(object){for(let o=object;o;o=o.parent)if(/(?:^|_)Room_\d+$/.test(o.name))return o;return null;}
for(const project of projects){
  const folder=path.join(root,project.name);
  const manifest=JSON.parse(await readFile(path.join(folder,'manifests/model_manifest.json'),'utf8'));
  let files=0,rooms=0,raycasts=0;
  for(const entry of manifest.exports){
    const file=path.join(root,entry.file);const {scene,doc,bounds}=await load(file);files++;
    const namedRooms=[];scene.traverse(o=>{if(/(?:^|_)Room_\d+$/.test(o.name))namedRooms.push(o);});
    if(entry.file.includes('/floors/')){
      const heights=new Map();
      for(const room of namedRooms){
        rooms++;
        const box=new THREE.Box3().setFromObject(room),centre=box.getCenter(new THREE.Vector3());
        const ray=new THREE.Raycaster(new THREE.Vector3(centre.x,bounds.max.y+10,centre.z),new THREE.Vector3(0,-1,0));
        const hit=ray.intersectObject(scene,true)[0];assert.ok(hit,`No top-down hit ${entry.file} ${room.name}`);
        assert.equal(roomAncestor(hit.object)?.name,room.name,`Room blocked from above: ${entry.file} ${room.name}`);raycasts++;
        heights.set(room.name,centre.y);
      }
      assert.ok(namedRooms.length>0);
    }
    assert.equal(doc.nodes.filter(n=>n.name).length,new Set(doc.nodes.map(n=>n.name).filter(Boolean)).size);
    dispose(scene);
  }
  const media=JSON.parse(await readFile(path.join(folder,'manifests/room_media.json'),'utf8'));
  for(const item of media){assert.ok((await readFile(path.join(folder,item.path))).length>0);assert.equal(item.room_number,null);}
  results.push({project:manifest.project,files,selectableRoomsAcrossFloorFiles:rooms,topDownRoomRaycasts:raycasts,media:media.length,passed:true});
  console.log(JSON.stringify(results.at(-1)));
}
await writeFile(path.join(root,'threejs-validation.json'),JSON.stringify({checkedAt:new Date().toISOString(),scope:'GLTFLoader load, finite bounds, node uniqueness, self-contained resources, every floor room top-down raycast, media file existence. Database mapping and authenticated website flows are not part of this check.',results},null,2));
