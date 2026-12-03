(function (root) {
  'use strict';
  const DAY = 86400000;
  const limits = {trial:{writing:3000,pages:20,qa:10,review:3},personal:{writing:50000,pages:300,qa:200,review:30}};
  const products = {
    month:{name:'个人学习版 · 30天',price:7900,days:30},
    semester:{name:'个人学习版 · 120天',price:24900,days:120},
    extra:{name:'问答加量包 · 50次',price:1900,days:30}
  };
  function create(now=Date.now()) {
    return {version:2,name:'林同学',personal:{kind:'trial',start:now,expires:now+7*DAY},addons:[],orders:[],usage:[],scenarios:{},audit:[],
      institution:{name:'远航留学 · 示例机构',seats:50,start:now,expires:now+120*DAY,students:[
        {id:'lin',name:'林同学',course:'Research Methods',active:true,features:['writing','pages','qa','review']},
        {id:'chen',name:'陈同学',course:'Academic Writing',active:true,features:['writing','pages','qa','review']},
        {id:'zhou',name:'周同学',course:'Research Methods',active:false,features:['writing','pages','qa','review']},
        {id:'wang',name:'王同学',course:'Marketing Research',active:true,features:['writing','pages','qa','review']}
      ]}};
  }
  function entitlement(s,actor,now=Date.now()) {
    const org=actor==='orgstudent', person=s.personal, student=s.institution.students.find(x=>x.id==='lin');
    const start=org?s.institution.start:person.start, expires=org?s.institution.expires:person.expires;
    const kind=org?'institution':person.kind, cycle=kind==='trial'?0:Math.max(0,Math.floor((now-start)/(30*DAY)));
    const period=start+cycle*30*DAY, allowed=['personal','orgstudent'].includes(actor);
    const active=allowed && expires>now && (!org||student.active) && s.scenarios[actor]!=='expired';
    const base={...(kind==='trial'?limits.trial:limits.personal)}, used={writing:0,pages:0,qa:0,review:0};
    s.usage.filter(x=>x.actor===actor&&x.period===period).forEach(x=>used[x.metric]+=x.baseAmount);
    const bonus=actor==='personal'?s.addons.filter(x=>x.expires>now).reduce((n,x)=>n+x.remaining,0):0;
    const remaining={};Object.keys(base).forEach(k=>remaining[k]=active&&s.scenarios[actor]!=='exhausted'?Math.max(0,base[k]-used[k])+(k==='qa'?bonus:0):0);
    return {active,kind,start,expires,period,nextReset:Math.min(period+30*DAY,expires),base,used,remaining,bonus,features:org?student.features:Object.keys(base),assigned:!org||student.active};
  }
  function consume(s,actor,metric,amount,now=Date.now()) {
    const e=entitlement(s,actor,now);
    if(!Number.isInteger(amount)||amount<=0||!(metric in e.base))return {ok:false,reason:'invalid'};
    if(!e.active)return {ok:false,reason:'expired'};
    if(!e.features.includes(metric))return {ok:false,reason:'permission'};
    if(e.remaining[metric]<amount)return {ok:false,reason:'quota'};
    const baseAmount=Math.min(amount,Math.max(0,e.base[metric]-e.used[metric]));let extra=amount-baseAmount;
    if(extra>0)for(const addon of s.addons.filter(x=>x.expires>now).sort((a,b)=>a.expires-b.expires)){const take=Math.min(extra,addon.remaining);addon.remaining-=take;extra-=take;if(!extra)break;}
    s.usage.unshift({id:'USE-'+now+'-'+s.usage.length,actor,metric,amount,baseAmount,period:e.period,at:now});
    return {ok:true};
  }
  function order(s,actor,sku,channel,now=Date.now()) {
    if(actor!=='personal'||!products[sku])return {ok:false,reason:'role'};
    const e=entitlement(s,actor,now);
    if(sku==='extra'&&(!e.active||e.kind==='trial'))return {ok:false,reason:'membership'};
    const p=products[sku], item={id:'DEMO-'+now+'-'+(s.orders.length+1),sku,name:p.name,price:p.price,channel,status:'pending',created:now,owner:actor,returnView:'service'};
    s.orders.unshift(item);return {ok:true,order:item};
  }
  function complete(s,id,now=Date.now()) {
    const o=s.orders.find(x=>x.id===id);if(!o)return {ok:false};
    if(o.status==='paid')return {ok:true,duplicate:true};
    if(o.status!=='pending')return {ok:false};
    if(now-o.created>=15*60000){o.status='closed';return {ok:false,reason:'closed'};}
    if(o.sku==='extra'&&(!entitlement(s,'personal',now).active||s.personal.kind==='trial'))return {ok:false,reason:'membership'};
    o.before=JSON.parse(JSON.stringify({personal:s.personal,addons:s.addons}));
    if(o.sku==='extra')s.addons.push({orderId:o.id,remaining:50,expires:Math.min(now+30*DAY,s.personal.expires)});
    else {const ongoing=s.personal.kind==='personal'&&s.personal.expires>now;s.personal={kind:'personal',start:ongoing?s.personal.start:now,expires:(ongoing?s.personal.expires:now)+products[o.sku].days*DAY};}
    o.status='paid';o.paidAt=now;s.scenarios.personal='normal';return {ok:true};
  }
  function cancel(s,id){const o=s.orders.find(x=>x.id===id);if(o?.status==='pending'){o.status='closed';return true;}return false;}
  function refund(s,id,now=Date.now()) {
    const o=s.orders.find(x=>x.id===id);if(!o||o.status!=='paid')return {ok:false};
    const newer=s.orders.some(x=>['paid','refund_requested'].includes(x.status)&&x.paidAt>o.paidAt);
    const used=s.usage.some(x=>x.actor===o.owner&&x.at>=o.paidAt);
    if(newer||used){o.status='refund_requested';return {ok:true,pending:true};}
    s.personal=JSON.parse(JSON.stringify(o.before.personal));s.addons=JSON.parse(JSON.stringify(o.before.addons));o.status='refunded';o.refundedAt=now;return {ok:true,pending:false};
  }
  function assign(s,actor,id,active,now=Date.now()) {
    if(actor!=='admin')return {ok:false,reason:'role'};
    const student=s.institution.students.find(x=>x.id===id);if(!student)return {ok:false};
    if(active&&!student.active&&s.institution.students.filter(x=>x.active).length>=s.institution.seats)return {ok:false,reason:'seats'};
    student.active=active;s.audit.unshift({at:now,text:student.name+(active?'：已开通席位':'：已暂停席位')});return {ok:true};
  }
  const api={DAY,limits,products,create,entitlement,consume,order,complete,cancel,refund,assign};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SFBilling=api;
})(typeof window==='undefined'?globalThis:window);
