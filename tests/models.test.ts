import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseModel,validateMappingTarget} from '../src/lib/models';
test('GLB nodes retain the floor and residence selection hierarchy',()=>{const names=parseModel(readFileSync('public/models/buildings/residence.glb'),'glb');assert.ok(names.includes('Floor_05'));assert.ok(names.includes('Room_0502'));assert.equal(names.filter(n=>/^Floor_\d+$/.test(n)).length,12);assert.equal(names.filter(n=>/^Room_\d+$/.test(n)).length,72);});
test('rejects invalid GLB, duplicate nodes, and external GLTF resource paths',()=>{assert.throws(()=>parseModel(Buffer.from('invalid'),'glb'));assert.throws(()=>parseModel(Buffer.from(JSON.stringify({asset:{version:'2.0'},nodes:[{name:'x'},{name:'x'}]})),'gltf'));for(const uri of ['../../secret','https://evil.invalid/asset.bin'])assert.throws(()=>parseModel(Buffer.from(JSON.stringify({asset:{version:'2.0'},buffers:[{uri}]})),'gltf'));});
test('exactly one mapping target is required',()=>{assert.throws(()=>validateMappingTarget({}));assert.throws(()=>validateMappingTarget({floorId:'f',roomId:'r'}));assert.doesNotThrow(()=>validateMappingTarget({floorId:'f'}));assert.doesNotThrow(()=>validateMappingTarget({roomId:'r'}));});
