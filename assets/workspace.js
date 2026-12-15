import {WorkspaceStorage,emptyWorkspace,createKeys,sealWorkspace,openWorkspace,validateEnvelope,buildContext,inspectText,addActivity,sampleWorkspace,saveNote,privateChoice,sameSnapshot,inferredRange} from './workspace-core.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const storage=new WorkspaceStorage();
let envelope=null,data=null,keys=null,sample=false,pendingImport=null,preview=null,busy=false,lastActive=Date.now(),storageUnavailable=false,session=0,noteEditId=null;
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=at=>new Date(at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
function status(text,error=false){const el=data?$('#app-status'):$('#gate-error');el.textContent=text;el.classList.toggle('error',error);}
function errorText(e){return e instanceof Error?e.message:'Something went wrong. Try again.';}
async function run(action){if(busy)return;busy=true;document.body.setAttribute('aria-busy','true');try{await action();}catch(e){status(errorText(e),true);}finally{busy=false;document.body.removeAttribute('aria-busy');}}
function resetNoteEditor(){noteEditId=null;$('#note-form').reset();$('#note-editor-title').textContent='Add a note';$('#note-save').textContent='Save privately';$('#note-cancel').hidden=true;$('#note-edit-hint').hidden=true;}
function noteDraftChanged(){const title=$('#note-title').value,text=$('#note-text').value,note=data?.notes.find(n=>n.id===noteEditId);return note?title!==note.title||text!==note.text:Boolean(title||text);}
async function mayReplaceNoteDraft(){return !noteDraftChanged()||await confirmAction('Discard this draft?','This clears your unsaved note edits. The saved note and approved memories stay as they are.','Discard draft');}
function resetPreview(){preview=null;$('#context-preview').textContent='Your prepared context will appear here.';$('#copy-context').disabled=true;$('#redact-context').disabled=true;$('#secret-warning').hidden=true;$('#open-provider').hidden=true;$('#preview-meta').textContent='Private notes and unapproved memories are excluded.';}
function showView(name,focus=true){
  if(name!=='decide')clearChoice();
  if(name!=='compose')resetPreview();
  $$('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==name);$$('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===name);if(b.dataset.view===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('#page-breadcrumb').textContent='Workspace / '+$(`[data-view="${name}"]`).textContent.trim().replace(/[◫▤◇↗≡⊙]/g,'').replace(/\s+\d+$/,'');if(focus){$('#main').focus({preventScroll:true});window.scrollTo(0,0);}}
function confirmAction(title,message,label='Confirm'){return new Promise(resolve=>{const dialog=$('#confirm-dialog');$('#confirm-title').textContent=title;$('#confirm-message').textContent=message;$('#confirm-ok').textContent=label;const done=value=>{dialog.close();$('#confirm-message').textContent='';$('#confirm-ok').onclick=null;$('#confirm-cancel').onclick=null;dialog.oncancel=null;resolve(value);};$('#confirm-ok').onclick=()=>done(true);$('#confirm-cancel').onclick=()=>done(false);dialog.oncancel=e=>{e.preventDefault();done(false);};dialog.showModal();});}
async function commit(update,label){
  if(!data)throw Error('Unlock your workspace first.');
  const currentSession=session,next=structuredClone(data);update(next);if(label)addActivity(next,label);
  if(!sample){const nextEnvelope=await sealWorkspace(next,keys,(envelope?.revision??0)+1);if(session!==currentSession)throw Error('Workspace locked. Unlock and try again.');await storage.write(nextEnvelope,envelope?.revision??null,envelope);envelope=nextEnvelope;}
  if(session!==currentSession)return;
  data=next;render();
}
function render(){
  if(!data)return;
  const approved=data.memories.filter(m=>m.status==='approved'),pending=data.memories.filter(m=>m.status==='pending');
  $('#note-count').textContent=data.notes.length;$('#memory-count').textContent=approved.length;$('#pending-count').textContent=pending.length;$('#nav-note-count').textContent=data.notes.length;$('#nav-memory-count').textContent=data.memories.length;
  const q=$('#note-search').value.toLowerCase();const notes=data.notes.filter(n=>(n.title+' '+n.text).toLowerCase().includes(q));
  $('#notes-list').innerHTML=notes.length?notes.map(n=>`<article class="record"><header><span class="eyebrow">PRIVATE NOTE</span><small>${n.updatedAt?'Edited ':''}${escape(date(n.updatedAt??n.createdAt))}</small></header><h3>${escape(n.title)}</h3><p class="record-text">${escape(n.text)}</p><div class="button-row"><button class="secondary" data-edit-note="${escape(n.id)}" aria-label="Edit ${escape(n.title)}">Edit</button><button class="secondary" data-propose="${escape(n.id)}">Propose a memory</button><button class="text-button danger" data-remove-note="${escape(n.id)}">Remove</button></div></article>`).join(''):`<div class="empty"><span>▤</span><h3>${q?'No matching notes.':'A private place to begin.'}</h3><p>${q?'Try another search.':'Add a note or import a text file. It stays out of AI context.'}</p></div>`;
  const filter=$('#memory-filter').value;const query=$('#memory-search').value.toLowerCase();
  const memories=data.memories.filter(m=>(filter==='all'||m.status===filter)&&(m.title+' '+m.text).toLowerCase().includes(query));
  $('#memory-list').innerHTML=memories.length?memories.map(m=>`<article class="record"><header><span class="badge ${m.status==='approved'?'blue':''}">${escape(m.status==='pending'?'WAITING FOR YOU':m.status.toUpperCase())}</span><small>${escape(date(m.createdAt))}</small></header><h3>${escape(m.title)}</h3><p class="record-text">${escape(m.text)}</p><div class="button-row">${m.status==='pending'?`<button data-memory="approve" data-id="${escape(m.id)}">Approve memory</button><button class="secondary" data-memory="reject" data-id="${escape(m.id)}">Reject</button>`:`<button class="text-button danger" data-memory="forget" data-id="${escape(m.id)}">Forget this memory</button>`}</div></article>`).join(''):'<div class="empty"><span>◇</span><h3>No memories in this view.</h3><p>Propose a useful preference or fact. You choose whether it is remembered.</p></div>';
  const selected=new Set($$('#context-selection input:checked').map(e=>e.value));
  $('#context-selection').innerHTML=approved.length?approved.map(m=>`<label class="selection"><input type="checkbox" value="${escape(m.id)}" ${selected.has(m.id)?'checked':''}><span><strong>${escape(m.title)}</strong><small>${escape(m.text)}</small></span></label>`).join(''):'<p class="small">No approved memories yet. You can prepare a task on its own, or approve a memory first.</p>';
  $('#activity-list').innerHTML=data.activity.length?data.activity.map(r=>`<article class="activity-row"><span class="activity-marker"></span><div><strong>${escape(r.label)}</strong><small>${escape(date(r.at))}</small></div></article>`).join(''):'<div class="empty"><h3>No activity yet.</h3><p>Your save, approval and copy decisions will appear here.</p></div>';
  $('#export-backup').disabled=sample;
}
function enter(){session++;$('#gate').hidden=true;$('#gate-error').textContent='';$('#workspace').hidden=false;$('#sample-banner').hidden=!sample;$('#exit-sample').textContent=envelope?'Return to your workspace ↗':'Create your own workspace ↗';$('#mode-badge').textContent=sample?'SAMPLE MODE':'PRIVATE WORKSPACE';$('#storage-label').textContent=sample?'Temporary sample · not saved':'Encrypted in this browser';$('#lock-button').textContent=sample?'Exit sample':'Lock workspace';$('#passphrase').value='';$('#confirm-passphrase').value='';lastActive=Date.now();showView('overview');render();status(sample?'':'Workspace unlocked on this device.');}
async function gate(){
  try{envelope=await storage.read();storageUnavailable=false;}catch{storageUnavailable=true;status('Browser storage is unavailable. Sample mode is still usable.',true);}
  const existing=Boolean(envelope||pendingImport);
  $('#cancel-import').hidden=!pendingImport;
  $('#gate-label').textContent=pendingImport?'RESTORE BACKUP':existing?'WELCOME BACK':'GET STARTED';
  $('#gate-title').textContent=pendingImport?'Unlock your backup.':existing?'Your context is waiting.':'Make this space yours.';
  $('#gate-description').textContent=pendingImport?'Enter the passphrase used to encrypt this backup. Restoring replaces this browser’s current workspace.':existing?'Unlock the workspace saved in this browser. Your passphrase is never sent to a server.':'Your workspace is encrypted in this browser. Choose a long passphrase you can keep safely; Hush cannot recover it.';
  $('#confirmation-field').hidden=existing;$('#acknowledgement').hidden=existing;$('#confirm-passphrase').required=!existing;$('#backup-ack').required=!existing;
  $('#passphrase').autocomplete=existing?'current-password':'new-password';$('#passphrase').minLength=existing?1:12;
  $('#unlock-button').textContent=pendingImport?'Restore & unlock backup ↗':existing?'Unlock workspace ↗':'Create private workspace ↗';$('#unlock-button').disabled=storageUnavailable;
}
async function lock(){session++;clearChoice();$('#confirm-message').textContent='';$('#confirm-title').textContent='';$('#memory-filter').value='all';$('#gate-error').textContent='';data=null;keys=null;sample=false;resetNoteEditor();resetPreview();$$('textarea,input:not([type=file])').forEach(e=>{if(['checkbox','radio'].includes(e.type))e.checked=false;else e.value='';});['notes-list','memory-list','context-selection','activity-list'].forEach(id=>$('#'+id).replaceChildren());$('#app-status').textContent='';$('#workspace').hidden=true;$('#gate').hidden=false;await gate();$('#passphrase').focus();}
$('#unlock-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{
  const pass=$('#passphrase').value;status('Unlocking locally…');
  if(pendingImport){const opened=await openWorkspace(pendingImport,pass);const rebased=await sealWorkspace(opened.data,opened.keys,(envelope?.revision??0)+1);await storage.write(rebased,envelope?.revision??null,restoreBase);envelope=rebased;data=opened.data;keys=opened.keys;pendingImport=null;restoreBase=null;}
  else if(envelope){const opened=await openWorkspace(envelope,pass);data=opened.data;keys=opened.keys;}
  else{if(pass!==$('#confirm-passphrase').value)throw Error('The passphrases do not match.');if(!$('#backup-ack').checked)throw Error('Confirm that you understand how recovery works.');keys=await createKeys(pass);const initial=emptyWorkspace();const sealed=await sealWorkspace(initial,keys,1);await storage.write(sealed,null);envelope=sealed;data=initial;}
  sample=false;enter();
});});
$('#sample-button').addEventListener('click',()=>{if(busy)return;pendingImport=null;restoreBase=null;data=sampleWorkspace();keys=null;sample=true;enter();});
$('#lock-button').addEventListener('click',()=>run(lock));$('#exit-sample').addEventListener('click',()=>run(lock));
$$('[data-view],[data-go]').forEach(b=>b.addEventListener('click',()=>{
  if(b.dataset.go==='memory'){$('#memory-filter').value=b.dataset.filter||'all';$('#memory-search').value='';render();}
  showView(b.dataset.view||b.dataset.go);
  if(b.dataset.go==='notes')$('#note-title').focus();
}));
$('#note-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const id=noteEditId,title=$('#note-title').value,text=$('#note-text').value;await commit(d=>saveNote(d,{id,title,text}),id?'Private note edited':'Private note saved');resetNoteEditor();status(id?'Note updated privately. Approved memories are unchanged.':'Note saved privately. Nothing was sent.');});});
$('#note-cancel').addEventListener('click',()=>{if(busy)return;resetNoteEditor();status('Edit cancelled. The saved note is unchanged.');});
$('#memory-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const title=$('#memory-title').value.trim(),text=$('#memory-text').value.trim();if(!title||!text)throw Error('Add a label and memory text.');await commit(d=>d.memories.unshift({id:crypto.randomUUID(),title,text,status:'pending',createdAt:Date.now()}),'Memory proposed for review');e.target.reset();$('#memory-filter').value='pending';$('#memory-search').value='';render();status('Memory is waiting for your approval.');});});
$('#note-search').addEventListener('input',render);$('#memory-search').addEventListener('input',render);$('#memory-filter').addEventListener('change',render);
$('#notes-list').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;run(async()=>{const id=b.dataset.editNote||b.dataset.propose||b.dataset.removeNote,note=data.notes.find(n=>n.id===id);if(!note)return;if(b.dataset.editNote){if(noteEditId===id){$('#note-title').focus();return;}if(!await mayReplaceNoteDraft())return;noteEditId=id;$('#note-title').value=note.title;$('#note-text').value=note.text;$('#note-editor-title').textContent='Edit your note';$('#note-save').textContent='Save changes';$('#note-cancel').hidden=false;$('#note-edit-hint').hidden=false;$('#note-title').focus();status('Editing a private note. Save your changes when ready.');}else if(b.dataset.propose){if(($('#memory-title').value||$('#memory-text').value)&&!await confirmAction('Replace the draft memory?','Unsaved memory text will be discarded.','Replace draft'))return;$('#memory-title').value=note.title;$('#memory-text').value=note.text;showView('memory');$('#memory-text').focus();status('Edit this into a short memory, then send it to your review queue.');}else if(await confirmAction('Remove this note?','This removes the note from this workspace. A previously exported backup may retain it.','Remove note')){await commit(d=>d.notes=d.notes.filter(n=>n.id!==id),'Private note removed');if(noteEditId===id)resetNoteEditor();status('Note removed from this workspace.');}});});
$('#memory-list').addEventListener('click',e=>{const b=e.target.closest('[data-memory]');if(!b)return;run(async()=>{const action=b.dataset.memory,id=b.dataset.id;if(action==='forget'&&!await confirmAction('Forget this memory?','This removes it from your workspace and clears the prepared context. It cannot remove copies already pasted into another AI.','Forget memory'))return;await commit(d=>{const m=d.memories.find(x=>x.id===id);if(!m)throw Error('Memory no longer exists.');if(action==='forget')d.memories=d.memories.filter(x=>x.id!==id);else{if(m.status!=='pending')throw Error('This memory was already reviewed.');m.status=action==='approve'?'approved':'rejected';}},action==='forget'?'Memory forgotten':action==='approve'?'Memory approved':'Memory rejected');resetPreview();status(action==='approve'?'Approved. This memory is now selectable, and has not been shared.':action==='reject'?'Rejected. This memory cannot be selected for AI context.':'Memory removed.');});});
$('#compose-form').addEventListener('input',resetPreview);
$('#compose-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const selected=$$('#context-selection input:checked').map(e=>e.value),task=$('#task').value;const text=buildContext(data,selected,task);preview={text,selected,task,destination:$('#destination').value};$('#context-preview').textContent=text;$('#preview-meta').textContent=`${selected.length} approved ${selected.length===1?'memory':'memories'} · ${text.length.toLocaleString()} characters · ${preview.destination}`;const findings=inspectText(text);$('#secret-warning').hidden=!findings.count;$('#secret-warning').textContent=`${findings.count} potentially sensitive pattern(s) detected. Redact or review them carefully before sharing.`;$('#copy-context').disabled=false;$('#redact-context').disabled=!findings.count;status('Context prepared locally. Review the exact text before approving a copy.');});});
$('#redact-context').addEventListener('click',()=>{if(!preview)return;preview.text=inspectText(preview.text).redacted;$('#context-preview').textContent=preview.text;$('#preview-meta').textContent=`${preview.selected.length} approved ${preview.selected.length===1?'memory':'memories'} · ${preview.text.length.toLocaleString()} characters · ${preview.destination}`;$('#secret-warning').hidden=true;$('#redact-context').disabled=true;status('Detected patterns removed from this preview. Review for anything the detector missed.');});
$('#copy-context').addEventListener('click',()=>run(async()=>{
  if(!preview)throw Error('Prepare your context first.');const p=preview;
  if(!sample&&!sameSnapshot(await storage.read(),envelope))throw Error('Workspace changed in another tab. Lock and unlock before sharing context.');
  if(p.selected.some(id=>!data.memories.some(m=>m.id===id&&m.status==='approved')))throw Error('Memory changed. Prepare the context again.');
  if(!await confirmAction(`Copy context for ${p.destination}?`,`This places ${p.text.length.toLocaleString()} characters on your clipboard, including ${p.selected.length} approved ${p.selected.length===1?'memory':'memories'}. You decide when and where to paste it. Nothing is sent by Hush.`, 'Approve & copy'))return;
  if(!sample&&!sameSnapshot(await storage.read(),envelope))throw Error('Workspace changed while you were reviewing. Lock and unlock before sharing.');
  if(preview!==p || !data)throw Error('Prepare the context again.');
  await navigator.clipboard.writeText(p.text);
  try{await commit(()=>{},`Context copied for ${p.destination} · ${p.selected.length} ${p.selected.length===1?'memory':'memories'}`);status('Copied once. Hush did not send it to a provider.');}catch{status('Copied, but the activity record could not be saved. Your existing workspace is unchanged.',true);}
  const urls={ChatGPT:'https://chatgpt.com/',Claude:'https://claude.ai/',Gemini:'https://gemini.google.com/'};
  $('#open-provider').hidden=!urls[p.destination];$('#open-provider').href=urls[p.destination]||'#';$('#open-provider').textContent=`Open ${p.destination} ↗`;$('#copy-context').disabled=true;preview=null;
}));
$('#note-import').addEventListener('change',e=>run(async()=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>100000||!/^.*\.(txt|md)$/i.test(f.name))throw Error('Choose a .txt or .md file up to 100 KB.');const text=await f.text();if(text.length>20000)throw Error('Keep the imported note under 20,000 characters.');if(!await mayReplaceNoteDraft())return;resetNoteEditor();$('#note-title').value=f.name.slice(0,120);$('#note-text').value=text;status('File opened locally. Review it, then save the note.');}));
$('#export-backup').addEventListener('click',()=>run(async()=>{if(sample||!envelope)throw Error('Sample mode has no saved backup.');if(!sameSnapshot(await storage.read(),envelope))throw Error('Workspace changed in another tab. Lock and unlock before exporting a backup.');const blob=new Blob([JSON.stringify(envelope,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`hush-encrypted-backup-${new Date().toISOString().slice(0,10)}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Encrypted backup downloaded. Keep the file and your passphrase safely.');}));
async function importBackup(e){const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>4*1024*1024)throw Error('Backup is too large (maximum 4 MB).');let candidate;try{candidate=validateEnvelope(JSON.parse(await f.text()));}catch(err){throw Error(err.message||'Choose a Hush encrypted backup JSON file.');}const current=await storage.read();
  if(!sameSnapshot(current,envelope))throw Error('Workspace changed in another tab. Reload before restoring.');
  if(envelope&&!await confirmAction('Restore this backup?','This will replace the workspace stored in this browser after you unlock the backup. Export your current workspace first.','Continue to restore'))return;await lock();if(!sameSnapshot(current,envelope))throw Error('Workspace changed during review. Restore cancelled.');
  restoreBase=current;pendingImport=candidate;await gate();status('Backup ready. Enter its passphrase to restore.');}
let restoreBase=null,choice=null;
$('#cancel-import').addEventListener('click',()=>run(async()=>{
  pendingImport=null;restoreBase=null;$('#unlock-form').reset();await gate();status('Restore cancelled.');
}));
function invalidateChoice(){
  if(data)status('');
  choice=null;
  $('#match').textContent='Waiting for prices';
  $('#copy-match').disabled=true;
  $('#choice-detail').textContent='Your limit and the offer prices stay here.';
}
function clearChoice(){
  $('#choice-form').reset();
  invalidateChoice();
}
$('#choice-form').addEventListener('input',invalidateChoice);
$('#clear-match').addEventListener('click',()=>{clearChoice();$('#limit').focus();});
$('#example').addEventListener('click',()=>run(async()=>{
  if(($('#limit').value||$('#prices').value)&&!await confirmAction('Use example prices?','This clears the current numbers.','Use example'))return;
  invalidateChoice();
  $('#limit').value='250';
  $('#prices').value='320\n220\n150';
  computeChoice();
  status('Example loaded. Option 2 is the first price within the limit.');
}));
function computeChoice(){
  invalidateChoice();
  choice=privateChoice($('#limit').value,$('#prices').value);
  $('#match').textContent=choice;
  $('#copy-match').disabled=false;
  $('#choice-detail').textContent=inferredRange($('#limit').value,$('#prices').value);
  status('Compared locally. Review the result before copying.');
}
$('#choice-form').addEventListener('submit',e=>{e.preventDefault();run(computeChoice);});
$('#copy-match').addEventListener('click',()=>run(async()=>{
  const result=choice;
  if(!result||!await confirmAction('Copy only this sentence?',result+' '+$('#choice-detail').textContent,'Approve & copy'))return;
  if(!data||choice!==result||result!==privateChoice($('#limit').value,$('#prices').value))throw Error('Compare again before copying.');
  if(!sample&&!sameSnapshot(await storage.read(),envelope))throw Error('Workspace changed. Lock and unlock first.');
  if(!data||choice!==result)return;
  await navigator.clipboard.writeText(result);
  clearChoice();
  try{await commit(()=>{},'Private choice copied');status('Choice copied. Prices and limit cleared.');}
  catch{status('Choice copied and inputs cleared. Activity could not be saved.',true);}
}));
$('#gate-import').addEventListener('change',e=>run(()=>importBackup(e)));$('#settings-import').addEventListener('change',e=>run(()=>importBackup(e)));
['pointerdown','keydown','input'].forEach(event=>document.addEventListener(event,()=>{if(data && Date.now()-lastActive>15*60*1000)idleLock();else lastActive=Date.now();},{passive:true,capture:true}));
function idleLock(){
  if(!data||Date.now()-lastActive<=15*60*1000)return;
  // A confirmation dialog must not keep an idle workspace unlocked indefinitely.
  if($('#confirm-dialog').open){$('#confirm-cancel').click();lock().then(()=>status('Workspace locked after 15 minutes of inactivity.')).catch(e=>status(errorText(e),true));}
  else if(!busy)run(async()=>{await lock();status('Workspace locked after 15 minutes of inactivity.');});
}
setInterval(idleLock,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)idleLock();});
window.addEventListener('pagehide',()=>{session++;data=null;keys=null;preview=null;});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
if(!globalThis.crypto?.subtle||!globalThis.indexedDB){$('#unlock-button').disabled=true;status('Use a modern browser over HTTPS. Sample mode requires Web Crypto.',true);$('#sample-button').disabled=!globalThis.crypto?.subtle;}else run(async()=>{await gate();if(location.hash==='#sample'){data=sampleWorkspace();sample=true;enter();}});
