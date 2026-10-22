import {config} from 'dotenv';
import {PrismaClient} from '@prisma/client';
config({path:'.env.local',quiet:true});config({path:'.env',quiet:true});
const db=new PrismaClient();
try {
 const p=await db.project.findUniqueOrThrow({where:{slug:process.argv[2]||'aoyama-house'},include:{buildings:{include:{floors:{include:{rooms:{include:{roomType:true}}}}}}}});
 console.log(JSON.stringify({id:p.id,slug:p.slug,buildings:p.buildings.map(b=>({id:b.id,name:b.name,floors:b.floors.length,rooms:b.floors.flatMap(f=>f.rooms).length,floorNumbers:b.floors.map(f=>f.floorNumber),sampleRooms:b.floors[0]?.rooms.map(r=>({number:r.roomNumber,type:r.roomType.name,description:r.roomType.description}))}))},null,2));
}finally{await db.$disconnect();}
