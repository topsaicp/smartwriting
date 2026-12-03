const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titles={login:'欢迎回来',register:'创建学习账号',recover:'找回密码',reset:'设置新密码',verify:'验证邮箱'};
const labels={login:'登录',register:'创建账号',recover:'发送重置邮件',reset:'保存新密码',verify:'确认验证邮箱'};
const input=(name,label,type='text',extra='')=>`<label class="auth-field">${label}<span class="auth-input"><input name="${name}" type="${type}" required ${extra}>${type==='password'?`<button type="button" class="auth-reveal" data-password="${name}" aria-label="显示${label}">显示</button>`:''}</span></label>`;

export function createAuth({root,api,status,login,refresh}){
  let screen='login',notice='',token='',pending=false;
  function render(next){
    if(next)screen=next;
    const {ready,registration,verificationRequired,recovery,accountAppUrl,previewUrl}=status();
    const available=ready&&(screen!=='register'||registration)&&(!['recover','reset'].includes(screen)||recovery);
    const message=!ready?'账号服务尚未连接，暂时无法提交注册或登录。':screen==='register'&&!registration?'当前暂未开放注册。':screen==='recover'&&!recovery?'邮件服务尚未开通，请联系管理员协助找回账号。':'';
    const subtitle={login:'进入你的课程、资料与写作工作台。',register:verificationRequired?'填写信息，验证邮箱后开始学习。':'填写信息，注册成功后即可登录。',recover:'填写注册邮箱，我们将发送密码重置链接。',reset:'设置新密码后，需要重新登录。',verify:'确认后将完成邮箱验证。'}[screen];
    root.innerHTML=`<main class="auth-page"><section class="auth-story"><a class="auth-brand" href="#login"><img src="./favicon.svg" alt="" width="40" height="40"><span>慧策学伴<small>SCHOLARFLOW</small></span></a><span class="auth-eyebrow">READ · THINK · WRITE</span><h1>让每一次学习，<br>都有清晰的方向。</h1><p class="auth-intro">从读懂一份资料，到写清一个观点。<br>把课程、写作与复习，自然连接起来。</p><div class="auth-features"><article><span>01</span><div><h2>课程与资料</h2><p>归集课件、教材与笔记，梳理知识重点。</p></div></article><article><span>02</span><div><h2>写作与表达</h2><p>组织论证、管理引用，持续完善自己的文稿。</p></div></article><article><span>03</span><div><h2>练习与反馈</h2><p>结合题库、教师反馈与学情记录，安排下一步。</p></div></article></div><p class="auth-footnote">理解更深入，表达更清晰。</p></section><section class="auth-card" aria-labelledby="auth-title"><nav class="auth-tabs" aria-label="账号入口"><button data-screen="login" ${screen==='login'?'aria-current="page"':''}>登录</button><button data-screen="register" ${screen==='register'?'aria-current="page"':''}>注册</button></nav><h2 id="auth-title">${titles[screen]}</h2><p class="auth-subtitle">${subtitle}</p>${notice?`<p class="auth-success" role="status">${esc(notice)}</p>`:''}${message?`<p class="auth-notice" role="status">${message}</p>`:''}${accountAppUrl&&!ready?`<a class="button btn-primary auth-submit" href="${esc(accountAppUrl)}">前往账号服务</a>`:''}<form data-auth-form novalidate>${screen==='register'?input('name','姓名','text','autocomplete="name" maxlength="80"'):''}${['login','register','recover'].includes(screen)?input('email','邮箱','email','autocomplete="username" maxlength="254" placeholder="name@example.com"'):''}${['login','register','reset'].includes(screen)?input('password',screen==='reset'?'新密码':'密码','password',`autocomplete="${screen==='login'?'current-password':'new-password'}" minlength="12" maxlength="128" placeholder="至少 12 个字符"`):''}${['register','reset'].includes(screen)?input('confirm','确认密码','password','autocomplete="new-password" minlength="12" maxlength="128"'):''}${screen==='register'?`<p class="auth-hint">${verificationRequired?'注册后请查收验证邮件。':'当前无需邮箱验证，请填写你常用的邮箱。'}</p>`:''}<p class="auth-error" role="alert"></p><button class="button btn-primary auth-submit" type="submit" ${available?'':'disabled'}>${labels[screen]}</button></form><div class="auth-links">${screen==='login'?'<button data-screen="recover">忘记密码？</button>':screen!=='register'?'<button data-screen="login">返回登录</button>':''}${!ready?'<button data-reconnect>重新连接</button>':''}</div>${!ready&&previewUrl?`<a class="button btn-secondary auth-submit" href="${esc(previewUrl)}">查看工作台内容</a>`:''}<p class="auth-security">账号独立保存学习记录 · 功能按身份授权</p></section></main>`;
    root.querySelectorAll('[data-screen]').forEach(button=>button.onclick=()=>{if(pending)return;notice='';token='';history.replaceState(null,'','#'+button.dataset.screen);render(button.dataset.screen);});
    root.querySelector('[data-reconnect]')?.addEventListener('click',()=>refresh());
    root.querySelectorAll('[data-password]').forEach(button=>button.onclick=()=>{const el=root.querySelector(`[name="${button.dataset.password}"]`),show=el.type==='password';el.type=show?'text':'password';button.textContent=show?'隐藏':'显示';button.setAttribute('aria-label',(show?'隐藏':'显示')+(button.dataset.password==='confirm'?'确认密码':'密码'));});
    root.querySelector('form').onsubmit=async event=>{
      event.preventDefault();if(pending||!available)return;
      const form=event.currentTarget,error=root.querySelector('.auth-error'),button=form.querySelector('[type=submit]');
      error.textContent='';if(!form.reportValidity())return;
      const values=Object.fromEntries(new FormData(form));
      if(['register','reset'].includes(screen)&&values.password!==values.confirm){error.textContent='两次输入的密码不一致，请重新确认。';return;}
      if(screen==='register'&&!values.name.trim()){error.textContent='请填写姓名。';return;}
      pending=true;button.disabled=true;button.textContent='正在处理…';
      try{
        if(screen==='login'){await login(await api('auth/login',{email:values.email,password:values.password}));return;}
        if(screen==='register'){
          const result=await api('auth/register',{name:values.name,email:values.email,password:values.password});
          notice=result.verificationRequired?'请查收邮箱验证邮件，完成验证后登录。':'注册成功，请使用邮箱和密码登录。';screen='login';
        }else if(screen==='recover'){
          await api('auth/recover',{email:values.email});notice='如账号符合找回条件，重置邮件将发送至该邮箱。';
        }else if(screen==='reset'){
          await api('auth/reset',{token,password:values.password});token='';notice='密码已更新，请重新登录。';screen='login';
        }else if(screen==='verify'){
          await api('auth/verify',{token});token='';notice='邮箱验证成功，请登录。';screen='login';
        }
        history.replaceState(null,'','#'+screen);render();
      }catch(err){error.textContent=err.message||'暂时无法完成，请稍后重试。';button.disabled=false;button.textContent=labels[screen];}
      finally{pending=false;}
    };
  }
  return {render,setLink(kind,value){screen=kind;token=value;},setNotice(text){notice=text;}};
}
