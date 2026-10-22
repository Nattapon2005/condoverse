import fs from 'node:fs/promises';
import sharp from 'sharp';
const definitions=[
 ['the-sky-vertex-sukhumvit','The Room Sukhumvit 38','Thailand','Bangkok','Khlong Toei','Soi Sukhumvit 38, Phra Khanong',13.716981,100.5799881,'lh','https://www.lh.co.th/th/the-room/the-room-sukhumvit-38','Land & Houses',[3,0,2,12],'A quiet residential retreat in Bangkok, with landscaped spaces and a rooftop perspective on the city.',['Swimming pool','Garden','Fitness']],
 ['nimman-garden-residence','dcondo rin','Thailand','Chiang Mai','Fa Ham','Fa Ham, Mueang Chiang Mai',18.808083,99.0140075,'dcondo','https://www.sansiri.com/en/condominium/dcondo-rin-chiangmai','Sansiri',[0,10,11,12],'Contemporary residences in Chiang Mai, with northern Thai architectural influences, landscaped gardens and shared spaces.',['Swimming pool','Garden','Fitness']],
 ['the-straits','Reflections at Keppel Bay','Singapore','Singapore','Keppel Bay','Keppel Bay View',1.26682,103.810698,'reflections','https://www.keppel.com/realestate/sg/Live/Reflections-at-Keppel-Bay','Keppel · Hufton+Crow',[0,20,21,20],'Sculptural waterfront residences designed by Daniel Libeskind, overlooking Keppel Bay and its landscaped waterfront.',['Swimming pool','Clubhouse','Waterfront promenade']],
 ['aoyama-house','Toranomon Hills Residential Tower','Japan','Tokyo','Minato','1-1-1 Atago, Minato-ku',35.66601,139.748619,'toranomon','https://www.mori.co.jp/en/projects/toranomonhills/residential-tower/','Mori Building',[5,6,7,7],'A residential tower in central Tokyo, combining city views, art-filled shared spaces and a range of resident services.',['Spa','Pool','Concierge']],
 ['seoul-garden','ACRO Seoul Forest','South Korea','Seoul','Seongdong-gu','83-21 Wangsimni-ro, Seongdong-gu',37.54443,127.04384,'acro','https://junglim.com/en/acro-seoul-forest/','JUNGLIM Architecture',[3,4,5,6],'A residential development beside Seoul Forest, where sculptural towers meet parkland and the cultural life of Seongsu.',['Seoul Forest setting','Public plaza','Cultural spaces']]
];
await fs.mkdir('src/content',{recursive:true});
let previous=[];try{previous=JSON.parse(await fs.readFile('src/content/residence-catalog.json','utf8'))}catch{}
const catalog=[];
for(const [slug,name,country,province,district,address,latitude,longitude,key,reference,credit,ids,description,amenities] of definitions){
 const assetRoot=key==='lh'?'/images/seoul-cinematic':`/images/residences/${key}`;
 const output=`public${assetRoot}`;await fs.mkdir(output,{recursive:true});
 let urls;try{urls=key==='lh'?JSON.parse(await fs.readFile('.cache/lh-images/urls.json','utf8')):JSON.parse(await fs.readFile(`.cache/catalog/${key}-images.json`,'utf8')).map(x=>x.url)}catch{urls=[];for(const source of previous.find(x=>x.slug===slug)?.sources||[])urls[source.id]=source.url;}
 if(key==='reflections'){urls[20]='https://kll-delivery.sitecorecontenthub.cloud/api/public/content/236fc7ca45944588b19361011d51fac8?v=77ca6ed5';urls[21]='https://kll-delivery.sitecorecontenthub.cloud/api/public/content/c83484b8e136481fa19f94a8724db437?v=72b70cfe';}
 const files=[];
 for(const id of ids){const file=key==='lh'?`.cache/lh-images/${id}.jpg`:`.cache/catalog/${key}/${id}.jpg`;await fs.mkdir(file.slice(0,file.lastIndexOf('/')),{recursive:true});try{await fs.access(file)}catch{const r=await fetch(urls[id],{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error(`${key}: ${r.status}`);await fs.writeFile(file,Buffer.from(await r.arrayBuffer()));}files.push(file);}
 await sharp(files[0]).resize(1920,1080,{fit:'cover'}).webp({quality:85}).toFile(`${output}/cover.webp`);
 await sharp(files[3]).resize(1100,1250,{fit:'cover'}).webp({quality:85}).toFile(`${output}/living.webp`);
 for(let i=0;i<files.length;i++)await sharp(files[i]).resize(1600,1100,{fit:'cover'}).webp({quality:83}).toFile(`${output}/gallery-${i}.webp`);
 const coordinateSource=key==='acro'?'https://mapcarta.com/W671194791':key==='toranomon'?'https://www.scraperbase.com/Japan/Tokyo/Toranomon_Hills_Residential_Tower':reference;
 catalog.push({slug,name,country,province,district,address,latitude,longitude,description,amenities,reference,coordinateSource,credit,assetRoot,coverImage:`${assetRoot}/cover.webp`,gallery:[`${assetRoot}/cover.webp`,`${assetRoot}/living.webp`],sources:ids.map(id=>({id,url:urls[id]})),sequence:{pattern:`${assetRoot}/desktop/{frame}.webp`,frameCount:192,mobilePattern:`${assetRoot}/mobile/{frame}.webp`,mobileFrameCount:192,fps:60}});

 for(const [variant,w,h] of [['desktop',1600,900],['mobile',720,1080]]){
  await fs.mkdir(`${output}/${variant}`,{recursive:true});
  const inputs=await Promise.all(files.slice(0,3).map(f=>sharp(f).resize(w*2,h*2,{fit:'cover'}).toBuffer()));
  const shot=async(index,p)=>{const width=Math.round(w*2/(1+p*.17)),height=Math.round(h*2/(1+p*.17));return sharp(inputs[index]).extract({left:Math.round((w*2-width)*.5),top:Math.round((h*2-height)*.35),width,height}).resize(w,h).toBuffer()};
  for(let f=0;f<192;f++){const p=f/191,scene=p<.48?0:p<.82?1:2,local=scene===0?p/.48:scene===1?(p-.48)/.34:(p-.82)/.18;let result=sharp(await shot(scene,local));const blend=p>=.36&&p<.48?(p-.36)/.12:p>=.7&&p<.82?(p-.7)/.12:0;if(blend>0)result=result.composite([{input:await sharp(await shot(scene+1,0)).ensureAlpha(blend).png().toBuffer()}]);await result.webp({quality:73}).toFile(`${output}/${variant}/${String(f+1).padStart(4,'0')}.webp`);}
  console.log(`${name}: ${variant} 192 frames`);
 }
}
await fs.writeFile('src/content/residence-catalog.json',JSON.stringify(catalog,null,2));
await fs.writeFile('public/images/residences-sources.json',JSON.stringify(catalog,null,2));
await fs.writeFile('public/RESIDENCE-CREDITS.md','\n## International architectural collection\n'+catalog.map(p=>`- ${p.name}: ${p.reference}. Credit: ${p.credit}. Coordinates: ${p.coordinateSource}. Source image URLs: /images/residences-sources.json. Photographic pan/zoom sequences; models and inventory are demonstrations.`).join('\n')+'\n');
