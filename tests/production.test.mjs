import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp,hashPassword} from '../backend/server.mjs';
import {openStore} from '../backend/store.mjs';
import {emptyWorkspace,validateWorkspace,reviewCard,rankPassages} from '../shared/workspace.mjs';
import {parseFile,docx} from '../frontend/files.js';
import {zipSync,strToU8} from 'fflate';

async function fixture(t,extra={}){
  const db=openStore(':memory:'),mails=[];
  const env={APP_ORIGIN:'http://127.0.0.1:4187',REGISTRATION:'open',...extra.env};
  const app=createApp({db,env,...(extra.noMailer?{}:{mailer:async(to,subject,text)=>mails.push({to,subject,text})}),test:true,fetcher:extra.fetcher});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
  t.after(async()=>{await app.close();db.close();});
  const call=async(p,body,session={},method)=>{const response=await fetch(base+'/api/'+p,{method:method||(body===undefined?'GET':'POST'),headers:{Origin:env.APP_ORIGIN,...(body===undefined?{}:{'Content-Type':'application/json'}),...(session.cookie?{Cookie:session.cookie,'X-CSRF-Token':session.csrf||''}:{}),...session.headers},body:body===undefined?undefined:JSON.stringify(body)});return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};};
  const account=async(email)=>{await call('auth/register',{name:'Test user',email,password:'Test-password-123!'});const token=new URL(mails.find(x=>x.to===email).text.match(/http[^\s]+/)[0]).hash.split('token=')[1];await call('auth/verify',{token});const r=await call('auth/login',{email,password:'Test-password-123!'});return {cookie:r.cookie,csrf:r.data.csrf,user:r.data.user};};
  return {app,db,mails,call,account,base};
}
test('schema rejects invalid workspaces; review intervals and retrieval use actual content',()=>{
  assert.throws(()=>validateWorkspace({...emptyWorkspace(),cards:[{id:'x',front:'q',back:'a',level:-1,due:0}]}));
  assert.throws(()=>validateWorkspace({...emptyWorkspace(),courses:[{id:'\" onclick=evil',title:'unsafe backup'}]}));
  const c={id:'c',front:'q',back:'a',due:0,level:0};assert.equal(reviewCard(c,'good',0).due,86400000);assert.equal(reviewCard(c,'again',0).due,600000);
  assert.equal(rankPassages([{id:'d',title:'Course',pages:[{number:1,text:'statistics regression'},{number:2,text:'history'}]}],'regression')[0].number,1);
});
test('actual DOCX export/import round trip and PPTX slide extraction',async()=>{
  const bytes=docx('测试标题','Evidence & clarity\n中文内容 <valid>');const d=await parseFile('note.docx',bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));assert.equal(d.pages[0].text,'测试标题');assert.ok(d.pages.some(x=>x.text.includes('中文内容 <valid>')));
  const slide='<p:sld><a:p><a:r><a:t>Hello</a:t></a:r><a:r><a:t> world</a:t></a:r></a:p></p:sld>';
  const zip=zipSync({'ppt/slides/slide2.xml':strToU8(slide),'ppt/slides/slide1.xml':strToU8(slide.replace('Hello','First'))});const p=await parseFile('slides.pptx',zip.buffer.slice(zip.byteOffset,zip.byteOffset+zip.byteLength));assert.equal(p.unit,'张');assert.equal(p.pages[0].text,'First world');assert.equal(p.pages.length,2);
});
test('verified registration, real sessions, user isolation and optimistic concurrency',async t=>{
  const f=await fixture(t),a=await f.account('alice@example.test'),b=await f.account('bob@example.test');
  assert.equal((await f.call('workspace')).status,401);assert.ok(a.cookie);assert.ok(a.csrf);
  const state=emptyWorkspace();state.drafts.push({id:'draft',title:'private',text:'private user document'});
  assert.equal((await f.call('workspace',{state,revision:0},a,'PUT')).status,200);
  assert.equal((await f.call('workspace',undefined,b)).data.state.drafts.length,0);
  assert.equal((await f.call('workspace',{state,revision:0},a,'PUT')).status,409);
  assert.equal((await f.call('admin/users',undefined,a)).status,403);
  assert.equal((await f.call('workspace',undefined,{cookie:'sf_session=fake'})).status,401);
});
test('cross-site writes, missing CSRF and disabled users cannot mutate account data',async t=>{
  const f=await fixture(t),a=await f.account('alice@example.test'),body={state:emptyWorkspace(),revision:0};
  assert.equal((await f.call('workspace',body,{...a,headers:{Origin:'https://attacker.test'}},'PUT')).status,403);
  assert.equal((await f.call('workspace',body,{cookie:a.cookie},'PUT')).status,403);
  f.db.prepare('UPDATE users SET enabled=0 WHERE id=?').run(a.user.id);
  assert.equal((await f.call('workspace',undefined,a)).status,401);
});
test('password reset invalidates sessions and tokens are single use',async t=>{
  const f=await fixture(t),a=await f.account('alice@example.test');
  await f.call('auth/recover',{email:'alice@example.test'});const token=f.mails.at(-1).text.match(/token=([^\s]+)/)[1];
  assert.equal((await f.call('auth/reset',{token,password:'new-secure-password-456'})).status,200);
  assert.equal((await f.call('workspace',undefined,a)).status,401);
  assert.equal((await f.call('auth/reset',{token,password:'new-secure-password-789'})).status,400);
});
test('explicit tutor sharing limits visibility and revoke also removes comments',async t=>{
  const f=await fixture(t),a=await f.account('alice@example.test'),b=await f.account('bob@example.test');f.db.prepare("UPDATE users SET role='tutor' WHERE id=?").run(b.user.id);
  const state=emptyWorkspace();state.documents.push({id:'doc',title:'Shared chapter',unit:'页',pages:[{number:1,text:'Selected course text'}]});
  await f.call('workspace',{state,revision:0},a,'PUT');const r=await f.call('shares',{docId:'doc',email:'bob@example.test'},a);assert.equal(r.status,200);
  assert.equal((await f.call('shares/'+r.data.id,undefined,b)).data.share.title,'Shared chapter');
  await f.call('shares/'+r.data.id+'/comments',{text:'Please clarify your argument'},b);
  assert.equal((await f.call('shares/'+r.data.id,undefined,a)).data.comments.length,1);
  assert.equal((await f.call('shares/'+r.data.id,{},b,'DELETE')).status,403);
  await f.call('shares/'+r.data.id,{},a,'DELETE');assert.equal((await f.call('shares/'+r.data.id,undefined,b)).status,404);
});
test('AI is unavailable without server configuration, never returns preset answers',async t=>{
  const f=await fixture(t),a=await f.account('alice@example.test');assert.equal((await f.call('config')).data.ai,false);
  assert.equal((await f.call('ai',{kind:'qa'},a)).status,503);
});

