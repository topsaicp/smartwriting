export const emptyWorkspace = () => ({version:1,courses:[],documents:[],drafts:[],cards:[],assessments:[],notes:[],results:[]});
export function validateWorkspace(s) {
  if (!s || s.version !== 1) throw new Error('资料格式不受支持');
  const limits={courses:100,documents:100,drafts:100,cards:2000,assessments:500,notes:2000,results:300};
  const text=(v,n)=>typeof v==='string'&&v.length<=n;
  for(const [k,n] of Object.entries(limits)) {
    if(!Array.isArray(s[k])||s[k].length>n)throw new Error('资料数量超出限制：'+k);
    const ids=new Set();
    for(const x of s[k]) {if(!x||!text(x.id,100)||!/^[-A-Za-z0-9_]{1,100}$/.test(x.id)||ids.has(x.id))throw new Error('资料编号无效');ids.add(x.id);}
  }
  for(const x of s.courses)if(!text(x.title,200))throw new Error('课程名称无效');
  for(const x of s.documents){
    if(!text(x.title,200)||!Array.isArray(x.pages)||x.pages.length>300)throw new Error('文档格式无效');
    let total=0;for(const p of x.pages){if(!text(p.text,100000)||!Number.isSafeInteger(p.number)||p.number<1)throw new Error('文档内容无效');total+=p.text.length;}
    if(total>600000)throw new Error('单份文档文字过多');
  }
  for(const x of s.drafts)if(!text(x.title,200)||!text(x.text,100000))throw new Error('草稿格式无效');
  for(const x of s.cards)if(!text(x.front,1000)||!text(x.back,20000)||!Number.isFinite(x.due)||!Number.isFinite(x.level)||x.level<0||x.level>7)throw new Error('卡片格式无效');
  for(const x of s.assessments)if(!text(x.title,200)||!Number.isFinite(x.score)||!Number.isFinite(x.total)||x.total<=0||x.score<0||x.score>x.total||!text(x.feedback,10000))throw new Error('成绩格式无效');
  for(const x of s.notes)if(!text(x.text,20000))throw new Error('笔记格式无效');
  for(const x of s.results)if(!text(x.text,30000))throw new Error('结果格式无效');
  if(JSON.stringify(s).length>12000000)throw new Error('工作区已超过容量限制，请导出归档');
  return s;
}
export function reviewCard(card,rating,now=Date.now()) {
  if(!['again','good','easy'].includes(rating))throw new Error('无效的复习选项');
  const level=rating==='again'?0:Math.min(7,(card.level||0)+(rating==='easy'?2:1));
  const days=[0,1,3,7,14,30,60,90][level];
  return {...card,level,due:now+(level?days*86400000:600000),reviewed:now};
}
export function rankPassages(documents,question,limit=8) {
  const words=[...new Set(question.toLowerCase().match(/[a-z]{2,}|[\u4e00-\u9fff]{1,2}/g)||[])];
  const passages=[];
  for(const doc of documents)for(const p of doc.pages)for(let start=0;start<p.text.length;start+=1400){
    const text=p.text.slice(start,start+1600),lower=text.toLowerCase();
    passages.push({id:doc.id+':'+p.number+':'+start,title:doc.title,number:p.number,unit:doc.unit||'页',text,score:words.reduce((n,w)=>n+(lower.includes(w)?1:0),0)});
  }
  return passages.sort((a,b)=>b.score-a.score).slice(0,limit);
}
