import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../backend/server.mjs';
import {openStore} from '../backend/store.mjs';
import {isPublicPreview,previewStorage} from '../shared/public-preview.mjs';

async function setup(t,verification='optional'){
  const db=openStore(':memory:'),app=createApp({db,env:{APP_ORIGIN:'http://127.0.0.1:4187',REGISTRATION:'open',EMAIL_VERIFICATION:verification},test:true});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+app.server.address().port;
  t.after(async()=>{await app.close();db.close();});
  const call=async(route,body,session={})=>{const response=await fetch(base+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{Origin:'http://127.0.0.1:4187',...(body===undefined?{}:{'Content-Type':'application/json'}),...(session.cookie?{Cookie:session.cookie,'X-CSRF-Token':session.csrf}: {})},body:body===undefined?undefined:JSON.stringify(body)});return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};};
  return {call,db,base};
}
test('public preview only accepts its dedicated page and isolated storage',()=>{
  assert.equal(isPublicPreview({mode:'preview'},'https://example.test/smartwriting/workspace.html'),true);
  assert.equal(isPublicPreview({mode:'server'},'https://example.test/workspace.html'),false);
  assert.equal(isPublicPreview({mode:'unconfigured'},'https://example.test/workspace.html'),false);
  assert.equal(isPublicPreview({mode:'preview'},'https://example.test/index.html?preview=1'),false);
  assert.notEqual(previewStorage.database,'scholarflow-learning-v3');
  assert.notEqual(previewStorage.writing,'scholarflow-prototype-v1');
});
test('backend preview configuration keeps authentication required for real data',async t=>{
  const {base,call}=await setup(t);
  const config=await fetch(base+'/preview-config.js');assert.equal(config.status,200);
  assert.match(await config.text(),/mode:'server'/);
  assert.equal((await call('learning')).status,401);
  assert.equal((await call('writing')).status,401);
});
test('simple registration works without SMTP, preserves unverified email status and cannot self-promote',async t=>{
  const {call,db}=await setup(t),body={name:'甲',email:'simple@example.test',password:'Unique-test-password-321',role:'admin',verified:true};
  const config=await call('config');assert.equal(config.data.registration,true);assert.equal(config.data.verificationRequired,false);assert.equal(config.data.recovery,false);
  assert.equal((await call('learning')).status,401);
  const registered=await call('auth/register',body);assert.equal(registered.status,200);assert.equal(registered.data.verificationRequired,false);
  const account=db.prepare('SELECT * FROM users WHERE email=?').get(body.email);assert.equal(account.verified,0);assert.equal(account.role,'student');assert.notEqual(account.password,body.password);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tokens').get().n,0);
  const signed=await call('auth/login',body);assert.equal(signed.status,200);assert.equal(signed.data.user.emailVerified,false);assert.ok(signed.cookie);
  const session={cookie:signed.cookie,csrf:signed.data.csrf};assert.equal((await call('auth/me',undefined,session)).data.user.id,account.id);
  assert.equal((await call('learning',{action:'course.create',data:{title:'账号课程'}},session)).status,200);
  assert.equal((await call('auth/register',{...body,password:'Replacement-password-321'})).status,409);
  assert.equal((await call('auth/login',body)).status,200);
  assert.equal((await call('auth/login',{...body,password:'Replacement-password-321'})).status,401);
  assert.equal((await call('admin/users',undefined,session)).status,403);
  assert.equal((await call('auth/logout',{},session)).status,200);assert.equal((await call('learning',undefined,session)).status,401);
});
test('optional email verification retains account isolation and institutional role checks',async t=>{
  const {call,db}=await setup(t),accounts=[];
  for(const email of ['student@example.test','manager@example.test']){const body={name:email,email,password:'Unique-test-password-321'};await call('auth/register',body);const r=await call('auth/login',body);accounts.push({cookie:r.cookie,csrf:r.data.csrf,user:r.data.user});}
  const [student,manager]=accounts;
  await call('learning',{action:'course.create',data:{title:'私人课程'}},student);
  assert.equal((await call('learning',undefined,manager)).data.state.courses.length,0);
  assert.equal((await call('learning',{action:'organization.create',data:{title:'越权机构'}},student)).status,400);
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(manager.user.id);
  const org=(await call('learning',{action:'organization.create',data:{title:'机构'}},manager)).data.id;
  assert.equal((await call('learning',{action:'organization.member',data:{org,email:student.user.email,role:'student',features:['upload','practice']}},manager)).status,200);
});
test('required verification is still available and does not silently open without SMTP',async t=>{
  const {call}=await setup(t,'required');
  assert.equal((await call('config')).data.registration,false);
  assert.equal((await call('auth/register',{name:'甲',email:'simple@example.test',password:'Unique-test-password-321'})).status,503);
});