test('learning API ties institution roles, private submissions and published feedback together',async t=>{
  const f=await fixture(t),manager=await f.account('manager@example.test'),tutor=await f.account('tutor@example.test'),student=await f.account('student@example.test'),other=await f.account('other@example.test');
  f.db.prepare("UPDATE users SET role='admin' WHERE id=?").run(manager.user.id);
  const change=async(session,action,data)=>(await f.call('learning',{action,data},session));
  const org=(await change(manager,'organization.create',{title:'Test organization'})).data.id;
  for(const [s,role] of [[tutor,'teacher'],[student,'student'],[other,'student']])assert.equal((await change(manager,'organization.member',{org,email:s.user.email,role,features:['upload','practice']})).status,200);
  const course=(await change(tutor,'course.create',{title:'Methods',org})).data.id;
  for(const s of [student,other])await change(tutor,'course.member',{course,email:s.user.email});
  assert.equal((await change(student,'task.add',{course,title:'Forbidden',instructions:'x'})).status,400);
  const taskResult=await change(tutor,'task.add',{course,title:'Essay',instructions:'Explain research design'}),task=taskResult.data.state.tasks[0].id;
  await change(student,'submission.add',{task,text:'Private student submission'});
  assert.equal((await f.call('learning',undefined,other)).data.state.submissions.length,0);
  const sub=(await f.call('learning',undefined,tutor)).data.state.submissions[0].id;
  await change(tutor,'submission.review',{submission:sub,score:81,feedback:'Clarify your evidence',nextStep:'Review chapter two'});
  assert.equal((await f.call('learning',undefined,student)).data.state.submissions[0].score,81);
  assert.equal((await f.call('learning',{action:'course.create',data:{title:'CSRF'}},{cookie:student.cookie})).status,403);
  await change(manager,'organization.member',{org,email:tutor.user.email,role:'teacher',active:false});
  assert.equal((await f.call('learning',undefined,tutor)).data.state.courses.length,0);
});

test('writing API isolates accounts and detects concurrent overwrites',async t=>{
  const f=await fixture(t),a=await f.account('writer@example.test'),b=await f.account('reader@example.test');
  const body={state:{title:'Private draft',draftHtml:'<p>My own text</p>'},revision:0};
  assert.equal((await f.call('writing',body,a,'PUT')).status,200);
  assert.equal((await f.call('writing',undefined,b)).data.state,null);
  assert.equal((await f.call('writing',body,a,'PUT')).status,409);
});
test('AI backend enforces per-user quotas, idempotency and restores quota on upstream failure',async t=>{
  let calls=0;const f=await fixture(t,{env:{AI_API_KEY:'test-only',AI_MODEL:'test-model',AI_BASE_URL:'https://provider.example.test'},fetcher:async()=>{calls++;if(calls===1)return new Response('',{status:503});return Response.json({choices:[{message:{content:'A test-provider response'}}]});}}),a=await f.account('alice@example.test');
  f.db.prepare('UPDATE users SET ai_limit=1 WHERE id=?').run(a.user.id);
  const state=emptyWorkspace();state.drafts.push({id:'draft',title:'Argument',text:'This is student-authored text.'});await f.call('workspace',{state,revision:0},a,'PUT');
  const b={kind:'writing',question:'Review clarity',draftId:'draft',consent:true,requestId:'first-request-id-000000001'};
  assert.equal((await f.call('ai',b,a)).status,502);b.requestId='second-request-id-00000002';
  assert.equal((await f.call('ai',b,a)).status,200);assert.equal((await f.call('ai',b,a)).status,200);assert.equal(calls,2);
  assert.equal((await f.call('ai',{...b,requestId:'third-request-id-000000003'},a)).status,429);
});
