// Progressive enhancement. No analytics, provider requests or private app state.
document.documentElement.classList.add('js');
const menu=document.querySelector('.menu'),navigation=document.querySelector('#site-doors'),rail=document.querySelector('.rail');
if(menu&&navigation){
  const close=()=>{menu.setAttribute('aria-expanded','false');rail.classList.remove('is-open');};
  menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));rail.classList.toggle('is-open',open);});
  navigation.addEventListener('click',e=>{if(e.target.closest('a'))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){close();menu.focus();}});
}

document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{
  const value=document.getElementById(button.dataset.copy)?.textContent,status=document.getElementById('copy-status');if(!value)return;
  try{await navigator.clipboard.writeText(value);button.textContent='Copied';if(status)status.textContent='Commands copied.';setTimeout(()=>button.textContent='Copy commands',1800);}
  catch{if(status)status.textContent='Clipboard unavailable. Select and copy the displayed commands.';}
}));
const motion=matchMedia('(prefers-reduced-motion: reduce)'),hasObserver='IntersectionObserver'in window;
const animations=[];
document.querySelectorAll('[data-walk]').forEach(fig=>{
 const steps=[...fig.querySelectorAll('[data-loop-step]')],panes=[...fig.querySelectorAll('.walk-step')],play=fig.querySelector('.loop-motion');
 let at=0,timer;
 function select(i){
   at=i;
   steps.forEach((b,j)=>{b.setAttribute('aria-pressed',String(j===i));panes[j].hidden=i!==j});
 }
 function stop(){
   clearInterval(timer);timer=null;play.textContent='Play steps ▷';play.setAttribute('aria-pressed','false');
 }
 steps.forEach((b,i)=>b.addEventListener('click',()=>{stop();select(i)}));
 play.addEventListener('click',()=>{
   if(timer)return stop();
   if(at===3)select(0);
   play.textContent='Pause Ⅱ';play.setAttribute('aria-pressed','true');
   timer=setInterval(()=>{select(at+1);if(at===3)stop()},4300);
 });
 select(0);
 animations.push({sync:()=>{if(document.hidden)return stop();if(timer&&!hasObserver){const r=fig.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight)stop()}},pause:stop,preference:stop});
 if(hasObserver)new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop()}).observe(fig);
});
document.querySelectorAll('.offer-lab').forEach(box=>{
 const slider=box.querySelector('input'),offers=[...box.querySelectorAll('[data-price]')];
 function update(){
   const prices=offers.map(el=>Number(el.dataset.price));
   const n=prices.findIndex(v=>v<=Number(slider.value));
   box.querySelector('output').textContent=slider.value;
   offers.forEach((el,i)=>el.classList.toggle('chosen',i===n));
   box.querySelector('#answer').textContent=n<0?'None of these offers work for me.':'I choose option '+(n+1)+'.';
   const range=n<0?'below 150':n===0?'at least 320':prices[n]+' to '+(prices[n-1]-.01).toFixed(2);
   box.querySelector('#inferred').textContent='Someone who knows the prices and order could infer a limit of '+range+'.';
 }
 slider.addEventListener('input',update);update();
});

