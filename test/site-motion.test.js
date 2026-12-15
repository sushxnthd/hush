import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../assets/product-site.js',import.meta.url),'utf8');
const flush=async()=>{await Promise.resolve();await Promise.resolve();};
function target(){
  const handlers=new Map(),classes=new Set(),properties=new Map();
  return {
    hidden:false,dataset:{},attributes:new Map(),textContent:'',
    addEventListener(name,fn){if(!handlers.has(name))handlers.set(name,[]);handlers.get(name).push(fn);},
    emit(name){for(const fn of handlers.get(name)||[])fn({type:name});},
    classList:{add(...names){names.forEach(n=>classes.add(n));},remove(...names){names.forEach(n=>classes.delete(n));},contains:n=>classes.has(n),toggle(n,on){if(on)classes.add(n);else classes.delete(n);}},
    style:{setProperty:(name,value)=>properties.set(name,value),getPropertyValue:name=>properties.get(name)},
    setAttribute(name,value){this.attributes.set(name,value);},
    getBoundingClientRect(){return {top:10,bottom:200};}
  };
}
function harness({observer=true,reduced=false,active=false}={}){
  const window=target(),document=target(),motion=target(),play=target(),walk=target(),mark=target(),reveal=target();
  const steps=Array.from({length:4},target),panes=Array.from({length:4},target);
  const slider=target(),answer=target(),cap=target(),inferred=target(),lab=target();
  const prices=[320,220,150].map(price=>Object.assign(target(),{dataset:{price:String(price)}}));
  const intersections=new Map(),timers=new Map();let timerId=0;
  slider.value='250';
  lab.querySelector=s=>({input:slider,output:cap,'#answer':answer,'#inferred':inferred})[s];
  lab.querySelectorAll=s=>s==='[data-price]'?prices:[];
  walk.querySelector=s=>s==='.loop-motion'?play:null;
  walk.querySelectorAll=s=>s==='[data-loop-step]'?steps:s==='.walk-step'?panes:[];
  motion.matches=reduced;
  const activeLink={offsetTop:200,offsetHeight:24};
  document.documentElement=target();
  document.fonts={ready:Promise.resolve()};
  document.querySelector=s=>s==='.nav-mark'?mark:s==='.nav-doors a[aria-current]'&&active?activeLink:null;
  document.querySelectorAll=s=>({'[data-walk]':[walk],'[data-reveal]':[reveal],'.offer-lab':[lab]})[s]||[];
  const context={window,document,matchMedia:()=>motion,innerHeight:900,
    setInterval:fn=>{timers.set(++timerId,fn);return timerId;},clearInterval:id=>timers.delete(id),
    requestAnimationFrame:fn=>fn(),addEventListener:window.addEventListener.bind(window)};
  if(observer){
    context.IntersectionObserver=class {
      constructor(fn){this.fn=fn;}
      observe(element){intersections.set(element,this.fn);}
      unobserve(element){intersections.delete(element);}
    };
    window.IntersectionObserver=context.IntersectionObserver;
  }
  vm.runInNewContext(script,context);
  return {window,document,motion,mark,reveal,steps,panes,play,walk,timers,slider,answer,cap,inferred,prices,
    tick(){for(const fn of timers.values())fn();},
    intersect(isIntersecting){intersections.get(walk)([{target:walk,isIntersecting}]);},
    select(i){assert.deepEqual(panes.filter(p=>!p.hidden),[panes[i]]);assert.equal(steps[i].attributes.get('aria-pressed'),'true');}
  };
}
test('secondary pages do not show a stray navigation square',async()=>{
  const h=harness();await flush();assert.equal(h.mark.hidden,true);
  const current=harness({active:true});await flush();assert.equal(current.mark.hidden,false);assert.equal(current.mark.style.getPropertyValue('--y'),'209px');
});

test('walkthrough never autoplays, including when reduced motion is requested',()=>{
  for(const reduced of [true,false]){
    const h=harness({reduced});h.intersect(true);h.tick();h.select(0);assert.equal(h.timers.size,0);
  }
});
test('user playback visits all four steps once then stops and can restart',()=>{
  const h=harness();h.play.emit('click');
  for(let i=1;i<4;i++){h.tick();h.select(i);}
  assert.equal(h.timers.size,0);assert.equal(h.play.attributes.get('aria-pressed'),'false');
  h.play.emit('click');h.select(0);assert.equal(h.timers.size,1);
});
test('manual step selection stops playback and updates accessibility state',()=>{
  const h=harness();h.play.emit('click');h.steps[2].emit('click');h.tick();h.select(2);
  assert.equal(h.timers.size,0);assert.equal(h.steps[0].attributes.get('aria-pressed'),'false');
});
test('manual pause survives visibility changes and page restoration',()=>{
  const h=harness();h.play.emit('click');h.tick();h.play.emit('click');
  h.document.emit('visibilitychange');h.window.emit('pageshow');h.tick();h.select(1);assert.equal(h.timers.size,0);
});
test('page hide clears pending work and restores the chosen step',()=>{
  const h=harness();h.play.emit('click');h.tick();h.window.emit('pagehide');h.window.emit('pageshow');
  h.tick();h.select(1);assert.equal(h.timers.size,0);
});
test('background tabs stop playback until the user explicitly resumes',()=>{
  const h=harness();h.play.emit('click');h.document.hidden=true;h.document.emit('visibilitychange');
  h.document.hidden=false;h.document.emit('visibilitychange');h.tick();h.select(0);assert.equal(h.timers.size,0);
});
test('reduced motion stops playback and reveals static content',()=>{
  const h=harness();h.play.emit('click');h.motion.matches=true;h.motion.emit('change');
  assert.equal(h.timers.size,0);assert(h.reveal.classList.contains('is-visible'));
});
test('leaving the viewport pauses the walkthrough',()=>{
  const h=harness();h.play.emit('click');h.intersect(false);h.intersect(true);
  assert.equal(h.timers.size,0);h.select(0);
});
test('without IntersectionObserver content is readable and offscreen playback stops',()=>{
  const h=harness({observer:false});assert(h.reveal.classList.contains('is-visible'));
  h.play.emit('click');h.tick();h.select(1);
  h.walk.getBoundingClientRect=()=>({top:-500,bottom:-100});h.window.emit('scroll');h.tick();h.select(1);
  assert.equal(h.timers.size,0);
});
test('choice and inference match every price threshold and the two extremes',()=>{
  const h=harness();
  for(const [price,index,range] of [[100,-1,'below 150'],[149,-1,'below 150'],[150,2,'150 to 219.99'],[219,2,'150 to 219.99'],[220,1,'220 to 319.99'],[319,1,'220 to 319.99'],[320,0,'at least 320'],[400,0,'at least 320']]){
    h.slider.value=String(price);h.slider.emit('input');
    assert.equal(h.cap.textContent,String(price));assert(h.inferred.textContent.includes(range));
    assert.equal(h.answer.textContent,index<0?'None of these offers work for me.':'I choose option '+(index+1)+'.');
    h.prices.forEach((p,i)=>assert.equal(p.classList.contains('chosen'),i===index));
  }
});
