const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const dir='.site-dist',origin='https://hush.test',issues=[];
 try{
 const ctx=await browser.newContext({reducedMotion:'reduce'});
 await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin){issues.push(u.origin);return r.abort()}
   const file=path.join(dir,u.pathname.replace(/\/$/,'/index.html'));
   if(!fs.existsSync(file)){issues.push(file);return r.abort()}
   return r.fulfill({path:file});
 });
 const pages=fs.readdirSync(dir,{recursive:true}).filter(p=>p.endsWith('index.html')).map(p=>'/'+p.replaceAll('\\','/').replace('index.html','')).filter(p=>p!='/app/');
 const jobs=[1366,390,768,320].flatMap(width=>pages.map(route=>({width,route})));
 await Promise.all(Array.from({length:3},async()=>{
 const page=await ctx.newPage();page.setDefaultTimeout(3800);
 page.on('pageerror',e=>issues.push([page.url(),String(e)]));
 while(jobs.length){
   const {route,width}=jobs.shift();
   await page.setViewportSize({width,height:850});
   await page.goto(origin+route);
   const info=await page.evaluate(async()=>{
     await document.fonts.ready;
     await Promise.all([...document.images].map(im=>{im.loading='eager';return im.decode().catch(()=>{})}));
     return [document.documentElement.scrollWidth,document.querySelectorAll('h1').length,[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),document.body.innerText.match(/__[A-Z_]+__|undefined|NaN/)?.[0]];
   });
   if(info[0]>width+1||info[1]!==1||info[2].length||info[3])issues.push([route,width,info]);
   if(process.env.HUSH_SCREENSHOTS&&[1366,390].includes(width))await page.screenshot({fullPage:true,path:path.join(process.env.HUSH_SCREENSHOTS,(route.replaceAll('/','-')+width)+'.png')});
   if(route==='/'||route==='/product/'){
     await page.locator('[data-loop-step="2"]').click();assert.match(await page.locator('.walk-step:visible').innerText(),/Kyoto/);
     await page.locator('#budget').press('End');assert.match(await page.locator('#answer').innerText(),/option 1/);
     await page.locator('#budget').press('Home');assert.match(await page.locator('#answer').innerText(),/None/);
   }
   if(await page.locator('[data-evidence-chart]').count()){
     await page.locator('[data-chart-view=violation]').click();assert.equal(await page.locator('[data-evidence-chart]').getAttribute('data-view'),'violation');
     const point=page.locator('[data-chart-point]').first();await point.focus();await point.press('End');
     await page.locator('[data-chart-tooltip]').waitFor({state:'visible'});assert.match(await page.locator('[data-chart-tooltip]').innerText(),/Hush CI/);await page.keyboard.press('Escape');assert(await page.locator('[data-chart-tooltip]').isHidden());
   }
   if(route==='/writing/'){await page.locator('[data-writing-search]').fill('zzzz987');assert.equal(await page.locator('[data-writing-entry]:visible').count(),0)}
   if(route==='/changelog/'){assert.match(await page.locator('time[datetime="2026-12-15"]').first().innerText(),/december 15, 2026/i);await page.locator('[data-change-filter=Workspace]').click();assert(await page.locator('[data-change-type=Workspace]:visible').count())}
   if(width===390){await page.locator('.menu').click();assert(await page.locator('#site-doors a').first().isVisible());await page.keyboard.press('Escape');}
 }
 }));
 console.log('Audited',pages.length,'public pages at 4 widths');
 assert.deepEqual(issues,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
