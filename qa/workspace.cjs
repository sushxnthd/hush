const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict'),path=require('path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const origin='https://hush.test',ctx=await browser.newContext({viewport:{width:1366,height:840},acceptDownloads:true});
 await ctx.addInitScript(()=>{let clipboard='';Object.defineProperty(navigator,'clipboard',{value:{async writeText(v){clipboard=v},async readText(){return clipboard}}})});
 const errors=[],external=[];
 await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin){external.push(u.origin);return r.abort()}
   const file=path.join(process.env.HUSH_SITE||'.site-dist',u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname);
   if(!fs.existsSync(file)){errors.push(file);return r.abort()}
   return r.fulfill({path:file});
 });
 const page=await ctx.newPage();page.setDefaultTimeout(4500);page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))});
 const at=s=>page.locator(s),click=s=>at(s).click(),fill=(s,t)=>at(s).fill(t);
 const screen=async name=>{await page.evaluate(()=>document.fonts.ready);if(process.env.HUSH_SCREENSHOTS)await page.screenshot({path:process.env.HUSH_SCREENSHOTS+'/'+name+'.png'})};
 const nav=async name=>{if(await at('#mobile-toggle').isVisible())await click('#mobile-toggle');await click('[data-view="'+name+'"]')};
 const boot=async p=>{await p.goto(origin+'/app/');await p.waitForFunction(()=>!document.body.hasAttribute('aria-busy')&&document.querySelector('#gate-title').textContent.length)};
 await boot(page);await screen('gate');await click('#sample-button');await screen('overview');
 await fill('#library-search','Kyoto');assert.equal(await at('.lib-row').count(),1);
 await click('.pin');await page.waitForSelector('.pin[aria-pressed=true]');await click('.read-row');await at('#reader').waitFor();await page.keyboard.press('Escape');
 await page.keyboard.press('Control+k');await click('#queue');assert.equal(await at('.lib-row').count(),1);
 await click('.read-row');await click('[data-action=approve]');await page.waitForSelector('#empty-action');await click('#reset-filters');await click('#filters');
 await at('#facts input').first().check();await click('#use-context');assert.equal(await at('#context-selection input:checked').count(),1);
 await nav('overview');await click('#clear-selection');await click('#fold');assert(await at('#workspace.folded').count());await click('#fold');
 for(const width of [360,768,1280]){
   await page.setViewportSize({width,height:840});
   for(const name of ['overview','decide','memory','notes','settings','compose','activity']){
    await nav(name);if(name==='overview'&&width===360)await screen('mobile');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+name+' overflow');
   }
 }
 await nav('decide');await click('#example');assert.match(await at('#choice-detail').textContent(),/220.00 to 319.99/);assert.equal(await at('#match').textContent(),'I choose option 2.');
 await click('#copy-match');await click('#confirm-cancel');await fill('#limit','400');assert(await at('#copy-match').isDisabled());
 await click('#choice-form button:first-child');await click('#copy-match');await click('#confirm-ok');await page.waitForFunction(()=>!document.querySelector('#limit').value);assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'I choose option 1.');assert(!await page.evaluate(()=>document.body.textContent.includes('320.00')));
 await click('#exit-sample');
 const pass='synthetic-test-passphrase.23';
 await fill('#passphrase',pass);await fill('#confirm-passphrase',pass);await at('#backup-ack').check();await click('#unlock-button');await nav('notes');
 await fill('#note-title','Private label');await fill('#note-text','Private canary 4567');await click('#note-save');await click('[data-propose]');
 await fill('#memory-title','Tone');await fill('#memory-text','Short answers. a@example.com');await click('#memory-form button');await click('[data-memory=approve]');await at('[data-memory=approve]').waitFor({state:'hidden'});
 await nav('compose');await fill('#task','Write');await at('#context-selection input').check();await click('#compose-form button');await click('#redact-context');
 const preview=await at('#context-preview').textContent();assert(!preview.includes('canary')&&!preview.includes('example.com')&&preview.includes('Short answers'));
 await click('#copy-context');await click('#confirm-ok');await at('#open-provider').waitFor();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),preview);
 await nav('settings');const promise=page.waitForEvent('download');await click('#export-backup');const dl=await promise;const file=await dl.path();assert(!fs.readFileSync(file,'utf8').includes('canary'));
 const tab=await ctx.newPage();await boot(tab);await tab.fill('#passphrase',pass);await tab.click('#unlock-button');await tab.click('[data-view=notes]');
 const restore=()=>at('#settings-import').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:fs.readFileSync(file)});
 await restore();
 await tab.fill('#note-title','Second tab');await tab.fill('#note-text','Change');await tab.click('#note-save');await tab.locator('[data-propose]').first().waitFor();await tab.waitForFunction(()=>document.querySelector('#note-count').textContent==='2');
 await click('#confirm-ok');await page.waitForFunction(()=>document.querySelector('#gate-error').textContent.includes('cancelled'));
 await fill('#passphrase',pass);await click('#unlock-button');await nav('settings');assert.equal(await at('#note-count').textContent(),'2');await restore();await click('#confirm-ok');await at('#cancel-import').waitFor();
 await fill('#passphrase',pass);await click('#unlock-button');await nav('notes');assert.equal(await at('#note-count').textContent(),'1');
 await click('#lock-button');await at('#gate').waitFor();assert(!(await page.content()).includes('canary'));
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);console.log('Browser workflows passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
