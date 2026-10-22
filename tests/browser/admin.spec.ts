import 'dotenv/config';
import {test,expect,type Page} from '@playwright/test';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
test.use({trace:'off'});
async function signIn(page:Page,admin:boolean){await page.goto(`/login?callbackUrl=${admin?'/admin':'/dashboard'}`);await page.getByLabel('Email address').fill(admin?process.env.SEED_ADMIN_EMAIL!:process.env.SEED_USER_EMAIL!);await page.getByLabel('Password',{exact:true}).fill(admin?process.env.SEED_ADMIN_PASSWORD!:process.env.SEED_USER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(`http://localhost:3000/${admin?'admin':'my-space'}`);const session=await page.request.get('/api/auth/session').then(r=>r.json());expect(session.user.email).toBe(admin?process.env.SEED_ADMIN_EMAIL:process.env.SEED_USER_EMAIL);}
test('Admin creates, maps and publishes a property; customer reserves; admin approves',async({page},testInfo)=>{
 test.skip(testInfo.project.name==='mobile','Full mutation journey runs once on desktop; mobile coverage uses customer flows.');test.setTimeout(180000);
 const db=new PrismaClient();const slug=`test-browser-${randomUUID()}`;let projectId:string|undefined;let assetId:string|undefined;let roomId:string|undefined;let buildingId:string|undefined;let floorId:string|undefined;
 try{
 await signIn(page,true);await page.getByRole('link',{name:'Projects',exact:true}).click();await page.getByRole('button',{name:'Add project',exact:true}).click();const dialog=page.getByRole('dialog');
 for(const [label,value] of [['Project name','Browser Test Residence'],['URL slug',slug],['Description','A browser verification fixture'],['Address','Test address']])await dialog.getByLabel(label,{exact:false}).fill(value);
 await dialog.getByLabel('ประเทศ').selectOption('ประเทศไทย');
 await dialog.getByLabel('จังหวัด').selectOption('กรุงเทพมหานคร');
 await dialog.getByLabel('เขต / อำเภอ').selectOption('พระนคร');
 await dialog.getByLabel('แขวง / ตำบล').selectOption('พระบรมมหาราชวัง');
 await dialog.getByLabel('Latitude', {exact:false}).fill('13.7563');
 await dialog.getByLabel('Longitude', {exact:false}).fill('100.5018');
 await dialog.getByLabel('Image sequence configuration').fill('null');await dialog.getByRole('button',{name:'Create record'}).click();await expect(dialog).not.toBeVisible();
 const project=await db.project.findUniqueOrThrow({where:{slug}});projectId=project.id;
 // Upload a real GLB with custom node names, using the same authenticated browser session.
 const buffer=readFileSync('public/models/buildings/residence.glb');const oldLength=buffer.readUInt32LE(12);const json=JSON.parse(buffer.subarray(20,20+oldLength).toString('utf8'));for(const node of json.nodes){if(node.name==='Floor_01')node.name='Level_Custom';if(node.name==='Room_0101')node.name='Suite_Custom';}const body=Buffer.from(JSON.stringify(json));const jsonLength=Math.ceil(body.length/4)*4;const bin=buffer.subarray(20+oldLength);const glb=Buffer.alloc(20+jsonLength+bin.length,32);buffer.copy(glb,0,0,20);glb.writeUInt32LE(glb.length,8);glb.writeUInt32LE(jsonLength,12);body.copy(glb,20);bin.copy(glb,20+jsonLength);
 let response=await page.request.post('/api/admin/upload',{multipart:{file:{name:'custom-building.glb',mimeType:'model/gltf-binary',buffer:glb},projectId}});expect(response.status()).toBe(201);const asset=await response.json();assetId=asset.id;expect(asset.metadata.nodes).toContain('Level_Custom');
 async function create(entity:string,data:unknown){const r=await page.request.post(`/api/admin/${entity}`,{data});expect(r.status(),await r.text()).toBe(201);return r.json();}
 const building=await create('buildings',{projectId,name:'Custom Building',slug:'custom',description:'Test import',floorCount:1,modelAssetId:assetId,status:'ACTIVE'});buildingId=building.id;
 const floor=await create('floors',{buildingId,name:'Floor 01',floorNumber:1,modelAssetId:null});floorId=floor.id;
 const room=await create('rooms',{floorId,roomTypeId:'type-0',roomNumber:'0101',price:3200000,status:'AVAILABLE',direction:'East',viewDescription:'Test garden view',published:true});roomId=room.id;
 await page.goto('/admin/mappings');await page.getByRole('button',{name:'Add mapping'}).click();await page.getByLabel('Model asset').selectOption(String(assetId));await page.getByLabel('GLB scene node').selectOption('Level_Custom');await page.getByLabel('Map to floor').selectOption(String(floorId));await page.getByRole('button',{name:'Create record'}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
 await create('mappings',{assetId,nodeName:'Suite_Custom',floorId:null,roomId});
 response=await page.request.patch('/api/admin/projects',{data:{...project,published:true}});expect(response.status()).toBe(200);
 const projects=await page.request.get('/api/projects').then(r=>r.json());expect(projects.find((p:{id:string})=>p.id===projectId).availableRoomCount).toBe(1);
 await page.goto(`/projects/${slug}/3d`);await page.getByRole('button',{name:/01 Floor 01/}).click();await page.getByRole('button',{name:/Unit 0101/}).click();await expect(page.getByRole('link',{name:'Step inside'})).toBeVisible();await page.screenshot({path:'test-results/custom-model-mapping.png'});
 await signIn(page,false);await page.goto(`/rooms/${roomId}`);await page.getByRole('link',{name:'Reserve this residence'}).click();await page.getByLabel('Contact number').fill('0000000000');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Confirm reservation request'}).click();await expect(page).toHaveURL(/bookings\?confirmed=/);await expect(page.getByRole('status')).toContainText('received');
 const booking=await db.booking.findUniqueOrThrow({where:{activeRoomId:roomId},include:{user:true}});expect(booking.status).toBe('PENDING');expect(booking.user.email).toBe(process.env.SEED_USER_EMAIL);
 await signIn(page,true);await page.goto('/admin/bookings');await page.getByRole('textbox',{name:'Search Reservations'}).fill('Browser Test Residence');await page.getByRole('button',{name:'Approve',exact:true}).click();await expect(page.locator('tbody')).toContainText('Approved');expect((await db.room.findUniqueOrThrow({where:{id:roomId}})).status).toBe('RESERVED');
 await page.screenshot({path:'test-results/admin-reservations.png'});
 }finally{if(roomId){await db.booking.deleteMany({where:{roomId}});await db.room.delete({where:{id:roomId}});}if(floorId)await db.floor.delete({where:{id:floorId}});if(buildingId)await db.building.delete({where:{id:buildingId}});if(assetId)await db.asset.delete({where:{id:assetId}});if(projectId)await db.project.delete({where:{id:projectId}});await db.$disconnect();}
});
