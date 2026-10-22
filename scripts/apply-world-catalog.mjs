import fs from 'node:fs/promises';
import {config} from 'dotenv';
import {PrismaClient} from '@prisma/client';
config({path:'.env.local',quiet:true});config({path:'.env',quiet:true});
const db=new PrismaClient();
try{
 const catalog=JSON.parse(await fs.readFile('src/content/residence-catalog.json','utf8'));
 const previous=await db.project.findMany({where:{slug:{in:catalog.map(x=>x.slug)}}});
 if(previous.length!==catalog.length)throw Error('Catalog project mismatch');
 await fs.mkdir('.cache/catalog-backups',{recursive:true});
 const backup=`.cache/catalog-backups/projects-${Date.now()}.json`;
 await fs.writeFile(backup,JSON.stringify(previous,null,2));
 await db.$transaction(catalog.map(({slug,name,country,province,district,address,latitude,longitude,description,amenities,coverImage,gallery,sequence})=>db.project.update({where:{slug},data:{name,country,province,district,address,latitude,longitude,description,amenities,coverImage,gallery,sequence}})));
 console.log('Updated descriptive metadata for',catalog.length,'projects. Backup:',backup);
 console.log('Buildings:',await db.building.count(),'Rooms:',await db.room.count(),'Bookings:',await db.booking.count());
}finally{await db.$disconnect()}
