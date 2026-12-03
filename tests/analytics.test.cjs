const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../prototype/analytics-model.js');
test('cohort totals match proposed data and all task charts reconcile with task lists',()=>{
  const expected=[[12,16,75,84],[14,18,78,82],[8,15,53,71],[17,20,85,88]];
  M.students.forEach((s,i)=>{const d=M.summary(s.id);assert.deepEqual([d.done,d.total,d.progress,d.latest],expected[i]);
    for(const course of ['all',...M.courseInfo.map(c=>c.id)]){const summary=M.summary(s.id,course),tasks=M.tasks(s.id,course);assert.equal(summary.total,tasks.length);assert.equal(summary.done,tasks.filter(x=>x.status==='completed').length);assert.equal(summary.active,tasks.filter(x=>x.status==='active').length);assert.equal(summary.pending,tasks.filter(x=>x.status==='pending').length);assert.equal(summary.total,summary.done+summary.active+summary.pending);}
  });
});
test('aggregate grade is the equal-weight course average at every date',()=>{
  for(const student of M.students)for(let i=0;i<6;i++){const average=M.courseInfo.reduce((n,c)=>n+M.summary(student.id,c.id).trend[i],0)/3;assert.equal(average,M.summary(student.id).trend[i]);}
});
test('calendar details reconcile with chart counts and filters',()=>{
  for(const student of M.students){const days=M.calendar(student.id);assert.equal(days.length,28);assert.equal(new Set(days.map(d=>d.date)).size,28);for(const d of days){assert.equal(d.count,d.events.length);assert.equal(d.minutes,d.events.reduce((n,e)=>n+e.minutes,0));}
    for(const c of M.courseInfo){const filtered=M.calendar(student.id,c.id);assert.ok(filtered.every(d=>d.events.every(e=>e.course===c.id)));assert.equal(filtered.reduce((n,d)=>n+d.count,0),days.flatMap(d=>d.events).filter(e=>e.course===c.id).length);}}
});
test('local quiz and completion events do not change simulated historic grades',()=>{
  const original=JSON.stringify(M.summary('lin')),state={accepted:['s1'],learning:{completedDays:['methods-0-0'],quizHistory:[{course:'methods',correct:2,total:3,at:1}],tutorNotes:{methods:'Comment'}}};
  assert.deepEqual(M.localStats(state),{completed:1,quizzes:state.learning.quizHistory,accepted:1,feedback:1});assert.equal(JSON.stringify(M.summary('lin')),original);
});
test('chart coordinates preserve scale and each point represents its score',()=>{
  const values=[0,20,40,60,80,100],p=M.chartPoints(values);assert.equal(p[0].y,185);assert.equal(p[5].y,40);assert.equal(p[0].x,48);assert.equal(p[5].x,508);assert.ok(p.every((x,i)=>x.value===values[i]));
});
test('original teaching and reference source remains equivalent to preserved archive',()=>{
  const crypto=require('node:crypto');const file=fs.readFileSync(path.join(__dirname,'../prototype/sample-data.js'),'utf8').replace(/\r\n/g,'\n');
  const expected=fs.readFileSync(path.join(__dirname,'core-data.sha256'),'utf8').trim();assert.equal(crypto.createHash('sha256').update(file).digest('hex'),expected);
  const index=fs.readFileSync(path.join(__dirname,'../prototype/index.html'),'utf8');for(const f of ['app.js','learning.js','commerce.js','analytics.js'])assert.ok(index.includes(f));
});
