(function(){
const cfg=window.FIREBASE_CONFIG;
if(!cfg||!cfg.apiKey||!cfg.projectId)return;
const V='10.12.2',B='https://www.gstatic.com/firebasejs/'+V+'/';
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
const btn=document.getElementById('acc');
let user=null,db=null,auth=null,timer=null,busy=false;

function ui(msg){
  btn.hidden=false;
  if(!user){btn.className='acc';btn.textContent='☁️ دخول';btn.title='سجّل دخول لحفظ تقدمك';return}
  btn.className='acc on';
  btn.textContent=msg||(user.isAnonymous?'👤 ضيف':'☁️ ✓');
  btn.title=user.isAnonymous?'حساب ضيف — اضغط لربطه بحساب':((user.displayName||user.email||'')+' — اضغط للخيارات');
}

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
  try{await db.collection('users').doc(user.uid).set({st:JSON.stringify(ST),t:Date.now()});ui()}
  catch(e){ui('⚠️ تعذّر الحفظ')}
}

async function pull(){
  if(busy||!user)return;busy=true;ui('⏳');
  try{
    const d=await db.collection('users').doc(user.uid).get();
    if(d.exists){
      let c={};try{c=JSON.parse(d.data().st||'{}')}catch(e){}
      if(merge(c)){try{localStorage.setItem('tafawaq',JSON.stringify(ST))}catch(e){}try{theme();R()}catch(e){}}
    }
    await push();
  }catch(e){ui('⚠️ تعذّرت المزامنة')}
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
 'auth/operation-not-allowed':'هذه الطريقة غير مفعّلة في Firebase',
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
async function emailIn(em,pw){await auth.signInWithEmailAndPassword(em,pw);await afterAuth()}
async function emailNew(em,pw){
  if(user&&user.isAnonymous){await user.linkWithCredential(firebase.auth.EmailAuthProvider.credential(em,pw))}
  else{await auth.createUserWithEmailAndPassword(em,pw)}
  await afterAuth();
}
async function guest(){await auth.signInAnonymously();await afterAuth()}

function closeM(){const o=document.getElementById('authm');if(o)o.remove()}
function openM(){
  closeM();
  let dark=false;try{dark=isDark()}catch(e){}
  const bg=dark?'#1e2530':'#fff',fg=dark?'#eef2f7':'#17212b',bd=dark?'#3a4656':'#cfd8e3',mut=dark?'#9fb0c3':'#5b6b7c';
  const anon=user&&user.isAnonymous;
  const o=document.createElement('div');o.id='authm';
  o.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:Tajawal,system-ui,sans-serif';
  const inp=`width:100%;box-sizing:border-box;padding:11px 12px;margin:5px 0;border-radius:12px;border:1.5px solid ${bd};background:transparent;color:${fg};font:600 15px inherit;direction:ltr;text-align:left`;
  const b1='width:100%;padding:12px;margin:5px 0;border:0;border-radius:12px;font:800 15px inherit;cursor:pointer;background:#1565c0;color:#fff';
  const b2=`width:100%;padding:11px;margin:5px 0;border-radius:12px;font:800 15px inherit;cursor:pointer;background:transparent;color:${fg};border:1.5px solid ${bd}`;
  o.innerHTML=`<div dir="rtl" style="background:${bg};color:${fg};width:100%;max-width:380px;border-radius:20px;padding:20px;max-height:92vh;overflow:auto">
  <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">${anon?'اربط حسابك لحفظ تقدمك':'تسجيل الدخول'}</b><button id="am_x" style="border:0;background:none;color:${fg};font-size:22px;cursor:pointer">✕</button></div>
  <p style="color:${mut};font-size:13px;margin:6px 0 10px">${anon?'أنت الآن ضيف. اربط حسابًا حتى لا يضيع تقدمك.':'احفظ تقدمك وكمّل من أي جهاز.'}</p>
  <button id="am_g" style="${b2}">🔵 المتابعة بحساب Google</button>
  <div style="text-align:center;color:${mut};font-size:12px;margin:8px 0">أو بالبريد الإلكتروني</div>
  <input id="am_e" type="email" placeholder="البريد الإلكتروني" autocomplete="email" style="${inp}">
  <input id="am_p" type="password" placeholder="كلمة المرور (٦ أحرف على الأقل)" autocomplete="current-password" style="${inp}">
  <div style="display:flex;gap:8px">${anon?'':`<button id="am_in" style="${b1}">دخول</button>`}<button id="am_new" style="${anon?b1:b2}">${anon?'إنشاء حساب وربطه':'حساب جديد'}</button></div>
  <button id="am_f" style="border:0;background:none;color:#1565c0;font:700 13px inherit;cursor:pointer;padding:6px 0">نسيت كلمة المرور؟</button>
  ${anon?'':`<div style="border-top:1px solid ${bd};margin-top:8px;padding-top:8px"><button id="am_gu" style="${b2}">👤 المتابعة كضيف بدون حساب</button></div>`}
  ${anon?`<button id="am_out" style="${b2}">خروج من حساب الضيف</button>`:''}
  <div id="am_m" style="min-height:20px;margin-top:6px;font-size:13px;font-weight:700;color:#d32f2f"></div></div>`;
  document.body.appendChild(o);
  const $$=s=>o.querySelector(s),msg=(t,ok)=>{const m=$$('#am_m');m.textContent=t;m.style.color=ok?'#2e7d32':'#d32f2f'};
  const run=async f=>{msg('⏳ لحظة...',true);try{await f();closeM()}catch(e){msg(errMsg(e))}};
  const vals=()=>[$$('#am_e').value.trim(),$$('#am_p').value];
  o.addEventListener('click',e=>{if(e.target===o)closeM()});
  $$('#am_x').onclick=closeM;
  $$('#am_g').onclick=()=>run(google);
  if($$('#am_in'))$$('#am_in').onclick=()=>run(()=>{const[a,b]=vals();return emailIn(a,b)});
  $$('#am_new').onclick=()=>run(()=>{const[a,b]=vals();return emailNew(a,b)});
  $$('#am_f').onclick=async()=>{
    const[a]=vals();if(!a){msg('اكتب بريدك أولاً ثم اضغط «نسيت كلمة المرور»');return}
    try{await auth.sendPasswordResetEmail(a);msg('أرسلنا رابط إعادة التعيين إلى بريدك (تفقد الرسائل غير المهمة أيضًا)',true)}catch(e){msg(errMsg(e))}
  };
  if($$('#am_gu'))$$('#am_gu').onclick=()=>run(guest);
  if($$('#am_out'))$$('#am_out').onclick=async()=>{
    if(confirm('إذا خرجت من حساب الضيف لن تقدر ترجع لتقدمه المحفوظ في السحابة. تقدمك على هذا الجهاز يبقى. تكمل؟')){await signOut();closeM()}
  };
}

async function signOut(){clearTimeout(timer);await push();await auth.signOut()}

btn.onclick=async()=>{
  if(!user||user.isAnonymous){openM();return}
  if(confirm('تسجيل الخروج؟ تقدمك محفوظ في حسابك وعلى جهازك.'))await signOut();
};

(async()=>{
  try{
    await load(B+'firebase-app-compat.js');
    await load(B+'firebase-auth-compat.js');
    await load(B+'firebase-firestore-compat.js');
    firebase.initializeApp(cfg);
    auth=firebase.auth();db=firebase.firestore();
    ui();
    auth.onAuthStateChanged(u=>{user=u;ui();if(u)pull()});
  }catch(e){/* بدون إنترنت: الموقع يكمل محليًا */}
})();
})();
