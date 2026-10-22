import "dotenv/config";
import { db } from "../src/lib/db";
import { propertyIdentity } from "../src/lib/property-identity";
import { audit } from "../src/lib/audit";
async function main() {
  const projects = await db.project.findMany({orderBy:{createdAt:"asc"}});
  let updated=0,duplicates=0;
  for (const project of projects) {
    const identity = propertyIdentity(project);
    const existing = await db.project.findUnique({where:{duplicateKey:identity.duplicateKey},select:{id:true}});
    if (existing && existing.id !== project.id) { duplicates++; continue; }
    if (Object.entries(identity).every(([key,value]) => project[key as keyof typeof project] === value)) continue;
    await db.$transaction(async tx => { await tx.project.update({where:{id:project.id},data:identity}); await audit(tx,{name:"Identity backfill"},"projects",project.id,"BACKFILL_CODES",null,identity); });
    updated++;
  }
  const submissions=await db.condoSubmission.findMany({where:{status:{not:"REJECTED"}},orderBy:{createdAt:"asc"}});
  for (const submission of submissions) {
    const identity=propertyIdentity(submission);
    const existing=await db.condoSubmission.findUnique({where:{duplicateKey:identity.duplicateKey},select:{id:true}});
    if(existing&&existing.id!==submission.id) continue;
    if(Object.entries(identity).every(([key,value])=>submission[key as keyof typeof submission]===value)) continue;
    await db.$transaction(async tx=>{await tx.condoSubmission.update({where:{id:submission.id},data:identity});await audit(tx,{name:"Identity backfill"},"submissions",submission.id,"BACKFILL_CODES",null,identity);});
  }
  console.log(JSON.stringify({updatedProjects:updated,existingDuplicateProjects:duplicates}));
}
main().finally(()=>db.$disconnect());
