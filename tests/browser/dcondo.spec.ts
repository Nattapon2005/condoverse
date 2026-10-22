import {test,expect} from '@playwright/test';

test('dcondo: both buildings, extracted floors, plans, room gallery and interior modes',async({page},testInfo)=>{
  test.setTimeout(180000);
  const errors:string[]=[],failed:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().includes('/models/dcondo-rin/')&&!r.ok())failed.push(`${r.status()} ${r.url()}`);});
  await page.goto('/projects/nimman-garden-residence/3d');
  await expect(page.getByText('Demonstration model · sample rooms and prices')).toBeVisible();
  await expect(page.getByLabel('Building',{exact:true}).locator('option:not([value=""])')).toHaveCount(2);
  for(const code of ['A','B']) {
    await page.getByLabel('Building',{exact:true}).selectOption(`demo-dcondo-v2-building-${code.toLowerCase()}`);
    await expect(page.getByRole('heading',{name:`Building ${code}`,exact:true})).toBeVisible();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
    await expect(page.locator('.floor-option')).toHaveCount(8);
    await page.getByRole('button',{name:/05 Floor 05/}).click();
    await expect(page.getByRole('heading',{name:'Floor 05',exact:true})).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`floor=demo-dcondo-v2-${code.toLowerCase()}-floor-05`));
    await expect(page.locator('.room-option')).toHaveCount(16);
    await expect(page.getByText('Preparing Floor 05…',{exact:true})).toHaveCount(0);
    await page.screenshot({path:`test-results/dcondo-${code}-extracted-${testInfo.project.name}.png`,fullPage:true});
    await page.getByRole('button',{name:'Floor plan',exact:true}).click();
    await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
    await page.getByRole('button',{name:new RegExp(`Residence DEMO-${code}-05-01`)}).click();
    await expect(page.getByRole('heading',{name:`Unit DEMO-${code}-05-01`,exact:true})).toBeVisible();
    await page.screenshot({path:`test-results/dcondo-${code}-plan-${testInfo.project.name}.png`,fullPage:true});
    if(code==='A')continue;
    await page.getByRole('link',{name:'Step inside',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Residence DEMO-B-05-01',exact:true})).toBeVisible();
    const gallery=page.getByRole('region',{name:'Residence gallery'});
    await expect(gallery.locator('img')).toHaveCount(7);
    for(const img of await gallery.locator('img').all()){
      await img.scrollIntoViewIfNeeded();
      await expect.poll(()=>img.evaluate((e:HTMLImageElement)=>e.complete&&e.naturalWidth>0)).toBeTruthy();
    }
    await page.getByRole('link',{name:'Explore your space',exact:true}).click();
    for(const mode of ['Floor Plan','Walk Mode','360 View','3D View']){
      await page.getByRole('button',{name:mode,exact:true}).click();
      await expect(page.getByRole('button',{name:mode,exact:true})).toHaveAttribute('aria-pressed','true');
      if(mode==='360 View')await expect(page.getByText('A 360° tour has not been added',{exact:false})).toBeVisible();
      else{
        await expect(page.locator('canvas')).toBeVisible();
        await expect(page.getByText(/Preparing room/)).toHaveCount(0,{timeout:60000});
        if(mode==='Walk Mode')await expect(page.getByRole('button',{name:'Exit walk mode'})).toBeVisible();
      }
    }
    await page.screenshot({path:`test-results/dcondo-interior-${testInfo.project.name}.png`,fullPage:true});
  }
  expect(errors).toEqual([]);expect(failed).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('dcondo: click mapped floor and room surfaces in both buildings',async({page},testInfo)=>{
  test.setTimeout(180000);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/projects/nimman-garden-residence/3d');
  const canvas=page.locator('canvas');
  async function pick(key:'floor'|'room'){
    await canvas.scrollIntoViewIfNeeded();
    for(const y of [.5,.55,.45,.6,.4,.65,.35,.7])for(const x of [.5,.55,.45,.6,.4,.65,.35,.7,.3]){
      // A building switch mounts a new Canvas, whose layout can settle after
      // the heading updates. Never reuse the previous canvas's screen bounds.
      const box=(await canvas.boundingBox())!;
      const px=box.x+box.width*x,py=box.y+box.height*y;
      if(testInfo.project.name==='mobile')await page.touchscreen.tap(px,py);
      else await page.mouse.click(px,py);
      await page.waitForTimeout(100);
      if(new URL(page.url()).searchParams.has(key))return;
    }
    throw new Error(`No mapped ${key} surface found`);
  }
  for(const code of ['A','B']){
    await page.getByLabel('Building',{exact:true}).selectOption(`demo-dcondo-v2-building-${code.toLowerCase()}`);
    await expect(page.getByRole('heading',{name:`Building ${code}`,exact:true})).toBeVisible();
    await expect(canvas).toBeVisible();
    await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
    await pick('floor');
    await expect(page).toHaveURL(new RegExp(`floor=demo-dcondo-v2-${code.toLowerCase()}-floor-`));
    await page.getByRole('button',{name:'Floor plan',exact:true}).click();
    await expect(page.getByText('Loading residence…',{exact:true})).toHaveCount(0,{timeout:60000});
    await pick('room');
    await expect(page.getByRole('heading',{name:new RegExp(`^Unit DEMO-${code}-`)})).toBeVisible();
    await page.screenshot({path:`test-results/dcondo-${code}-picking-${testInfo.project.name}.png`,fullPage:true});
  }
  expect(errors).toEqual([]);
});
