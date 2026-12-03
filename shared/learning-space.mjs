export const emptyLearning=()=>({version:1,courses:[],documents:[],questions:[],attempts:[],tasks:[],submissions:[],notes:[],organizations:[],usage:[]});
export const defaults={courses:5,storage:100*1024*1024,pages:2000,seats:50};
const err=m=>{throw Error(m);};
const text=(v,n=200,required=true)=>{if(typeof v!=='string'||v.length>n||(required&&!v.trim()))err('请检查输入内容和长度');return v.trim();};
const id=()=>globalThis.crypto.randomUUID();
const member=(s,u,org)=>s.organizations.find(o=>o.id===org)?.members.find(m=>m.id===u.id&&m.active);
export const canManage=(s,u,c)=>!c.org?c.owner===u.id:!!(['manager','teacher'].includes(member(s,u,c.org)?.role)&&(member(s,u,c.org)?.role==='manager'||c.teachers.includes(u.id)));
export const canRead=(s,u,c)=>!c.deleted&&(canManage(s,u,c)||!!(c.org&&member(s,u,c.org)&&c.members.includes(u.id)));
const readDoc=(s,u,d)=>d.owner===u.id||d.shared&&d.courses.some(cid=>{const c=s.courses.find(c=>c.id===cid);return c&&canRead(s,u,c);});
export function accessCourse(s,u,cid,write=false){const c=s.courses.find(c=>c.id===cid);if(!c||!canRead(s,u,c)||write&&!canManage(s,u,c))err('课程不存在或没有操作权限');return c;}
export function allowance(s,u,org=''){
  const o=org?s.organizations.find(o=>o.id===org):null;if(org&&!member(s,u,org))err('机构席位未开通');
  const limit={...defaults,...o?.limits},owned=x=>org?x.org===org:!x.org&&x.owner===u.id;
  const docs=s.documents.filter(owned),month=new Date().toISOString().slice(0,7);
  return {limit,courses:s.courses.filter(c=>owned(c)&&!c.archived&&!c.deleted).length,storage:docs.reduce((n,d)=>n+d.size,0),pages:s.usage.filter(x=>x.month===month&&(org?x.org===org:!x.org&&x.owner===u.id)).reduce((n,x)=>n+x.pages,0),features:org?member(s,u,org).features:['upload','practice','ai']};
}
export function visibleLearning(s,u){
  const courses=s.courses.filter(c=>canRead(s,u,c)||c.deleted&&canManage(s,u,c)),ids=new Set(courses.filter(c=>!c.deleted).map(c=>c.id)),manage=cid=>{const c=courses.find(c=>c.id===cid);return c&&canManage(s,u,c);};
  const ownOrStaff=x=>x.owner===u.id||manage(x.course);
  return {...emptyLearning(),courses,documents:s.documents.filter(d=>readDoc(s,u,d)),questions:s.questions.filter(q=>ids.has(q.course)&&(q.published||manage(q.course))).map(q=>manage(q.course)||!courses.find(c=>c.id===q.course)?.org?q:((({answer,explanation,...safe})=>safe)(q))),attempts:s.attempts.filter(ownOrStaff),tasks:s.tasks.filter(t=>ids.has(t.course)),submissions:s.submissions.filter(ownOrStaff),notes:s.notes.filter(n=>n.owner===u.id),organizations:s.organizations.filter(o=>member(s,u,o.id)||u.role==='admin').map(o=>member(s,u,o.id)?.role==='manager'||u.role==='admin'?o:{...o,members:o.members.filter(m=>m.id===u.id)}),usage:s.usage.filter(x=>x.owner===u.id)};
}
export function changeLearning(s,u,action,b={},now=Date.now()){
  const created={id:id(),created:now};let result={ok:true};
  const course=()=>accessCourse(s,u,b.course),manage=()=>accessCourse(s,u,b.course,true);
  const writable=c=>{if(c.archived||c.deleted)err('请先恢复课程，再进行新增或修改');};
  if(action==='course.create'){
    const org=b.org||'';if(org&&!['manager','teacher'].includes(member(s,u,org)?.role))err('只有机构教师或管理员可以创建共享课程');
    const a=allowance(s,u,org);if(a.courses>=a.limit.courses)err('在学课程数量已达上限，请归档课程或联系管理员');
    const c={...created,title:text(b.title),code:text(b.code||'',40,false),term:text(b.term||'',50,false),language:text(b.language||'中英双语',30),exam:text(b.exam||'',20,false),goal:text(b.goal||'',2000,false),owner:u.id,org,teachers:[u.id],members:[],archived:false,deleted:false,sample:!!b.sample};s.courses.push(c);result.id=c.id;
  }else if(action==='course.update'){
    const c=manage();writable(c);for(const [k,n]of Object.entries({title:200,code:40,term:50,language:30,exam:20,goal:2000}))if(b[k]!==undefined)c[k]=text(b[k],n,k==='title');
  }else if(action==='course.archive'||action==='course.delete'||action==='course.restore'){
    let c=s.courses.find(c=>c.id===b.course);if(!c||!canManage(s,u,c))err('没有课程管理权限');
    if(action==='course.restore'){const a=allowance(s,u,c.org);if(a.courses>=a.limit.courses)err('在学课程数量已达上限');c.deleted=false;c.archived=false;}else if(action==='course.delete')c.deleted=true;else c.archived=true;
  }else if(action==='course.member'){
    const c=manage();if(!c.org)err('个人课程不开放机构成员');if(!member(s,{id:b.user},c.org))err('请先开通该用户的机构席位');
    const key=b.teacher?'teachers':'members';if(b.teacher&&!['manager','teacher'].includes(member(s,{id:b.user},c.org)?.role))err('该用户没有教师权限');if(!c[key].includes(b.user))c[key].push(b.user);
  }else if(action==='document.add'){
    const c=course();writable(c);const a=allowance(s,u,c.org);if(!a.features.includes('upload'))err('当前空间未开通资料上传');
    if(b.shared&&!canManage(s,u,c))err('只有课程教师可以发布共享资料');
    if(!Array.isArray(b.pages)||!b.pages.length||b.pages.length>300)err('资料页数无效');
    const pages=b.pages.map(p=>({number:p.number,text:text(p.text,600000)}));if(pages.some(p=>!Number.isSafeInteger(p.number)||p.number<1)||pages.reduce((n,p)=>n+p.text.length,0)>600000)err('资料内容过多或位置无效');
    if(!Number.isSafeInteger(b.size)||b.size<0||b.size>10485760)err('单文件最多10 MB');
    const hash=text(b.hash,100);const duplicate=s.documents.find(d=>d.hash===hash&&d.owner===u.id&&d.org===c.org);
    if(duplicate){if(!duplicate.courses.includes(c.id))duplicate.courses.push(c.id);result.id=duplicate.id;result.duplicate=true;return result;}
    const unit=['页','张','段'].includes(b.unit)?b.unit:'段',cost=unit==='段'?Math.max(1,Math.ceil(pages.reduce((n,p)=>n+p.text.length,0)/2000)):pages.length;
    if(a.storage+b.size>a.limit.storage)err('资料存储空间不足');if(a.pages+cost>a.limit.pages)err('本月资料解析额度不足');
    const d={...created,title:text(b.title),category:text(b.category||'课程资料',30),unit,pages,size:b.size,hash,owner:u.id,org:c.org,courses:[c.id],shared:!!b.shared,sample:!!c.sample};s.documents.push(d);s.usage.push({id:id(),owner:u.id,org:c.org,month:new Date(now).toISOString().slice(0,7),pages:cost,document:d.id});result.id=d.id;
  }else if(action==='document.link'){
    const c=course(),d=s.documents.find(d=>d.id===b.document&&d.owner===u.id);writable(c);if(!d||d.org!==c.org)err('只能关联同一计费空间中自己的资料');if(!d.courses.includes(c.id))d.courses.push(c.id);
  }else if(action==='document.remove'){
    const d=s.documents.find(d=>d.id===b.document&&d.owner===u.id);if(!d)err('没有资料管理权限');s.documents=s.documents.filter(x=>x.id!==d.id);
  }else if(action==='note.add'){
    const d=s.documents.find(d=>d.id===b.document&&readDoc(s,u,d));if(!d||!d.pages.some(p=>p.number===b.page))err('资料或来源位置不存在');s.notes.push({...created,owner:u.id,document:d.id,page:b.page,text:text(b.text,8000),kind:b.kind==='card'?'card':'note'});
  }else if(action==='question.add'){
    const c=manage();writable(c);const d=s.documents.find(d=>d.id===b.document&&d.courses.includes(c.id)&&readDoc(s,u,d));if(b.document&&(!d||!d.pages.some(p=>p.number===b.page)))err('题目来源无效');if(c.org&&d&&!d.shared)err('机构题目需使用课程共享资料');
    const options=Array.isArray(b.options)?b.options.map(x=>text(x,2000)):[];if(options.length<2||options.length>6||!Number.isInteger(b.answer)||b.answer<0||b.answer>=options.length)err('请填写2—6个选项并指定正确答案');
    s.questions.push({...created,course:c.id,owner:u.id,prompt:text(b.prompt,4000),options,answer:b.answer,explanation:text(b.explanation,4000),topic:text(b.topic||'综合',100),difficulty:['基础','巩固','进阶'].includes(b.difficulty)?b.difficulty:'基础',document:d?.id||'',page:d?b.page:0,published:!c.org,sample:!!c.sample});result.id=created.id;
  }else if(action==='question.publish'){
    const q=s.questions.find(q=>q.id===b.question);if(!q)err('题目不存在');accessCourse(s,u,q.course,true);q.published=!q.published;
  }else if(action==='attempt.add'){
    const c=course();writable(c);if(!allowance(s,u,c.org).features.includes('practice'))err('机构未开通练习权限');const q=s.questions.find(q=>q.id===b.question&&q.course===c.id&&q.published);if(!q||!Number.isInteger(b.answer)||b.answer<0||b.answer>=q.options.length)err('题目或答案无效');
    const attempt={...created,owner:u.id,course:c.id,question:q.id,topic:q.topic,correct:q.answer===b.answer,answer:b.answer,expected:q.answer,explanation:q.explanation};s.attempts.push(attempt);result.attempt=attempt;
  }else if(action==='task.add'){
    const c=manage();writable(c);s.tasks.push({...created,owner:u.id,course:c.id,title:text(b.title),instructions:text(b.instructions,8000),due:text(b.due||'',30,false),rubric:text(b.rubric||'',4000,false),maxScore:100});
  }else if(action==='submission.add'){
    const t=s.tasks.find(t=>t.id===b.task);if(!t)err('任务不存在');const c=accessCourse(s,u,t.course);writable(c);if(c.org&&!c.members.includes(u.id))err('只有该课程学生可提交作业');
    const old=s.submissions.find(x=>x.task===t.id&&x.owner===u.id);if(old?.status==='reviewed')err('已批改作业不能覆盖，请联系老师');const item={...(old||created),owner:u.id,name:u.name||'我',course:c.id,task:t.id,text:text(b.text,20000),status:'submitted',updated:now};if(old)Object.assign(old,item);else s.submissions.push(item);
  }else if(action==='submission.review'){
    const sub=s.submissions.find(x=>x.id===b.submission);if(!sub)err('提交不存在');const c=accessCourse(s,u,sub.course,true);if(!c.org||sub.owner===u.id)err('教师不能给自己评分');if(!Number.isFinite(b.score)||b.score<0||b.score>100)err('成绩应为0—100');Object.assign(sub,{score:b.score,feedback:text(b.feedback,8000),nextStep:text(b.nextStep||'',4000,false),status:'reviewed',reviewer:u.id,reviewed:now});
  }else if(action==='organization.create'){
    if(u.role!=='admin')err('只有平台管理员可以开通机构');s.organizations.push({...created,title:text(b.title),limits:{...defaults,courses:50},members:[{id:u.id,name:u.name,role:'manager',active:true,features:['upload','practice','ai']}]});result.id=created.id;
  }else if(action==='organization.member'){
    const o=s.organizations.find(o=>o.id===b.org);if(!o||(u.role!=='admin'&&member(s,u,o.id)?.role!=='manager'))err('没有机构管理权限');if(!['manager','teacher','student'].includes(b.role))err('成员角色无效');if(b.user===u.id&&(b.active===false||b.role!=='manager'))err('不能撤销自己的机构管理权限');
    const existing=o.members.find(m=>m.id===b.user),active=b.active!==false;if(active&&!existing?.active&&o.members.filter(m=>m.active).length>=o.limits.seats)err('机构席位已满');const features=(b.features||[]).filter(f=>['upload','practice','ai'].includes(f));const m={id:text(b.user,100),name:text(b.name,100),role:b.role,active,features};if(existing)Object.assign(existing,m);else o.members.push(m);
  }else err('未支持的操作');
  return result;
}
