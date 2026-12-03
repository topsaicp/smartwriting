(function(root){
  'use strict';
  const courseInfo=[{id:'methods',name:'研究方法',en:'Research Methods',originalScore:58},{id:'statistics',name:'应用统计学',en:'Applied Statistics',originalScore:64},{id:'writing',name:'学术写作',en:'Academic Writing',originalScore:68}];
  const students=[
    {id:'lin',name:'林同学',major:'商务数据分析',trend:[62,66,70,73,79,84],offsets:[-4,0,4],tasks:[[4,6],[3,5],[5,5]],mastery:[86,78,67,88,81],focus:'回归结果解释',feedback:'计算过程已较清楚。下一步需要说明模型假设，并将统计结果放回原始业务问题。',reply:'我准备把回归系数、置信区间与业务含义放在一起解释，再检查是否存在过度推断。'},
    {id:'chen',name:'陈同学',major:'学术英语写作',trend:[68,70,74,76,79,82],offsets:[-2,-4,6],tasks:[[4,6],[4,6],[6,6]],mastery:[76,82,72,91,69],focus:'段落衔接与引用表达',feedback:'文章的观点已经明确。请在每次引用后补充自己的解释，并检查段落之间的递进关系。',reply:'我会先写出每一段的中心句，再核对引用与中心判断是否对应。'},
    {id:'zhou',name:'周同学',major:'研究方法',trend:[55,58,60,65,68,71],offsets:[-1,-3,4],tasks:[[2,5],[2,5],[4,5]],mastery:[62,58,66,76,65],focus:'研究设计与因果判断',feedback:'优先收窄研究问题，明确研究对象和可获得的证据。相关关系与因果结论需要分别表述。',reply:'我还不太确定应该选择访谈还是问卷，希望在下次辅导中讨论研究设计。'},
    {id:'wang',name:'王同学',major:'市场营销研究',trend:[76,78,80,83,86,88],offsets:[-2,0,2],tasks:[[5,6],[6,7],[6,7]],mastery:[89,86,83,92,85],focus:'研究局限与结论边界',feedback:'分析结构较完整。建议补充测量与样本的局限，并说明结论适用于哪些情境。',reply:'我已整理样本来源、测量方法和适用范围，准备逐项检查结论。'}
  ];
  const labels=['研究设计','统计推断','结果解释','论证表达','引用规范'];
  const tasksByCourse={methods:['收窄研究问题','解释抽样依据','区分相关与因果'],statistics:['复习置信区间','解释检验结果','联系业务含义'],writing:['明确段落判断','解释引用作用','检查结论限定']};
  function getStudent(id){return students.find(s=>s.id===id)||students[0];}
  function summary(id,courseId='all'){
    const s=getStudent(id),ci=courseInfo.findIndex(c=>c.id===courseId),rows=ci<0?s.tasks:[s.tasks[ci]],done=rows.reduce((n,r)=>n+r[0],0),total=rows.reduce((n,r)=>n+r[1],0),active=rows.reduce((n,r)=>n+(r[1]>r[0]?1:0),0);
    const trend=s.trend.map(v=>v+(ci<0?0:s.offsets[ci]));
    return {student:s,trend,done,total,active,pending:total-done-active,progress:Math.round(done/total*100),latest:trend.at(-1),change:trend.at(-1)-trend[0],mastery:s.mastery.map((v,i)=>({label:labels[i],value:Math.min(100,Math.max(0,v+(ci<0?0:s.offsets[ci])))}))};
  }
  function calendar(id,courseId='all'){
    const idx=students.findIndex(s=>s.id===getStudent(id).id),ci=courseInfo.findIndex(c=>c.id===courseId),types=['资料阅读','写作修改','复习练习'];
    return Array.from({length:28},(_,i)=>{
      const d=new Date(Date.UTC(2026,10,6+i)),count=(i+idx)%6===0?0:(i*3+idx)%4+1;
      const events=Array.from({length:count},(_,j)=>({course:courseInfo[(i+j+idx)%3].id,type:types[(i+j)%3],minutes:10+((i+j*3)%5)*5})).filter(x=>ci<0||x.course===courseId);
      return {date:d.toISOString().slice(0,10),events,count:events.length,minutes:events.reduce((n,x)=>n+x.minutes,0)};
    });
  }
  function tasks(id,courseId='all'){
    const s=getStudent(id),out=[];
    courseInfo.forEach((c,i)=>{if(courseId!=='all'&&courseId!==c.id)return;const [done,total]=s.tasks[i];for(let n=0;n<total;n++)out.push({id:c.id+'-'+n,course:c.id,title:tasksByCourse[c.id][n%3]+(n>=3?' · 巩固练习':''),status:n<done?'completed':n===done?'active':'pending',topic:n%3,page:n%3});});return out;
  }
  function localStats(state){const s=state.learning||{};return {completed:Array.isArray(s.completedDays)?s.completedDays.length:0,quizzes:Array.isArray(s.quizHistory)?s.quizHistory:[],accepted:Array.isArray(state.accepted)?state.accepted.length:0,feedback:Object.keys(s.tutorNotes||{}).filter(k=>s.tutorNotes[k]).length};}
  function chartPoints(values){return values.map((v,i)=>({x:48+i*92,y:185-v*1.45,value:v}));}
  const api={courseInfo,students,labels,getStudent,summary,calendar,tasks,localStats,chartPoints};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SFAnalyticsModel=api;
})(typeof window==='undefined'?globalThis:window);