document.addEventListener('visibilitychange',()=>animations.forEach(a=>a.sync()));
motion.addEventListener('change',()=>animations.forEach(a=>a.preference()));
window.addEventListener('pagehide',()=>animations.forEach(a=>a.pause()));
// A back/forward-cache restore does not necessarily fire a new intersection.
window.addEventListener('pageshow',()=>animations.forEach(a=>a.sync()));
if(!hasObserver)addEventListener('scroll',()=>animations.forEach(a=>a.sync()),{passive:true});
const reveals=[...document.querySelectorAll('[data-reveal]')];
if(hasObserver){const seen=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('is-visible');seen.unobserve(e.target);}},{threshold:.05});reveals.forEach(e=>{if(e.dataset.reveal==='load'||motion.matches)e.classList.add('is-visible');else seen.observe(e);});}else reveals.forEach(e=>e.classList.add('is-visible'));
motion.addEventListener('change',()=>{if(motion.matches)reveals.forEach(e=>e.classList.add('is-visible'));});
// Dense reading ticks and a continuously positioned index square, one frame per scroll.
const toc=document.querySelector('[data-toc]'),links=[...document.querySelectorAll('[data-toc] a')],mark=document.querySelector('.nav-mark');
const positionNavMark=()=>{if(!mark)return;const active=document.querySelector('.nav-doors a[aria-current]');mark.hidden=!active;if(active)mark.style.setProperty('--y',`${active.offsetTop+active.offsetHeight/2-3}px`);};
if(toc&&links.length){
 const targets=links.map(a=>document.getElementById(a.hash.slice(1))),ruler=toc.querySelector('.nav-ruler');let pending=false;
 for(let y=32;y<32+links.length*37;y+=6){const tick=document.createElement('i');tick.style.top=`${y}px`;ruler.append(tick);}
 const update=()=>{pending=false;const focus=innerHeight*.25,tops=targets.map(s=>s?.getBoundingClientRect().top??Infinity);let index=0;for(let i=0;i<tops.length;i++)if(tops[i]<=focus)index=i;
  links.forEach((a,i)=>{if(i===index)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  const next=Math.min(index+1,links.length-1),distance=tops[next]-tops[index],fraction=next===index?0:Math.max(0,Math.min(1,(focus-tops[index])/distance));
  const y=links[index].offsetTop+links[index].offsetHeight/2+(links[next].offsetTop-links[index].offsetTop)*fraction;
  positionNavMark();
  [...ruler.children].forEach(t=>t.style.setProperty('--l',Math.max(0,1-Math.abs(parseFloat(t.style.top)-y)/24)));
  links.forEach(a=>a.style.setProperty('--l',Math.max(0,1-Math.abs(a.offsetTop+a.offsetHeight/2-y)/24)));
 };
 const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(update);}};
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);document.fonts?.ready.then(schedule);update();
}else{positionNavMark();document.fonts?.ready.then(positionNavMark);addEventListener('resize',positionNavMark);}

