import test from 'node:test';
import assert from 'node:assert/strict';
import {learningReport,sampleReport} from '../shared/learning-report.mjs';
test('TXT report respects selected course and includes feedback without exposing another course',()=>{
  const state={courses:[{id:'a',title:'研究方法'},{id:'b',title:'另一课程'}],tasks:[{id:'t',title:'研究设计'}],attempts:[{course:'a',topic:'问题设计',correct:false,created:0},{course:'a',topic:'问题设计',correct:true,created:1},{course:'b',topic:'其他知识点',correct:true,created:1}],submissions:[{course:'a',task:'t',name:'学生甲',status:'reviewed',score:75,feedback:'补充研究问题',nextStep:'复习第一章',created:1},{course:'b',task:'other',name:'不应导出',status:'submitted'}]};
  const text=learningReport(state,'a',new Date('2026-12-03T10:00:00Z'));
  assert.ok(text.startsWith('\uFEFF慧策学伴'));
  for(const value of ['研究方法','练习次数：2','50%','补充研究问题','复习第一章','75/100','问题设计'])assert.ok(text.includes(value));
  for(const value of ['另一课程','不应导出','其他知识点'])assert.ok(!text.includes(value));
});
test('empty reports do not invent scores; sample exports retain explicit data provenance',()=>{
  const empty=learningReport({courses:[],attempts:[],submissions:[],tasks:[]});
  assert.ok(empty.includes('练习正确率：暂无数据'));
  const sample=sampleReport({notice:'模拟教学数据，不代表真实学生',asOf:'2026-12-03',student:'例子',course:'统计学',stageScores:[{date:'12-01',score:72}],tasks:{total:3,completed:1,active:1,pending:1},mastery:[{label:'推断',value:60}],activity:[],feedback:'继续练习'});
  for(const s of ['模拟教学数据','72/100','推断：60%','继续练习'])assert.ok(sample.includes(s));
});
