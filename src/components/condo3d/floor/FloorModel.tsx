'use client';
import {useGLTF} from '@react-three/drei';
import {useEffect,useMemo} from 'react';
import {type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import type {FloorData,RoomData} from '@/lib/types';
import {money} from '@/lib/format';
export default function FloorModel({floor,room,onRoom,onHover,onFrame}:{floor:FloorData;room?:RoomData;onRoom:(id:string)=>void;onHover:(text:string)=>void;onFrame:(target:[number,number,number],radius:number)=>void}){
 const gltf=useGLTF(floor.modelAsset!.url);const scene=useMemo(()=>{const copy=gltf.scene.clone(true);copy.traverse(o=>{if(o instanceof THREE.Mesh)o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();});return copy;},[gltf.scene]);const bounds=useMemo(()=>new THREE.Box3().setFromObject(scene),[scene]);const size=bounds.getSize(new THREE.Vector3());const center=bounds.getCenter(new THREE.Vector3());const scale=18/Math.max(size.x,size.z,1);const mappings=useMemo(()=>new Map((floor.modelAsset!.mappings||[]).map(m=>[m.nodeName,m])),[floor.modelAsset!.mappings]);
 useEffect(()=>{onFrame([0,size.y*scale/2,0],18);},[onFrame,size.y,scale]);
 useEffect(()=>{scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;let node:THREE.Object3D|null=o;let id:string|null=null;while(node){id=mappings.get(node.name)?.roomId||null;if(id)break;node=node.parent;}const r=floor.rooms.find(r=>r.id===id);if(r)(Array.isArray(o.material)?o.material:[o.material]).forEach((m:THREE.MeshStandardMaterial)=>{m.color.set(({AVAILABLE:'#83a596',RESERVED:'#c7a268',SOLD:'#b67f7b'} as Record<string,string>)[r.status]||'#999');m.emissive.set(room?.id===r.id?'#55432a':'#000');});});},[floor.rooms,room,mappings,scene]);
 useEffect(()=>()=>scene.traverse(o=>{if(o instanceof THREE.Mesh)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}),[scene]);
 function findRoom(e:ThreeEvent<PointerEvent|MouseEvent>){let node:THREE.Object3D|null=e.object;while(node){const id=mappings.get(node.name)?.roomId;if(id)return floor.rooms.find(r=>r.id===id);node=node.parent;}}
 return <group scale={scale} position={[-center.x*scale,-bounds.min.y*scale,-center.z*scale]}><primitive object={scene} onPointerMove={(e:ThreeEvent<PointerEvent>)=>{e.stopPropagation();const r=findRoom(e);onHover(r?`Unit ${r.roomNumber} · ${r.roomType.name} · ${r.roomType.sizeSqm} m² · ${money(r.price)} · ${r.status}`:'');}} onPointerOut={()=>onHover('')} onClick={(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();const r=findRoom(e);if(r)onRoom(r.id);}}/></group>;
}
