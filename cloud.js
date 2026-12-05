(function(){
const cfg=window.FIREBASE_CONFIG;
if(!cfg||!cfg.apiKey||!cfg.projectId)return;
const V='10.12.2',B='https://www.gstatic.com/firebasejs/'+V+'/';
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
let user=null,db=null,auth=null,timer=null,busy=false;
const TW=window.TW={ready:false,failed:false,status:'',last:0,
  get user(){return user},
  open(){openM()},
  sync(){pull()},
  async out(){const anon=user&&user.isAnonymous;if(confirm(anon?'إذا خرجت من حساب الضيف لن تقدر ترجع لتقدمه المحفوظ في السحابة. تقدمك على هذا الجهاز يبقى. تكمل؟':'تسجيل الخروج؟ تقدمك محفوظ في حسابك وعلى جهازك.'))await signOut()}
};

function ui(msg){TW.status=msg||'';try{if(location.hash==='#me'&&window.Me)window.Me()}catch(e){}}

function merge(c){
  if(!c||typeof c!=='object')return false;
  const local=ST,th=local.th;
  const cloudWins=(c.stars||0)>(local.stars||0);
  const next=cloudWins?Object.assign({},local,c):Object.assign({},c,local);
  if(th)next.th=th;else delete next.th;
  const changed=JSON.stringify(next)!==JSON.stringify(local);
  ST=next;
  return changed;
}

async function push(){
  if(!user||!db)return;
  try{await db.collection('users').doc(user.uid).set({st:JSON.stringify(ST),t:Date.now()});TW.last=Date.now();ui()}
  catch(e){ui('⚠️ تعذّر الحفظ، تأكد من الإنترنت')}
}

async function pull(){
  if(busy||!user)return;busy=true;ui('⏳ جارٍ المزامنة...');
  try{
    const d=await db.collection('users').doc(user.uid).get();
    if(d.exists){
      let c={};try{c=JSON.parse(d.data().st||'{}')}catch(e){}
      if(merge(c)){try{localStorage.setItem('tafawaq',JSON.stringify(ST))}catch(e){}try{theme();R()}catch(e){}}
    }
    await push();
  }catch(e){ui('⚠️ تعذّرت المزامنة، تأكد من الإنترنت')}
  busy=false;
}

window.onSave=()=>{if(!user)return;clearTimeout(timer);timer=setTimeout(push,2500)};
addEventListener('visibilitychange',()=>{if(document.hidden&&user){clearTimeout(timer);push()}});

const ERR={
 'auth/invalid-email':'صيغة البريد غير صحيحة',
 'auth/invalid-credential':'البريد أو كلمة المرور غير صحيحة',
 'auth/user-not-found':'البريد أو كلمة المرور غير صحيحة',
 'auth/wrong-password':'البريد أو كلمة المرور غير صحيحة',
 'auth/email-already-in-use':'هذا البريد مسجّل من قبل، اضغط «دخول»',
 'auth/weak-password':'كلمة المرور ضعيفة (٦ أحرف على الأقل)',
 'auth/network-request-failed':'تأكد من اتصال الإنترنت',
 'auth/too-many-requests':'محاولات كثيرة، جرّب بعد قليل',
 'auth/operation-not-allowed':'الدخول بالرابط غير مفعّل في Firebase',
 'auth/unauthorized-continue-uri':'نطاق الموقع غير مضاف في Firebase (Authorized domains)',
 'auth/invalid-action-code':'الرابط منتهي أو مستخدم من قبل، اطلب رابطًا جديدًا',
 'auth/expired-action-code':'انتهت صلاحية الرابط، اطلب رابطًا جديدًا',
 'auth/quota-exceeded':'وصلنا حد الإرسال اليومي، جرّب بكرة أو ادخل بحساب Google',
 'auth/credential-already-in-use':'هذا الحساب مرتبط بحساب آخر',
 'auth/missing-password':'اكتب كلمة المرور'
};
const errMsg=e=>ERR[e&&e.code]||('تعذّر تنفيذ العملية'+(e&&e.code?' ('+e.code+')':''));

async function afterAuth(){user=auth.currentUser;ui();await pull()}

async function google(){
  const p=new firebase.auth.GoogleAuthProvider();
  try{
    if(user&&user.isAnonymous){
      try{await user.linkWithPopup(p)}
      catch(e){
        if(e.code==='auth/credential-already-in-use'&&e.credential){await auth.signInWithCredential(e.credential)}
        else throw e;
      }
    }else{await auth.signInWithPopup(p)}
    await afterAuth();
  }catch(e){
    if(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request')return;
    if(e.code==='auth/popup-blocked'||e.code==='auth/operation-not-supported-in-this-environment'){try{await auth.signInWithRedirect(p);return}catch(_){}}
    throw e;
  }
}
async function guest(){await auth.signInAnonymously();await afterAuth()}

const API=(window.TW_API||'').replace(/\/+$/,''),CODE=!!API;
async function api(action,body){
  // طلب بسيط (text/plain) حتى يمر مع Google Apps Script بدون preflight
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),60000);
  try{
    const r=await fetch(API,{method:'POST',body:JSON.stringify(Object.assign({action},body)),signal:ctl.signal});
    let j={};try{j=await r.json()}catch(e){}
    if(!r.ok||j.error){const e=new Error(j.error||('http_'+r.status));e.api=j;throw e}
    return j;
  }finally{clearTimeout(t)}
}
function apiMsg(e){
  const j=(e&&e.api)||{},k=e&&e.message;
  if(e&&e.name==='AbortError')return 'الخدمة تأخرت في الرد، حاول مرة ثانية';
  if(k==='bad_email')return 'صيغة البريد غير صحيحة';
  if(k==='wait')return 'انتظر '+(j.retry||60)+' ثانية قبل إعادة الإرسال';
  if(k==='too_many')return 'محاولات كثيرة، جرّب بعد ساعة';
  if(k==='mail_failed')return 'تعذّر إرسال الإيميل، جرّب لاحقًا';
  if(k==='busy')return 'الخدمة مشغولة اليوم، جرّب بكرة أو ادخل بحساب Google';
  if(k==='expired')return 'انتهت صلاحية الكود، اطلب كودًا جديدًا';
  if(k==='wrong')return 'الكود غير صحيح'+(j.left?' (المتبقي '+j.left+' محاولات)':'، اطلب كودًا جديدًا');
  if(k==='locked')return 'محاولات كثيرة، اطلب كودًا جديدًا';
  if(e&&e.code)return errMsg(e);
  return 'تعذّر الاتصال بالخدمة، تأكد من الإنترنت';
}

function closeM(){const o=document.getElementById('authm');if(o)o.remove()}
function openM(){
  closeM();
  if(CODE)fetch(API,{mode:'no-cors'}).catch(()=>{});
  let dark=false;try{dark=isDark()}catch(e){}
  const bg=dark?'#1e2530':'#fff',fg=dark?'#eef2f7':'#17212b',bd=dark?'#3a4656':'#cfd8e3',mut=dark?'#9fb0c3':'#5b6b7c';
  const anon=user&&user.isAnonymous;
  const o=document.createElement('div');o.id='authm';
  o.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:Tajawal,system-ui,sans-serif';
  const inp=`width:100%;box-sizing:border-box;padding:12px;margin:5px 0;border-radius:12px;border:1.5px solid ${bd};background:transparent;color:${fg};font:600 16px inherit;direction:ltr;text-align:left`;
  const b1='width:100%;padding:12px;margin:5px 0;border:0;border-radius:12px;font:800 15px inherit;cursor:pointer;background:#1565c0;color:#fff';
  const b2=`width:100%;padding:11px;margin:5px 0;border-radius:12px;font:800 15px inherit;cursor:pointer;background:transparent;color:${fg};border:1.5px solid ${bd}`;
  const lnk='border:0;background:none;color:#1565c0;font:700 13px inherit;cursor:pointer;padding:6px 0';
  o.innerHTML=`<div dir="rtl" style="background:${bg};color:${fg};width:100%;max-width:380px;border-radius:20px;padding:20px;max-height:92vh;overflow:auto">
  <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">${anon?'اربط حسابك لحفظ تقدمك':'تسجيل الدخول'}</b><button id="am_x" style="border:0;background:none;color:${fg};font-size:22px;cursor:pointer">✕</button></div>
  <p style="color:${mut};font-size:13px;margin:6px 0 10px">${anon?'أنت الآن ضيف. سجّل دخولك وبندمج تقدمك الحالي مع حسابك.':'احفظ تقدمك وكمّل من أي جهاز.'}</p>
  <button id="am_g" style="${b2}">🔵 المتابعة بحساب Google</button>
  <div style="text-align:center;color:${mut};font-size:12px;margin:8px 0">${CODE?'أو بكود يوصلك على الإيميل':'أو برابط تأكيد يوصلك على الإيميل'}</div>
  <div id="am_s1">
    <input id="am_e" type="email" placeholder="البريد الإلكتروني" autocomplete="email" style="${inp}">
    <button id="am_send" style="${b1}">${CODE?'أرسل لي كود التحقق':'أرسل لي رابط الدخول'}</button>
  </div>
  <div id="am_s2" style="display:none">
    ${CODE?`<p style="font-size:13px;margin:4px 0;color:${mut}">أرسلنا كودًا من ٦ أرقام إلى <b id="am_to" style="direction:ltr;unicode-bidi:embed;color:${fg}"></b></p>
    <input id="am_c" type="text" inputmode="numeric" maxlength="6" placeholder="------" autocomplete="one-time-code" style="${inp};text-align:center;letter-spacing:8px;font-size:24px">
    <button id="am_ver" style="${b1}">تأكيد ودخول</button>`:`<p style="font-size:14px;margin:6px 0">أرسلنا رابط الدخول إلى <b id="am_to" style="direction:ltr;unicode-bidi:embed"></b></p>
    <p style="font-size:13px;margin:4px 0;color:${mut}">افتح الإيميل واضغط الرابط وترجع للموقع مسجّل دخولك. إذا ما وصلك، تفقد الرسائل غير المهمة (Spam).</p>`}
    <div style="display:flex;justify-content:space-between"><button id="am_re" style="${lnk}" disabled>إعادة الإرسال</button><button id="am_bk" style="${lnk}">تغيير البريد</button></div>
  </div>
  ${anon?`<button id="am_out" style="${b2};margin-top:10px">خروج من حساب الضيف</button>`:`<div style="border-top:1px solid ${bd};margin-top:10px;padding-top:8px"><button id="am_gu" style="${b2}">👤 المتابعة كضيف بدون حساب</button></div>`}
  <div id="am_m" style="min-height:20px;margin-top:6px;font-size:13px;font-weight:700;color:#d32f2f"></div></div>`;
  document.body.appendChild(o);
  const $$=s=>o.querySelector(s),msg=(t,ok)=>{const m=$$('#am_m');m.textContent=t;m.style.color=ok?'#2e7d32':'#d32f2f'};
  const run=async f=>{msg('⏳ لحظة...',true);try{await f();closeM()}catch(e){msg(errMsg(e))}};
  o.addEventListener('click',e=>{if(e.target===o)closeM()});
  $$('#am_x').onclick=closeM;
  $$('#am_g').onclick=()=>run(google);
  if($$('#am_gu'))$$('#am_gu').onclick=()=>run(guest);
  if($$('#am_out'))$$('#am_out').onclick=async()=>{
    if(confirm('إذا خرجت من حساب الضيف لن تقدر ترجع لتقدمه المحفوظ في السحابة. تقدمك على هذا الجهاز يبقى. تكمل؟')){await signOut();closeM()}
  };

  let email='',cd=0,iv=null;
  const tick=()=>{const b=$$('#am_re');if(!b||!o.isConnected){clearInterval(iv);return}
    if(cd>0){b.disabled=true;b.textContent='إعادة الإرسال بعد '+cd+' ث';cd--}else{b.disabled=false;b.textContent='إعادة الإرسال';clearInterval(iv)}};
  const startCd=()=>{cd=60;clearInterval(iv);tick();iv=setInterval(tick,1000)};
  const send=async()=>{
    const v=$$('#am_e').value.trim().toLowerCase();
    if(!v){msg('اكتب بريدك أولاً');return}
    const b=$$('#am_send'),r=$$('#am_re');b.disabled=true;r.disabled=true;
    msg('⏳ جارٍ الإرسال...',true);
    try{
      if(CODE){await api('send',{email:v})}
      else{
        await auth.sendSignInLinkToEmail(v,{url:location.origin+location.pathname,handleCodeInApp:true});
        try{localStorage.setItem('tw_email',v)}catch(e){}
      }
      email=v;$$('#am_to').textContent=v;
      $$('#am_s1').style.display='none';$$('#am_s2').style.display='block';
      msg('');startCd();
      if(CODE)setTimeout(()=>{const c=$$('#am_c');if(c)c.focus()},50);
    }catch(e){msg(CODE?apiMsg(e):errMsg(e));r.disabled=cd>0}
    finally{b.disabled=false}
  };
  $$('#am_send').onclick=send;
  $$('#am_e').addEventListener('keydown',e=>{if(e.key==='Enter')send()});
  $$('#am_re').onclick=()=>{$$('#am_e').value=email;send()};
  $$('#am_bk').onclick=()=>{$$('#am_s2').style.display='none';$$('#am_s1').style.display='block';if($$('#am_c'))$$('#am_c').value='';msg('')};
  if(CODE){
    const verify=async()=>{
      const code=$$('#am_c').value.trim();
      if(code.replace(/\D/g,'').length!==6){msg('اكتب الكود المكوّن من ٦ أرقام');return}
      const b=$$('#am_ver');b.disabled=true;msg('⏳ جارٍ التحقق...',true);
      try{
        const r=await api('verify',{email,code});
        await auth.signInWithCustomToken(r.token);
        await afterAuth();closeM();
      }catch(e){msg(apiMsg(e));b.disabled=false}
    };
    $$('#am_ver').onclick=verify;
    $$('#am_c').addEventListener('input',e=>{if(/^\d{6}$/.test(e.target.value))verify()});
    $$('#am_c').addEventListener('keydown',e=>{if(e.key==='Enter')verify()});
  }
}

async function finishLink(){
  let em='';try{em=localStorage.getItem('tw_email')||''}catch(e){}
  if(!em)em=(prompt('اكتب بريدك الإلكتروني لتأكيد الدخول')||'').trim().toLowerCase();
  if(!em){history.replaceState(null,'',location.pathname);return}
  try{
    await auth.signInWithEmailLink(em,location.href);
    try{localStorage.removeItem('tw_email')}catch(e){}
    history.replaceState(null,'',location.pathname+'#me');
    try{R()}catch(e){}
  }catch(e){alert(errMsg(e));history.replaceState(null,'',location.pathname)}
}

async function signOut(){clearTimeout(timer);await push();await auth.signOut()}

(async()=>{
  try{
    await load(B+'firebase-app-compat.js');
    await load(B+'firebase-auth-compat.js');
    await load(B+'firebase-firestore-compat.js');
    firebase.initializeApp(cfg);
    auth=firebase.auth();db=firebase.firestore();
    if(auth.isSignInWithEmailLink(location.href))await finishLink();
    auth.onAuthStateChanged(u=>{user=u;TW.ready=true;ui();if(u)pull()});
  }catch(e){TW.failed=true;ui()}
})();
})();
