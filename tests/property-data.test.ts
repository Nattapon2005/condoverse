import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { entitySchemas } from "../src/lib/admin";
import { saveAdminRecord, removeAdminRecord } from "../src/lib/admin-mutations";
import { propertyIdentity } from "../src/lib/property-identity";
import { projectQuality } from "../src/lib/property-details";
import { publicProject } from "../src/lib/projects";
import { createBooking, changeBooking } from "../src/lib/bookings";
const base = { name:"Identity fixture",slug:"identity-fixture",description:"Test",address:"1",country:"ประเทศไทย",province:"กรุงเทพมหานคร",district:"พระนคร",subdistrict:"พระบรมมหาราชวัง",postalCode:"10200",latitude:13.75,longitude:100.5,startingPrice:1000000,coverImage:"/images/residence.jpg",status:"ACTIVE",published:false };
test("identity canonicalizes Thai and English location names",()=>{
  assert.equal(propertyIdentity(base).duplicateKey,propertyIdentity({...base,name:" IDENTITY   FIXTURE ",country:"Thailand",province:"Bangkok",district:"Phra Nakhon",subdistrict:"Phra Borom Maha Ratchawang"}).duplicateKey);
  assert.deepEqual(propertyIdentity(base).countryCode,"TH");
  assert.equal(propertyIdentity(base).subdistrictCode,"100101");
});
test("rental validation, unknown numbers and opt-in contacts",()=>{
  assert.equal(entitySchemas.projects.safeParse({...base,listingType:"RENT"}).success,false);
  const data=entitySchemas.projects.parse({...base,listingType:"RENT",rentalPrice:15000,totalUnits:"",depositMonths:0});
  assert.equal(data.totalUnits,null);assert.equal(data.depositMonths,0);
  assert.equal(entitySchemas.projects.safeParse({...base,totalUnits:-1}).success,false);
  const visible=publicProject({...base,contactPhone:"secret",contactEmail:"public@example.invalid",publicContactFields:["contactEmail"]});
  assert.equal("contactPhone" in visible,false);assert.equal(visible.contactEmail,"public@example.invalid");
  assert.ok(projectQuality(base).missing.includes("ผู้พัฒนา"));
});
test("audited edits, duplicates, verification and rental reservations persist atomically",async()=>{
  const suffix=randomUUID(), actor={name:"Property test",id:`test-${suffix}`};
  const data=entitySchemas.projects.parse({...base,name:`Fixture ${suffix}`,slug:`fixture-${suffix}`,developer:"Developer",totalUnits:20,listingType:"BOTH",rentalPrice:16000,contactEmail:"private@example.invalid",publicContactFields:[]});
  const project=await saveAdminRecord("projects",data,actor,undefined,{verifyNow:true,changeReason:"Verified fixture"});
  let roomId:string|undefined, floorId:string|undefined, buildingId:string|undefined, typeId:string|undefined, userId:string|undefined;
  try {
    const saved=await db.project.findUniqueOrThrow({where:{id:project.id}});
    assert.ok(saved.lastVerifiedAt);assert.equal(saved.countryCode,"TH");
    await assert.rejects(()=>saveAdminRecord("projects",{...data,slug:`duplicate-${suffix}`},actor));
    assert.equal(await db.auditLog.count({where:{actorId:actor.id,action:"CREATE"}}),1);
    await saveAdminRecord("projects",{...data,developer:"Updated",published:true},actor,project.id,{changeReason:"Update developer"});
    assert.equal((await db.project.findUniqueOrThrow({where:{id:project.id}})).lastVerifiedAt,null);
    const log=await db.auditLog.findFirstOrThrow({where:{recordId:project.id,action:"UPDATE"}});
    assert.equal((log.before as {developer:string}).developer,"Developer");assert.equal((log.after as {developer:string}).developer,"Updated");
    const building=await db.building.create({data:{projectId:project.id,name:"B",slug:"b",description:"",floorCount:1}});buildingId=building.id;
    const floor=await db.floor.create({data:{buildingId,name:"F1",floorNumber:1}});floorId=floor.id;
    const type=await db.roomType.create({data:{name:"Fixture",description:"",bedrooms:1,bathrooms:1,sizeSqm:30}});typeId=type.id;
    const room=await db.room.create({data:{floorId,roomTypeId:type.id,roomNumber:"1",price:1000000,listingType:"RENT",rentalPrice:16000,direction:"East",viewDescription:"City"}});roomId=room.id;
    const user=await db.user.create({data:{name:"Test renter",email:`renter-${suffix}@example.invalid`,passwordHash:"not-a-login"}});userId=user.id;
    await assert.rejects(()=>createBooking(user.id,room.id,"0800000000",undefined,"SALE"));
    const booking=await createBooking(user.id,room.id,"0800000000",undefined,"RENT");
    assert.equal(Number(booking.price),16000);assert.equal(booking.transactionType,"RENT");
    await changeBooking(booking.id,"CANCELLED",user.id);
    assert.equal((await db.room.findUniqueOrThrow({where:{id:room.id}})).status,"AVAILABLE");
    await removeAdminRecord("projects",project.id,actor,"End fixture");
    assert.ok(await db.auditLog.findFirst({where:{recordId:project.id,action:"ARCHIVE"}}));
  } finally {
    if(roomId) { const bookings=await db.booking.findMany({where:{roomId},select:{id:true}});await db.auditLog.deleteMany({where:{recordId:{in:[roomId,...bookings.map(b=>b.id)]}}});await db.booking.deleteMany({where:{roomId}});await db.room.delete({where:{id:roomId}}); }
    if(floorId)await db.floor.delete({where:{id:floorId}});if(buildingId)await db.building.delete({where:{id:buildingId}});if(typeId)await db.roomType.delete({where:{id:typeId}});if(userId)await db.user.delete({where:{id:userId}});
    await db.project.delete({where:{id:project.id}});await db.auditLog.deleteMany({where:{actorId:actor.id}});
  }
});
after(()=>db.$disconnect());
