import {test,expect} from '@playwright/test';

test('Reflections: six towers, highest floors, demo gallery and interior modes',async({page},testInfo)=>{
 test.setTimeout(240000);const errors:string[]=[],failed:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/models/reflections-keppel-bay/')&&!r.ok())failed.push(`${r.status()} ${r.url()}`);});
 const project=await(await page.request.get('/api/projects/the-straits')).json();
 await page.goto('/projects/the-straits/3d');
 await expect(page.getByText('Demonstration model · sample rooms and prices')).toBeVisible();
 await expect(page.getByLabel('Building',{exact:true}).locator('option:not([value=""])')).toHaveCount(6);
 for(const [code,count] of Object.entries({A:41,B:24,C:41,D:24,E:41,F:24})){
  const building=project.buildings.find((b:{name:string})=>b.name===`Building ${code}`);
  await page.getByLabel('Building',{exact:true}).selectOption(building.id);
  await expect(page.getByRole('heading',{name:`Building ${code}`,exact:true})).toBeVisible();
  await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
  await expect(page.locator('.floor-option')).toHaveCount(count);
  await page.getByRole('button',{name:new RegExp(`${count} Floor ${count}`)}).click();
  await expect(page.getByRole('heading',{name:`Floor ${count}`,exact:true})).toBeVisible();
  await expect(page.locator('.room-option')).toHaveCount(8);
  await expect(page.getByText(`Preparing Floor ${count}…`,{exact:true})).toHaveCount(0,{timeout:60000});
  await page.screenshot({path:`test-results/reflections-${code}-extracted-${testInfo.project.name}.png`,fullPage:true});
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();
  await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
  await page.getByRole('button',{name:new RegExp(`Residence DEMO-${code}-${count}-01`)}).click();
  await expect(page.getByRole('heading',{name:`Unit DEMO-${code}-${count}-01`,exact:true})).toBeVisible();
 }
 await page.screenshot({path:`test-results/reflections-F-plan-${testInfo.project.name}.png`,fullPage:true});
 await page.getByRole('link',{name:'Step inside',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Residence DEMO-F-24-01',exact:true})).toBeVisible();
 const gallery=page.getByRole('region',{name:'Residence gallery'});await expect(gallery.locator('img')).toHaveCount(7);
 for(const img of await gallery.locator('img').all()){await img.scrollIntoViewIfNeeded();await expect.poll(()=>img.evaluate((e:HTMLImageElement)=>e.complete&&e.naturalWidth>0)).toBeTruthy();}
 await page.getByRole('link',{name:'Explore your space',exact:true}).click();
 for(const mode of ['Floor Plan','Walk Mode','360 View','3D View']){
  await page.getByRole('button',{name:mode,exact:true}).click();await expect(page.getByRole('button',{name:mode,exact:true})).toHaveAttribute('aria-pressed','true');
  if(mode==='360 View')await expect(page.getByText('A 360° tour has not been added',{exact:false})).toBeVisible();
  else{await expect(page.locator('canvas')).toBeVisible();await expect(page.getByText(/Preparing room/)).toHaveCount(0,{timeout:60000});if(mode==='Walk Mode')await expect(page.getByRole('button',{name:'Exit walk mode'})).toBeVisible();}
 }
 await page.screenshot({path:`test-results/reflections-interior-${testInfo.project.name}.png`,fullPage:true});
 expect(errors).toEqual([]);expect(failed).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('Reflections: mapped surface picking on tall and short towers',async({page},testInfo)=>{
 test.setTimeout(180000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const project=await(await page.request.get('/api/projects/the-straits')).json();
 await page.goto('/projects/the-straits/3d');const canvas=page.locator('canvas');
 async function pick(key:'floor'|'room'){
  await canvas.scrollIntoViewIfNeeded();
  for(const y of [.5,.55,.45,.6,.4,.65,.35,.7])for(const x of [.5,.55,.45,.6,.4,.65,.35,.7,.3]){
   const box=(await canvas.boundingBox())!,px=box.x+box.width*x,py=box.y+box.height*y;
   if(testInfo.project.name==='mobile')await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
   await page.waitForTimeout(100);if(new URL(page.url()).searchParams.has(key))return;
  }throw new Error(`No mapped ${key} surface found`);
 }
 for(const code of ['A','F']){
  const building=project.buildings.find((b:{name:string})=>b.name===`Building ${code}`);
  await page.getByLabel('Building',{exact:true}).selectOption(building.id);
  await expect(page.getByRole('heading',{name:`Building ${code}`,exact:true})).toBeVisible();await expect(canvas).toBeVisible();
  await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
  await pick('floor');const floorId=new URL(page.url()).searchParams.get('floor');expect(building.floors.some((f:{id:string})=>f.id===floorId)).toBeTruthy();
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
  await pick('room');const roomId=new URL(page.url()).searchParams.get('room');const floor=building.floors.find((f:{id:string})=>f.id===floorId);expect(floor.rooms.some((r:{id:string})=>r.id===roomId)).toBeTruthy();
  await expect(page.getByRole('heading',{name:/^Unit /})).toBeVisible();await page.screenshot({path:`test-results/reflections-${code}-picking-${testInfo.project.name}.png`,fullPage:true});
 }
 expect(errors).toEqual([]);
});
