import {test,expect} from '@playwright/test';
test('Earth marker preview opens a project, then building, floor, room and all room modes',async({page},testInfo)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await expect(page.getByRole('heading',{name:/A world of/})).toBeVisible();
 const marker=page.getByRole('button',{name:'Explore Reflections at Keppel Bay, Singapore'});
 await expect(marker).toBeVisible({timeout:45000});
 if(testInfo.project.name==='mobile')await marker.tap();else await marker.hover();
 const preview=page.getByRole('complementary',{name:'Reflections at Keppel Bay preview'});await expect(preview).toBeVisible();await expect(preview).toContainText('sample rooms');await expect(preview).toContainText('Demo price ฿');
 if(testInfo.project.name==='desktop')await preview.hover();
 await page.screenshot({path:`test-results/earth-${testInfo.project.name}.png`});
 await preview.getByRole('link',{name:'View Project'}).click();await expect(page).toHaveURL(/projects\/the-straits$/);
 await page.getByRole('link',{name:'Explore building in 3D'}).click();
 await expect(page.getByRole('heading',{name:'Reflections at Keppel Bay',exact:true})).toBeVisible();
 await page.getByLabel('Buildings',{exact:true}).getByRole('button',{name:/Building A/}).click();
 await expect(page.getByRole('heading',{name:'Building A',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/05 Floor 05/}).click();
 await expect(page.getByRole('heading',{name:'Floor 05',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Residence 0501/}).click();
 await page.getByRole('link',{name:'Step inside'}).click();
 await expect(page.getByRole('heading',{name:'Residence 0501',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Explore your space'}).click();
  for(const mode of ['Floor Plan','Walk Mode','360 View','3D View']){await page.getByRole('button',{name:mode,exact:true}).click();await expect(page.getByRole('button',{name:mode,exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.locator('canvas:visible')).toHaveCount(1);if(mode==='3D View'||mode==='Floor Plan')await expect(page.getByRole('button',{name:'Living Room',exact:true})).toBeVisible();if(mode==='360 View')await expect(page.getByRole('button',{name:'Bedroom',exact:true})).toBeVisible();if(mode==='Walk Mode')await expect(page.getByRole('button',{name:'Exit walk mode'})).toBeVisible();}
 await page.screenshot({path:`test-results/room-${testInfo.project.name}.png`});
 expect(errors).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
test('Discovery filters, account gating, and responsive layout',async({page})=>{
 await page.goto('/explore');await page.getByLabel('Location',{exact:true}).selectOption('Bangkok');await page.getByRole('button',{name:'Apply'}).click();await expect(page.locator('.project-card')).toHaveCount(1);
 await page.goto('/dashboard');await expect(page).toHaveURL(/login/);await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
 await page.goto('/admin');await expect(page).toHaveURL(/login/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