// The chart values are read from its static, accessible data table, which the
// build generates directly from the frozen Hush evaluation JSON.
document.querySelectorAll('[data-evidence-chart]').forEach(chart=>{
 const svg=chart.querySelector('svg'),tooltip=chart.querySelector('[data-chart-tooltip]'),guide=chart.querySelector('[data-chart-guide]'),plot=chart.querySelector('.cost-curve-plot');
 const points=[...chart.querySelectorAll('[data-chart-point]')],tabs=[...chart.querySelectorAll('[data-chart-view]')],thumb=chart.querySelector('.token-view-thumb'),switcher=chart.querySelector('.token-view-switch');
 const data=[...chart.querySelectorAll('.chart-data tbody tr')].map(row=>[...row.children].map(cell=>cell.textContent.trim()));
 const positionThumb=()=>{const active=tabs.find(t=>t.classList.contains('is-active'));if(!active)return;thumb.style.setProperty('--x',active.offsetLeft+'px');thumb.style.setProperty('--w',active.offsetWidth+'px');thumb.classList.add('is-placed');switcher.classList.add('has-thumb');};
 tabs.forEach(tab=>tab.addEventListener('click',()=>{const view=tab.dataset.chartView;tabs.forEach(t=>{t.classList.toggle('is-active',t===tab);t.setAttribute('aria-pressed',String(t===tab));});chart.querySelectorAll('[data-chart-series]').forEach(el=>{el.style.opacity=view==='all'||el.dataset.chartSeries===view?'1':'.08';});chart.dataset.view=view;positionThumb();}));
 const hide=()=>{tooltip.hidden=true;guide.classList.remove('is-on');chart.querySelectorAll('.tide-bar').forEach(el=>el.classList.remove('is-active'));};
 const show=index=>{const row=data[index];if(!row)return;tooltip.replaceChildren();const title=document.createElement('div');title.className='cc-tt-size';title.textContent=row[0];tooltip.append(title);['Completeness','Violation','Leak-free cases'].forEach((label,i)=>{const line=document.createElement('div');line.className='cc-tt-row';line.textContent=label+' · '+row[i+1];tooltip.append(line);});tooltip.hidden=false;const x=[144,312,480,648][index],width=plot.clientWidth,left=x/760*svg.getBoundingClientRect().width,scroll=plot.scrollLeft;tooltip.style.left=Math.max(scroll+8,Math.min(scroll+width-tooltip.offsetWidth-8,left-45))+'px';tooltip.style.top='56px';guide.setAttribute('x1',String(x));guide.setAttribute('x2',String(x));guide.classList.add('is-on');chart.querySelectorAll('[data-chart-marker]').forEach(el=>el.classList.toggle('is-active',Number(el.dataset.chartMarker)===index));};
 points.forEach((point,index)=>{point.addEventListener('pointerenter',()=>show(index));point.addEventListener('focus',()=>show(index));point.addEventListener('click',()=>show(index));point.addEventListener('blur',hide);point.addEventListener('keydown',event=>{if(event.key==='Escape'){hide();return;}if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?points.length-1:(index+(event.key==='ArrowRight'?1:-1)+points.length)%points.length;points[next].focus();}else if(event.key==='Enter'||event.key===' '){event.preventDefault();show(index);}});});
 plot.addEventListener('pointerleave',()=>{if(!plot.contains(document.activeElement))hide();});
 plot.addEventListener('scroll',()=>{
   const i=points.indexOf(document.activeElement);
   if(i>=0&&!tooltip.hidden)show(i);else hide();
 },{passive:true});
 let drawAnimations=[];
 const cancelDraw=()=>{drawAnimations.forEach(a=>a.cancel());drawAnimations=[];hide();};
 const reveal=()=>{if(chart.dataset.drawn)return;chart.dataset.drawn='true';if(!motion.matches&&!document.hidden)chart.querySelectorAll('.cc-line').forEach(line=>{const length=line.getTotalLength();drawAnimations.push(line.animate([{strokeDasharray:`${length}`,strokeDashoffset:length},{strokeDasharray:`${length}`,strokeDashoffset:0}],{duration:900,easing:'cubic-bezier(.23,1,.32,1)'}));});};
 if(hasObserver)new IntersectionObserver(entries=>{if(entries[0].isIntersecting)reveal();else cancelDraw();},{threshold:.15}).observe(svg);else reveal();
 animations.push({sync:()=>{if(document.hidden)cancelDraw();},pause:cancelDraw,preference:()=>{if(motion.matches)cancelDraw();}});
 document.fonts?.ready.then(positionThumb);addEventListener('resize',positionThumb);positionThumb();
});

const writingSearch=document.querySelector('[data-writing-search]');
if(writingSearch)writingSearch.addEventListener('input',()=>{const query=writingSearch.value.trim().toLowerCase();let count=0;document.querySelectorAll('[data-writing-entry]').forEach(entry=>{entry.hidden=!entry.dataset.text.includes(query);if(!entry.hidden)count++;});document.querySelector('[data-writing-empty]').hidden=count>0;});
const changeButtons=[...document.querySelectorAll('[data-change-filter]')];
const positionFilterTick=()=>{const active=changeButtons.find(button=>button.classList.contains('is-active')),tick=document.querySelector('.filter-tick');if(!active||!tick)return;tick.style.setProperty('--x',active.offsetLeft+'px');tick.style.setProperty('--w',active.offsetWidth+'px');tick.classList.add('is-placed');};
changeButtons.forEach(button=>button.addEventListener('click',()=>{const type=button.dataset.changeFilter;let count=0;document.querySelectorAll('[data-change-type]').forEach(card=>{card.hidden=type!=='All'&&card.dataset.changeType!==type;if(!card.hidden)count++;});changeButtons.forEach(b=>{b.classList.toggle('is-active',b===button);b.setAttribute('aria-pressed',String(b===button));});positionFilterTick();document.querySelector('[data-change-status]').textContent=`${count} ${count===1?'update':'updates'} shown.`;}));
if(changeButtons.length){document.fonts?.ready.then(positionFilterTick);addEventListener('resize',positionFilterTick);positionFilterTick();}
