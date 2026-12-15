import test from 'node:test';
import assert from 'node:assert/strict';
import {privateChoice,inferredRange,sameSnapshot} from '../assets/workspace-core.js';

test('only the preferred affordable index enters the copy payload',()=>{
  assert.equal(privateChoice('72.03','72.04\n72.03\n0'),'I choose option 2.');
  assert.equal(privateChoice('0','0.01\n1'),'None of these offers work for me.');
  assert.equal(privateChoice('999999999.99','999999999.99\r\n1'),'I choose option 1.');
  for(const v of ['-1','1,2','1e4','Infinity','','0.001','10\n12','1000000000']){
    assert.throws(()=>privateChoice(v,'1\n2'));
  }
  for(const v of ['12','1\n\n2','1\n2\nabc',Array(9).fill(1).join('\n')]){
    assert.throws(()=>privateChoice('100',v));
  }
});
test('preview warns about exact disclosure and tightest prior bound',()=>{
  assert.match(inferredRange('12','12.01\n12'),/exact limit of 12.00/);
  assert.match(inferredRange('0','0.01\n8'),/exact limit of 0.00/);
  assert.match(inferredRange('100','200\n120\n90'),/90.00 to 119.99/);
});
test('exhaust all ordered triples and limits on a 16-value grid',()=>{
  const vals=Array.from({length:16},(_,i)=>i);
  let cases=0;
  for(const a of vals)for(const b of vals)for(const c of vals)for(const cap of vals){
    const answer=privateChoice(String(cap),[a,b,c].join('\n'));
    const index=a<=cap?1:b<=cap?2:c<=cap?3:0;
    assert.equal(answer,index?'I choose option '+index+'.':'None of these offers work for me.');
    cases++;
  }
  assert.equal(cases,65536);
});
test('equal revisions cannot hide replacement ciphertext',()=>{
  const a={revision:1,ciphertext:'a',iv:'1'};
  assert.ok(sameSnapshot(a,{...a}));
  assert.ok(!sameSnapshot(a,{...a,ciphertext:'b'}));
  assert.ok(!sameSnapshot(a,{...a,iv:'2'}));
  assert.ok(!sameSnapshot(null,a));
});
