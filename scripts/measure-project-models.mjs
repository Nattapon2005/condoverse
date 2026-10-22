import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const label=process.argv[2]||new Date().toISOString().replace(/[:.]/g,'-');
assert.match(label,/^[a-zA-Z0-9_-]+$/);
const slugs=process.argv.slice(3);
const projects=slugs.length?slugs:['the-sky-vertex-sukhumvit','nimman-garden-residence','the-straits','aoyama-house','seoul-garden'];
const output=`artifacts/performance-models-2026-10-11/${label}`;
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
try{
 for(const slug of projects){
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   const s={active:false,last:0,draws:0,frames:[],calls:[]};window.__modelPerf=s;
   for(const ctor of [WebGLRenderingContext,WebGL2RenderingContext]){
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
     if(!Object.prototype.hasOwnProperty.call(ctor.prototype,name))continue;
     const original=ctor.prototype[name];
     ctor.prototype[name]=function(...args){if(s.active)s.draws++;return original.apply(this,args);};
    }
   }
   const frame=t=>{if(s.active){if(s.last){s.frames.push(t-s.last);s.calls.push(s.draws);}s.last=t;s.draws=0;}else s.last=0;requestAnimationFrame(frame);};
   requestAnimationFrame(frame);
  });
  const response=await page.request.get(`http://127.0.0.1:3000/api/projects/${slug}`);
  assert.equal(response.status(),200);const project=await response.json();
  const ready=async()=>{
   await page.locator('canvas').waitFor();
   await page.getByText('Loading residence…',{exact:true}).waitFor({state:'hidden',timeout:90000});
   await page.waitForTimeout(1200);
  };
  const sample=async name=>{
   await page.locator('canvas').scrollIntoViewIfNeeded();
   const box=await page.locator('canvas').boundingBox();assert.ok(box);
   await page.evaluate(()=>{const s=window.__modelPerf;s.frames=[];s.calls=[];s.draws=0;s.last=0;s.active=true;});
   await page.mouse.move(box.x+box.width*.65,box.y+box.height*.56);await page.mouse.down();
   for(let i=0;i<32;i++){await page.mouse.move(box.x+box.width*(.65+.12*Math.sin(i/6)),box.y+box.height*(.56+.045*Math.cos(i/6)));await page.waitForTimeout(50);}
   await page.mouse.up();
   return page.evaluate(name=>{
    const s=window.__modelPerf;s.active=false;
    const mean=a=>a.reduce((x,y)=>x+y,0)/(a.length||1),pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))]||0;
    const active=s.calls.filter(n=>n>0);
    return {name,sampledFrames:s.frames.length,activeFrames:active.length,averageFrameMs:mean(s.frames),p95FrameMs:pct(s.frames,.95),averageDrawCallsOnActiveFrames:mean(active),p95DrawCallsOnActiveFrames:pct(active,.95),maxDrawCalls:Math.max(0,...s.calls)};
   },name);
  };
  const started=Date.now();await page.goto(`http://127.0.0.1:3000/projects/${slug}/3d`);await ready();
  const initialReadyMsIncludingSettle=Date.now()-started,views=[];
  if(project.overview)views.push(await sample('project-overview'));
  const building=project.buildings[0];await page.getByLabel('Building',{exact:true}).selectOption(building.id);await ready();
  views.push(await sample('building'));
  const floor=building.floors.find(f=>f.floorNumber===5)||building.floors[0];
  await page.getByRole('button',{name:new RegExp(`^0?${floor.floorNumber} ${floor.name}`)}).click();
  await page.getByRole('heading',{name:floor.name,exact:true}).waitFor();
  await page.getByText(`Preparing ${floor.name}…`,{exact:true}).waitFor({state:'hidden',timeout:90000});await page.waitForTimeout(1200);
  views.push(await sample('extracted-floor'));
  await page.screenshot({path:`${output}/${slug}.png`,fullPage:true});
  const result={slug,name:project.name,building:building.name,floor:floor.name,initialReadyMsIncludingSettle,views,errors};
  results.push(result);await writeFile(`${output}/${slug}.json`,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify(result));
  assert.equal(errors.length,0);await context.close();
 }
 await writeFile(`${output}/summary.json`,JSON.stringify({measuredAt:new Date().toISOString(),environment:'Headless Chrome 1440x1000, local Next dev, fresh browser context per project. rAF includes sampling overhead and is not physical-device FPS. Compare only equivalent runs on this machine.',results},null,2),{flag:'wx'});
}finally{await browser.close();}
