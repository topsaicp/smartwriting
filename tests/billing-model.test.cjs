const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../prototype/billing-model.js');
const now=Date.UTC(2026,11,3,4);

test('trial, exhaustion and expiry never allow negative usage',()=>{
  const s=M.create(now);
  assert.equal(M.consume(s,'personal','qa',10,now+1).ok,true);
  assert.equal(M.consume(s,'personal','qa',1,now+2).reason,'quota');
  assert.equal(M.entitlement(s,'personal',now+2).remaining.qa,0);
  assert.equal(s.usage.length,1);
  assert.equal(M.consume(s,'personal','writing',1,now+8*M.DAY).reason,'expired');
  assert.equal(M.consume(s,'personal','writing',-1,now).ok,false);
});
test('orders are server-model priced, pending and cancellation grant nothing',()=>{
  const s=M.create(now),o=M.order(s,'personal','month','wechat',now).order;
  assert.equal(o.price,7900);
  assert.equal(s.personal.kind,'trial');
  M.cancel(s,o.id);
  assert.equal(M.complete(s,o.id,now+1).ok,false);
  assert.equal(s.personal.kind,'trial');
  assert.equal(M.order(s,'orgstudent','month','wechat',now).ok,false);
});
test('duplicate payment confirmation is idempotent',()=>{
  const s=M.create(now),o=M.order(s,'personal','semester','wechat',now).order;
  M.complete(s,o.id,now+1);
  const expiry=s.personal.expires;
  assert.equal(expiry,now+1+120*M.DAY);
  assert.equal(M.complete(s,o.id,now+2).duplicate,true);
  assert.equal(s.personal.expires,expiry);
});
test('renewal extends time without immediately resetting consumed quota',()=>{
  const s=M.create(now),a=M.order(s,'personal','month','wechat',now).order;
  M.complete(s,a.id,now+1);M.consume(s,'personal','qa',40,now+2);
  const b=M.order(s,'personal','semester','alipay',now+3).order;
  M.complete(s,b.id,now+4);
  assert.equal(s.personal.expires,now+1+150*M.DAY);
  assert.equal(M.entitlement(s,'personal',now+5).remaining.qa,160);
  assert.equal(M.entitlement(s,'personal',now+31*M.DAY).remaining.qa,200);
});
test('expired checkout cannot grant membership',()=>{
  const s=M.create(now),o=M.order(s,'personal','month','wechat',now).order;
  assert.equal(M.complete(s,o.id,now+16*60000).reason,'closed');
  assert.equal(s.personal.kind,'trial');
});
test('addons require membership and are consumed after base quota',()=>{
  const s=M.create(now);
  assert.equal(M.order(s,'personal','extra','wechat',now).ok,false);
  const o=M.order(s,'personal','month','wechat',now).order;M.complete(s,o.id,now+1);
  const a=M.order(s,'personal','extra','alipay',now+2).order;M.complete(s,a.id,now+3);
  assert.equal(M.consume(s,'personal','qa',220,now+4).ok,true);
  assert.equal(M.entitlement(s,'personal',now+5).remaining.qa,30);
  assert.equal(s.addons[0].remaining,30);
  assert.equal(M.entitlement(s,'personal',now+31*M.DAY).remaining.qa,0);
});
test('unused refund restores previous rights; used service requires review',()=>{
  const s=M.create(now),initial=JSON.stringify(s.personal);
  const a=M.order(s,'personal','month','wechat',now).order;M.complete(s,a.id,now+1);
  assert.equal(M.refund(s,a.id,now+2).pending,false);
  assert.equal(JSON.stringify(s.personal),initial);
  assert.equal(M.refund(s,a.id,now+3).ok,false);
  const b=M.order(s,'personal','month','wechat',now+4).order;M.complete(s,b.id,now+5);
  M.consume(s,'personal','writing',1000,now+6);
  assert.equal(M.refund(s,b.id,now+7).pending,true);
  assert.equal(s.personal.kind,'personal');
});
test('institution seat and feature permissions stay distinct from personal purchases',()=>{
  const s=M.create(now);
  M.assign(s,'admin','lin',false,now+1);
  assert.equal(M.consume(s,'orgstudent','qa',1,now+2).reason,'expired');
  assert.equal(M.consume(s,'personal','qa',1,now+2).ok,true);
  assert.equal(M.assign(s,'personal','lin',true,now+3).ok,false);
  M.assign(s,'admin','lin',true,now+4);
  s.institution.students[0].features=['writing'];
  assert.equal(M.consume(s,'orgstudent','qa',1,now+5).reason,'permission');
  assert.equal(M.consume(s,'orgstudent','writing',100,now+5).ok,true);
  s.institution.seats=2;
  assert.equal(M.assign(s,'admin','zhou',true,now+6).reason,'seats');
});
