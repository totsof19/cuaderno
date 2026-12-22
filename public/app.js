/* Cuaderno: teacher portal + student portal.
   Course content (units, decks, verbs, contrasts, techniques) comes from index.html as window.CX.
   Shared data lives in the page's db; access rules are declared on the artifact and enforced by the server:
   roster, notes, lessons, library, curriculum, assignments: teacher only
   portal/{uid}: what one student may see (teacher writes, that student reads)
   work/{uid}: the student's own practice and submissions (student writes, teacher reads)
   msgs/{uid} teacher->student, smsgs/{uid} student->teacher, joins/{uid} "I'm here" pings, settings: everyone reads */
{
const CX=window.CX||{};
/* true on the standalone website (email sign-in through Supabase), false inside claude.ai: only wording depends on it */
const onWeb=!!window.supabase;
const noPerm=onWeb?'Check your connection and try again. If it keeps happening, tell your teacher.':'Ask your teacher to give you permission to interact with this page.';
const UNITS=CX.UNITS||[],LV0=CX.LEVELS||['A0','A1','A2','B1','B2'],DECKS=CX.DECKS||[],CONTRASTS=CX.CONTRASTS||[],TECH=CX.TECH||[],TENSES=CX.TENSES||[],VERBS=CX.VERBS||[],PERS=CX.PERS||[],TPL=CX.TPL||[];
const conj=CX.conj||(()=>[]),isIrr=CX.isIrr||(()=>false),techFor=CX.techFor||(()=>[]);
const CEFR=['A0','A1','A2','B1','B2','C1','C2'],lvName=l=>l==='A0'?'Zero (A0)':l||'';

/* ---------- helpers ---------- */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const today=()=>ymd(new Date());
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const monday=s=>{const d=pd(s);return addDays(s,-((d.getDay()+6)%7))};
const fmtLong=s=>s?pd(s).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}):'';
const fmtShort=s=>s?pd(s).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}):'';
const fmtDT=t=>t?new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
const ago=t=>{if(!t)return'';const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
const nid=()=>Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.random()*a.length|0];
const strip=s=>String(s).toLowerCase().replace(/ñ/g,'\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0001/g,'ñ');
const norm=s=>String(s).trim().toLowerCase().replace(/[¿?¡!.,;:"“”]/g,'').replace(/\s+/g,' ');
const plain=s=>String(s??'').replace(/<[^>]+>/g,'');
const clone=x=>JSON.parse(JSON.stringify(x??null));
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h};
const pct=(a,b)=>b?Math.round(100*a/b):0;
const sum=a=>a.reduce((s,x)=>s+(+x||0),0);
const blob=id=>'/_blob/'+encodeURIComponent(id);
const lines=s=>String(s||'').split('\n').map(x=>x.trim()).filter(Boolean);
const parseVocab=s=>lines(s).map(l=>{const[es,en,ex]=l.split('|').map(x=>(x||'').trim());return{es,en:en||'',ex:ex||''}}).filter(w=>w.es);

const IC={user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21a7.5 7.5 0 0 1 15 0',help:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 17h.01',inbox:'M3 13h5l1.5 3h5l1.5-3h5M5.5 5h13L21 13v6H3v-6Z',upl:'M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v4h16v-4',cls:'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16.5 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM2.5 19a5.5 5.5 0 0 1 11 0M13.5 15.2a4.5 4.5 0 0 1 8 3.8',home:'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',clip:'M9 3h6v4H9zM9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3M8 12h8M8 16h5',book:'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',check:'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',spark:'M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z',cal:'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4',chart:'M4 20V10M10 20V4M16 20v-7M2 20h20',chat:'M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z',gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',hb:'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',eye:'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',plus:'M12 5v14M5 12h14',lock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',play:'M7 4l13 8-13 8z',flame:'M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-3 3 0-3-1-6-4-8 0 4-4 6-4 12 0 4 3 7 7 7z',star:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',vol:'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',menu:'M3 6h18M3 12h18M3 18h18',x:'M18 6 6 18M6 6l12 12',file:'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5',clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',words:'M4 7V4h16v3M9 20h6M12 4v16',trophy:'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',next:'M9 18l6-6-6-6',back:'M15 18l-6-6 6-6',up:'M12 16V4M7 9l5-5 5 5M4 20h16',dl:'M12 4v12M7 11l5 5 5-5M4 20h16',trash:'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14',copy:'M9 9h11v11H9zM5 15H4V4h11v1',edit:'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',send:'M22 2 11 13M22 2l-7 20-4-9-9-4z',ok:'M20 6 9 17l-5-5',au:'M12 19V5M5 12l7-7 7 7',ad:'M12 5v14M19 12l-7 7-7-7',link:'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',bulb:'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',bolt:'M13 2 3 14h9l-1 8 10-12h-9l1-8z',heart:'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z',target:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',timer:'M10 2h4M12 14l3-3M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',grid:'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',tiles:'M3 8h7v7H3zM14 8h7v7h-7zM8.5 17h7v5h-7z',phones:'M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3',mute:'M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6',crown:'M2 19h20M3 7l5 4 4-7 4 7 5-4-2 12H5z',redo:'M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5',map:'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',spell:'M4 20 9 4h2l5 16M6 14h8M17 15l2 2 4-4',cap:'M22 10 12 5 2 10l10 5zM6 12v5c3 3 9 3 12 0v-5M22 10v6',open:'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',chev:'m9 18 6-6-6-6',search:'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',snail:'M2 19h13a7 7 0 1 0-7-7c0 2 1.5 3.5 3.5 3.5S15 14 15 12a3.5 3.5 0 0 0-3.5-3.5M2 19c0-2 1-3 3-3M18 9l2-5M20 11l3-3',logo:'M4 5h16v11H10l-5 4v-4H4zM8.5 11.5c1-1.6 2.1-1.6 3.5 0s2.5 1.6 3.5 0'};
const ico=(n,c='')=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]||''}"/></svg>`;

/* ---------- state ---------- */
const A={role:'boot',uid:null,db:null,user:null,ai:null,tts:null,assets:null,dl:null,slow:false,
 settings:{},classes:{},subs:{},feedback:{},roster:{},notes:{},lessons:{},library:{},curriculum:{},assignments:{},work:{},joins:{},msgs:{},smsgs:{},files:{},legacy:[],
 portal:null,mywork:null,mysubs:null,myfb:null,mymsgs:null,mysmsgs:null,myjoin:null,
 names:{},L:{},view:'',sel:{},d:{},preview:null,quiz:null,chat:[],busy:false,menu:false,
 ui:(()=>{try{return JSON.parse(localStorage.getItem('cuaderno.ui')||'{}')||{}}catch(e){return{}}})()};
const saveUI=()=>{try{localStorage.setItem('cuaderno.ui',JSON.stringify(A.ui))}catch(e){}};
const T=()=>A.role==='teacher'&&!A.preview;

/* ---------- db ---------- */
const chains={};
function put(path,val){
  if(!A.db)return Promise.reject(new Error('offline'));
  const v=clone(val);
  chains[path]=(chains[path]||Promise.resolve()).catch(()=>{}).then(()=>A.db.doc(path).set(v));
  return chains[path];
}
function del(path){if(!A.db)return Promise.reject(new Error('offline'));chains[path]=(chains[path]||Promise.resolve()).catch(()=>{}).then(()=>A.db.doc(path).delete());return chains[path]}
const saved=(p,msg)=>p.then(()=>{msg&&toast(msg)}).catch(e=>{toast('Couldn’t save: '+(e?.code==='permission-denied'||/permission/i.test(e?.message||'')?'you don’t have permission for that.':'check your connection and try again.'));throw e});
function watchCol(name,key,after){
  try{A.db.collection(name).onSnapshot(q=>{const o={};(q.docs||[]).forEach(d=>{o[d.id]=d.data()});A[key]=o;if(!q.metadata?.fromCache)A.L[key]=true;after&&after();soon()},()=>{A.L[key]='err';soon()})}catch(e){A.L[key]='err'}
}
function watchDoc(path,key,after){
  try{A.db.doc(path).onSnapshot(s=>{A[key]=s.exists?s.data():null;if(!s.metadata?.fromCache)A.L[key]=true;after&&after();soon()},()=>{A.L[key]='err';soon()})}catch(e){A.L[key]='err'}
}
const ready=(...k)=>k.every(x=>A.L[x]===true);

/* names of people, from ids */
const NAMEQ=new Set();let nameT=null;
function nameOf(id){if(!id)return'';if(id in A.names)return A.names[id];NAMEQ.add(id);clearTimeout(nameT);nameT=setTimeout(loadNames,30);return''}
async function loadNames(){const ids=[...NAMEQ];NAMEQ.clear();if(!ids.length||!A.user?.profiles)return;try{const ps=await A.user.profiles(ids);ids.forEach(id=>A.names[id]=ps?.[id]?.name||'');soon()}catch(e){}}

/* ---------- toast & dialog ---------- */
let tT;
function toast(msg,undo){
  let t=$('#toast');if(!t){document.body.insertAdjacentHTML('beforeend','<div id="toast" role="status" hidden><span></span><button type="button" hidden>Undo</button></div>');t=$('#toast')}
  clearTimeout(tT);t.querySelector('span').textContent=msg;const b=t.querySelector('button');b.hidden=!undo;b.onclick=()=>{undo();t.hidden=true};t.hidden=false;tT=setTimeout(()=>t.hidden=true,undo?6500:2800);
}
function modal(html,cls=''){
  let d=$('#dlg');if(d)d.remove();
  document.body.insertAdjacentHTML('beforeend',`<dialog id="dlg" class="${cls}">${html}</dialog>`);d=$('#dlg');
  d.addEventListener('close',()=>{if(A.onClose){const f=A.onClose;A.onClose=null;f()}d.remove()});d.showModal();return d;
}
const closeModal=()=>{const d=$('#dlg');if(d&&d.open)d.close()};

/* ---------- binding: inputs write straight into drafts, so re-renders never lose typing ---------- */
function setPath(o,path,v){const k=path.split('.');let c=o;for(let i=0;i<k.length-1;i++){if(c[k[i]]==null)c[k[i]]=/^\d+$/.test(k[i+1])?[]:{};c=c[k[i]]}c[k[k.length-1]]=v}
function getPath(o,path){return path.split('.').reduce((c,k)=>c==null?c:c[k],o)}
const fval=el=>el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?'':+el.value):el.value;
function onBind(e){const el=e.target;if(!el.dataset||!el.dataset.b)return;setPath(A.d,el.dataset.b,fval(el));if(el.dataset.live!==undefined||e.type==='change'&&el.tagName==='SELECT'||el.type==='checkbox')soon()}
document.addEventListener('input',onBind);document.addEventListener('change',onBind);
const bv=path=>{const v=getPath(A.d,path);return v==null?'':v};
const inp=(path,o={})=>`<input id="${o.id||'f-'+path.replace(/\W/g,'-')}" data-b="${path}" value="${esc(bv(path))}"${o.type?` type="${o.type}"`:''}${o.ph?` placeholder="${esc(o.ph)}"`:''}${o.live?' data-live':''}${o.min!=null?` min="${o.min}"`:''}${o.req?' required':''}${o.list?` list="${o.list}"`:''}>`;
const area=(path,o={})=>`<textarea id="${o.id||'f-'+path.replace(/\W/g,'-')}" data-b="${path}" rows="${o.rows||3}"${o.ph?` placeholder="${esc(o.ph)}"`:''}>${esc(bv(path))}</textarea>`;
const sel=(path,opts,o={})=>`<select id="${o.id||'f-'+path.replace(/\W/g,'-')}" data-b="${path}"${o.live?' data-live':''}>${opts.map(x=>{const[v,n]=Array.isArray(x)?x:[x,x];return`<option value="${esc(v)}"${String(bv(path))===String(v)?' selected':''}>${esc(n)}</option>`}).join('')}</select>`;
const fld=(label,html,cls='')=>`<label class="f ${cls}">${label}${html}</label>`;

/* ---------- actions & routing ---------- */
const ACT={};
document.addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(!t||t.disabled)return;const f=ACT[t.dataset.a];if(f){e.preventDefault();f(t.dataset.v,t,e)}});
function go(view,sel){if(sel)Object.assign(A.sel,sel);A.menu=false;if(location.hash.slice(1)!==view)location.hash=view;else render();scrollTo(0,0)}
ACT.go=(v,t)=>{const s={};for(const k of Object.keys(t.dataset))if(k.startsWith('s')&&k.length>1&&k!=='s')s[k.slice(1).toLowerCase()]=t.dataset[k];go(v,s)};
ACT.menu=()=>{A.menu=!A.menu;render()};
ACT.close=()=>closeModal();
ACT.say=v=>{if(A.tts)A.tts.speak(v,{language:'es'}).catch(()=>{})};
addEventListener('hashchange',()=>{A.menu=false;render()});

let rq=0;
function soon(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;render()})}
function render(){
  const ae=document.activeElement,fid=ae&&ae.id&&$('#app')?.contains(ae)?ae.id:null,ss=fid&&'selectionStart'in ae?[ae.selectionStart,ae.selectionEnd]:null;
  const app=$('#app');if(!app)return;
  app.className=A.role==='teacher'&&!A.preview?'t':'s';
  if(A.role==='boot'){app.innerHTML=`<div class="boot">${A.slow?'Still connecting to your account… If this doesn’t change, reload the page.':'Opening Cuaderno…'}</div>`;return}
  if(A.role==='out'){app.innerHTML=outHTML();return}
  const isT=T(),views=isT?TV:SV,nav=isT?TNAV:SNAV;
  let v=location.hash.slice(1);if(!views[v])v=nav[0][0];A.view=v;
  let body='';try{body=views[v]()}catch(err){console.error(err);body=`<div class="empty"><h3>Something went wrong on this page</h3><p>${esc(err.message)}</p><button data-a="go" data-v="${nav[0][0]}">Back to the dashboard</button></div>`}
  const pv=A.preview?`<div class="pv"><span>${ico('eye')} Previewing ${esc(A.roster[A.preview]?.name||'student')}’s portal. Nothing you do here is saved.</span><button data-a="endPreview">Back to teacher portal</button></div>`:'';
  app.innerHTML=`<div class="shell${A.menu?' menu-open':''}">${sideHTML(nav,v,isT)}<div class="scrim" data-a="menu"></div><div>${pv}<div class="top"><button class="icon" data-a="menu" aria-label="Menu">${ico('menu')}</button><span class="logo" style="width:30px;height:30px;border-radius:9px">${ico('logo')}</span><b>Cuaderno</b>${isT?'':`<span class="chips">${chipsHTML()}</span>`}</div><main id="main">${body}</main>${isT?'':btabHTML(v)}</div></div>`;
  if(fid){const el=document.getElementById(fid);if(el){el.focus({preventScroll:true});if(ss)try{el.setSelectionRange(...ss)}catch(e){}}}
  afterRender.forEach(f=>f());afterRender.length=0;afterRenderHooks.forEach(f=>{try{f()}catch(e){console.error(e)}});
}
const afterRender=[],afterRenderHooks=[];
function sideHTML(nav,v,isT){
  const me=isT?(A.settings.teacherName||'Teacher'):(W()?.profile?.display||P()?.name||'Student');
  return`<aside class="side" aria-label="Menu"><div class="brand"><div class="logo">${ico('logo')}</div><div><b>Cuaderno</b><small>${isT?'Teacher portal':'Your Spanish'}</small></div></div>${isT?'':`<div class="chips">${chipsHTML()}</div>`}
  <nav class="nav" aria-label="Sections">${nav.map(([h,n,ic,badge,col])=>{const b=badge?badge():0;return`<a href="#${h}" aria-current="${h===v?'page':'false'}">${isT?ico(ic):`<span class="ic c-${col||'lav'}">${ico(ic)}</span>`}<span>${n}</span>${b?`<span class="n">${b}</span>`:''}</a>`}).join('')}</nav>
  ${isT?`<div class="sub">Help</div><nav class="nav"><a href="#handbook" aria-current="${v==='handbook'?'page':'false'}">${ico('hb')}<span>Teaching handbook</span></a></nav>`:''}
  <div class="foot"><div class="row" style="gap:10px">${avatar(isT?{name:me}:P(),'')}<div><b style="display:block">${esc(me)}</b><span>${isT?'Owner':lvName(P()?.level)}</span></div></div></div></aside>`;
}
function chipsHTML(){const w=typeof W==='function'?W():{};if(!w)return'';const s=streakOf(w),x=xpOf(w);return`<span class="chip fire" title="Day streak">${ico('flame')}${s}</span><span class="chip gem" title="Total XP">${ico('star')}${x}</span>`}
function btabHTML(v){const m={home:'home',courses:'courses',unit:'courses',practice:'practice',quiz:'practice',talk:'practice',vocab:'vocab',lessons:'lessons'};const cur=m[v]||'';return`<nav class="btab" aria-label="Quick tabs">${[['home','Home','home'],['courses','Learn','map'],['practice','Practice','bolt'],['vocab','Words','words'],['lessons','Lessons','cal']].map(([h,n,i])=>`<a href="#${h}" aria-current="${h===cur?'page':'false'}">${ico(i)}<span>${n}</span></a>`).join('')}</nav>`}
function avatar(p,cls=''){p=p||{};const av=avOf(p)||(!p.photo&&(p.sid||p.id)?AV_DEFAULT(p.sid||p.id):'');if(av&&AVS[av])return`<span class="av avs ${cls}" style="background:${AVS[av][1]}">${avSVG(av)}</span>`;const h=hue(p.name||p.id||'x');return`<span class="av ${cls}" style="background:hsl(${h} 55% 52%)">${p.photo?`<img src="${blob(p.photo)}" alt="">`:esc(initials(p.name))}</span>`}
function outHTML(){return`<div style="max-width:560px;margin:12vh auto;padding:24px" class="card"><div class="brand" style="padding:0 0 12px"><div class="logo">${ico('logo')}</div><div><b>Cuaderno</b><small>Spanish tutoring</small></div></div><h2>Sign in to open your portal</h2><p class="muted" style="margin-top:8px">Cuaderno keeps each student’s lessons, practice and assignments in their own account. ${onWeb?'Reload the page to sign in with your email.':'Open this page signed in to Claude, with the link your teacher shared with you.'}</p></div>`}

/* ---------- boot ---------- */
async function boot(){
  const c=window.claude;
  const to=setTimeout(()=>{A.slow=true;soon()},10000);
  let db=null,user=null;
  try{[db,user]=await Promise.all([c?.use?.('db'),c?.use?.('user')])}catch(e){}
  clearTimeout(to);
  if(!db||!user){A.role='out';render();return}
  A.db=db;A.user=user;
  try{A.uid=await user.id()}catch(e){}
  let teacher=false;try{teacher=!!(await user.canEdit())}catch(e){}
  if(!A.uid){A.role='out';render();return}
  A.role=teacher?'teacher':'student';
  watchDoc('settings/main','settings',()=>{A.settings=A.settings||{};queueAllPortals()});
  watchCol('files','files');
  if(teacher){
    ['roster','notes','lessons','library','curriculum','assignments','work','joins','msgs','smsgs','classes','subs','feedback'].forEach(n=>watchCol(n,n,n==='classes'||n==='roster'||n==='lessons'||n==='assignments'||n==='library'||n==='curriculum'?queueAllPortals:null));
    loadLegacy();
  }else{
    watchDoc('portal/'+A.uid,'portal');watchDoc('work/'+A.uid,'mywork');watchDoc('msgs/'+A.uid,'mymsgs');watchDoc('smsgs/'+A.uid,'mysmsgs');watchDoc('joins/'+A.uid,'myjoin');watchDoc('subs/'+A.uid,'mysubs');watchDoc('feedback/'+A.uid,'myfb');
  }
  const S=c?.use;
  S('sample').then(x=>{A.ai=x;soon()}).catch(()=>{});
  S('tts').then(x=>{A.tts=x;soon()}).catch(()=>{});
  S('assets').then(x=>{A.assets=x;soon()}).catch(()=>{});
  S('downloads').then(x=>{A.dl=x}).catch(()=>{});
  setTimeout(()=>{A.slow=true;soon()},10000);
  render();
}
/* lessons saved by the earlier single-user planner live in the teacher's private space */
async function loadLegacy(){try{const s=await A.db.collection('data/users/'+A.uid).get();A.legacy=(s.docs||[]).filter(d=>d.id.startsWith('plan-')).map(d=>d.data()).filter(p=>p&&p.id&&!A.ui.imported?.includes(p.id));soon()}catch(e){}}

/* ---------- curriculum model ----------
   An item key is "u:<unit id>" for a built-in unit, or "c:<course id>:<lesson id>" for a lesson the teacher wrote. */
const unitOf=k=>k&&k.startsWith('u:')?UNITS.find(u=>u.id===k.slice(2)):null;
const deckOf=u=>u?.drill?.v?DECKS.find(d=>d.id===u.drill.v):null;
const CORE={id:'core',builtin:true,title:'Spanish from zero to B2',level:'A0–B2',desc:'The built-in course: ten Zero sessions for absolute beginners, then A1 to B2. Every lesson has a ready-to-run session plan, a teacher briefing, practice and a PDF handout.',objectives:['Hold everyday conversations from the very first sessions','Build grammar step by step, from present tense to the subjunctive','Read, listen and speak with growing confidence'],
 modules:LV0.map((l,i)=>({id:'m-'+l,title:l==='A0'?'Zero: absolute beginners':`${l}: ${({A1:'first steps',A2:'past and everyday life',B1:'opinions and the subjunctive',B2:'nuance and argument'})[l]||''}`,items:UNITS.filter(u=>u.lvl===l).map(u=>({key:'u:'+u.id}))}))};
function courseList(){return[CORE,...Object.values(A.curriculum||{}).filter(c=>c&&c.id).sort((a,b)=>(a.created||0)-(b.created||0))]}
const courseById=id=>id==='core'?CORE:A.curriculum?.[id];
/* full info for an item; src is the student's portal when rendering the student side */
function info(key,src){
  const u=unitOf(key);
  if(u){const dk=deckOf(u);return{key,title:u.t,level:u.lvl,can:u.can,notes:u.notes,ex:u.ex,pit:u.pit,vocab:dk?dk.cards.map(c=>({es:c.es[0],en:c.en,ex:exFor(c.es[0],u),topic:dk.n})):[],grammar:'',topics:'',u,builtin:true}}
  if(!key||!key.startsWith('c:'))return null;
  if(src)return src.content?.[key]?{key,...src.content[key]}:null;
  const[,cid,lid]=key.split(':');const c=A.curriculum?.[cid];
  for(const m of c?.modules||[])for(const it of m.items||[])if(it.key===key)return{...it,ex:exLines(it.exText),vocab:parseVocab(it.vocabText).map(w=>({...w,topic:it.title})),notes:lines(it.notesText),pit:[],can:it.objectives||''};
  return null;
}
const exLines=s=>lines(s).map(l=>{const[a,b]=l.split('|');return[(a||'').trim(),(b||'').trim()]}).filter(x=>x[0]);
function exFor(w,u){const k=strip(w).replace(/^(el|la|los|las) /,'');const h=u.ex.find(([es])=>strip(es).includes(k));return h?h[0]:''}
const titleOf=(k,src)=>info(k,src)?.title||'Lesson';
function itemsOf(c){return(c.modules||[]).flatMap(m=>m.items||[])}
function allItems(){const s=new Map();courseList().forEach(c=>itemsOf(c).forEach(it=>{if(!s.has(it.key))s.set(it.key,{key:it.key,course:c})}));return[...s.values()]}

/* ---------- lessons ---------- */
const byWhen=(a,b)=>((a.date||'')+(a.time||'99')).localeCompare((b.date||'')+(b.time||'99'));
const lessonsOf=sid=>Object.values(A.lessons).filter(l=>l&&(!sid||inLesson(l,sid))).sort(byWhen);
const lmins=l=>sum((l.acts||[]).map(a=>a.m));
const ACT0=(n,m,instr='',ex='',qs='',ans='',tip='')=>({id:nid(),n,m,instr,ex,qs,ans,tip});
function actsFromUnit(u,total){
  const st=u.ses||genStages(u);let acts=st.map(s=>ACT0(s.n,s.m,s.a,(s.say||[]).join('\n'),s.check?'Check: '+s.check:'','',s.tip||''));
  const tot=sum(acts.map(a=>a.m));if(total&&tot&&total!==tot){const f=total/tot;acts.forEach(a=>a.m=Math.max(2,Math.round(a.m*f)));const big=acts.reduce((a,b)=>b.m>a.m?b:a);big.m=Math.max(2,big.m+total-sum(acts.map(a=>a.m)))}
  return acts;
}
function genStages(u){
  const prev=UNITS[UNITS.indexOf(u)-1],can=u.can.charAt(0).toLowerCase()+u.can.slice(1),S=(n,m,a,say=[],check='',tip='')=>({n,m,a,say,check,tip});
  return[S('Conversational warm-up',5,prev?`Recycle ${prev.t}: ask three personal questions that need it. The student answers in full sentences.`:'Three personal questions to get the student talking.',prev?prev.ex.slice(0,2).map(e=>e[0]):[]),
   S('Previous lesson revision',10,`Go back over last session’s key language. Then set the goal: by the end, the student can ${can} Ask them to try it now, before any teaching.`),
   S('New grammar concept',15,`Show the examples one at a time; the student reads each aloud and translates it. Elicit the pattern before you explain it. Cover: ${u.notes.map(plain).join(' / ')}`,u.ex.map(e=>e[0]),'The student explains in English why each example uses the form it does.',u.pit[0]?'Common confusion: '+plain(u.pit[0]):''),
   S('Vocabulary development',10,'Teach the words the topic needs: model, the student repeats, then uses each word in a sentence about their own life.'),
   S('Guided exercises',15,`A short conversation or role-play where the student has to ${can} Ask follow-up questions; note errors instead of interrupting.`,[],'The student uses the new language at least three times without prompting.','If they avoid it, ask a question that can only be answered with it.'),
   S('Recap',5,`Error clinic: write up to three errors and let the student correct them. Watch for: ${u.pit.map(plain).join(' / ')} Set homework.`)];
}
function newLesson(o={}){const set=A.settings||{};return{id:nid(),sid:'',title:'',date:today(),time:'',dur:+set.dur||60,level:'A1',key:'',objectives:'',topics:'',vocab:'',grammar:'',exercises:'',materials:'',files:[],acts:[],status:'scheduled',hw:'',review:{taught:'',improve:'',summary:'',priv:''},created:Date.now(),...o}}
function lessonFromItem(key,o={}){
  const i=info(key);if(!i)return newLesson(o);
  const dur=o.dur||+A.settings?.dur||60;
  const acts=i.u?actsFromUnit(i.u,dur):[ACT0('Conversational warm-up',5,'Chat about the student’s week; reuse last lesson’s language.'),ACT0('Previous lesson revision',10,'Quick-fire questions on last lesson.'),ACT0('New grammar concept',15,i.grammar||'Present the new structure with examples; elicit the rule.',(i.ex||[]).map(e=>e[0]).join('\n')),ACT0('Vocabulary development',10,'Teach the lesson’s words.',(i.vocab||[]).map(w=>w.es).join('\n')),ACT0('Guided exercises',15,'Controlled practice, then a short role-play.'),ACT0('Recap',5,'Fix up to three errors, recap what they can now do, set homework.')];
  return newLesson({key,title:i.title,level:i.level||'A1',objectives:i.can||'',topics:i.topics||(i.u?plain(i.u.notes[0]).slice(0,140):''),grammar:i.grammar||(i.u?i.u.notes.map(plain).join('\n'):''),vocab:(i.vocab||[]).map(w=>[w.es,w.en,w.ex].join(' | ')).join('\n'),materials:i.u?.mat||'',hw:i.u?.hw||'',acts,dur,...o});
}

/* ---------- what a student may see: portal/{uid} ---------- */
function buildPortal(sid){
  const r=A.roster[sid];if(!r)return null;
  const set=A.settings||{},unl=r.unlocked||{},les=lessonsOf(sid).filter(l=>l.status!=='cancelled');
  const nextL=les.find(l=>l.status==='scheduled'&&l.date>=today()),cur=r.current||(nextL?.key&&!unl[nextL.key]?nextL.key:'');
  const courses=(r.courses||['core']).map(courseById).filter(Boolean);
  const content={};
  const cview=courses.map(c=>({id:c.id,title:c.title,level:c.level,desc:c.desc||'',objectives:c.objectives||[],modules:(c.modules||[]).map(m=>({id:m.id,title:m.title,items:(m.items||[]).map(it=>{const st=unl[it.key]?'done':it.key===cur?'current':'locked';if(it.key.startsWith('c:')){const f=info(it.key);if(f)content[it.key]=st==='done'||st==='current'?{locked:st!=='done',title:f.title,level:f.level,can:f.can,notes:f.notes,ex:f.ex,vocab:f.vocab,grammar:f.grammar||'',topics:f.topics||'',files:f.files||[]}:{title:f.title,level:f.level,can:st==='current'?f.can:'',locked:true}}return{key:it.key,state:st}})}))}));
  const lessons=les.map(l=>{const d=l.status==='done';return{id:l.id,title:l.title,date:l.date,time:l.time,dur:l.dur,status:l.status,key:l.key,objectives:l.objectives,topics:l.topics,summary:d?l.review?.summary||'':'',files:d||l.share?l.files||[]:[],hw:d?l.hw||'':'',vocab:d?parseVocab(l.vocab):[],at:l.doneAt||0}});
  const vocab=lessons.flatMap(l=>l.vocab.map(w=>({...w,topic:l.title})));
  const practice=Object.values(A.library).filter(p=>p&&p.kind==='practice'&&(!p.key||unl[p.key])&&(!p.sids?.length||p.sids.includes(sid))).map(p=>({id:p.id,type:p.type,title:p.title,key:p.key||'',items:p.items||[],passage:p.passage||''}));
  const assignments=Object.values(A.assignments).filter(a=>a&&!isDraft(a)&&asgSids(a).includes(sid)).sort((a,b)=>(a.due||'').localeCompare(b.due||'')).map(a=>({id:a.id,title:a.title,desc:a.desc||'',instr:a.instr||'',due:a.due||'',files:a.files||[],key:a.key||'',place:placeOf(a.key),qs:a.qs||[],ver:a.ver||1,practice:a.practice||'',max:+a.max||0,grade:a.grades?.[sid]||null,created:a.created||0,pub:a.pubAt||a.created||0}));
  const classes=classesOf(sid).map(c=>({id:c.id,name:c.name,desc:c.desc||''}));
  return{v:2,sid,name:r.name||'',photo:r.photo||'',level:r.level||'A0',status:r.status||'active',goals:r.goals||'',teacher:set.teacherName||'',welcome:set.welcome||'',intros:set.intros!==false,tourReset:r.tourReset||0,classes,courses:cview,unlocked:unl,hold:r.hold||{},recs:(r.recs||[]).filter(x=>!x.key||unl[x.key]),current:cur,content,lessons,vocab,practice,assignments,updated:Date.now()};
}
const pq=new Set();let pT=null;
function queuePortal(sid){if(!T()||!sid)return;pq.add(sid);clearTimeout(pT);pT=setTimeout(flushPortals,600)}
function queueAllPortals(){if(A.role!=='teacher'||!ready('roster','lessons','assignments','library','curriculum'))return;Object.keys(A.roster).forEach(queuePortal)}
const lastP={};
async function flushPortals(){
  if(!ready('roster','lessons','assignments','library','curriculum','settings'))return;
  for(const sid of[...pq]){pq.delete(sid);const r=A.roster[sid];if(!r?.uid)continue;const p=buildPortal(sid),sig=JSON.stringify({...p,updated:0});if(lastP[sid]===sig)continue;lastP[sid]=sig;try{await put('portal/'+r.uid,p)}catch(e){delete lastP[sid]}}
}

/* ---------- student-side accessors (live portal, or the teacher's preview) ---------- */
function P(){if(A.preview){return buildPortal(A.preview)}return A.portal}
function W(){if(A.preview){const u=A.roster[A.preview]?.uid;return(u&&A.work[u])||{}}return A.mywork||{}}
const xpOf=w=>+w?.xp||0;
function streakOf(w){const d=w?.days||{};let t=today();if(!d[t])t=addDays(t,-1);let n=0;while(d[t]){n++;t=addDays(t,-1)}return n}
const skillPct=(w,k)=>{const s=w?.skills?.[k];return s&&s.n?pct(s.ok,s.n):null};

/* ======== LEARNING PROGRESS: one model shared by Your Path, Practice, Games and the teacher ========
   A topic is a path lesson the teacher has completed (portal.unlocked), less anything the teacher left out when
   confirming what was taught (unlocked[key].omit) and less topics paused for practice (portal.hold).
   Practice and games only read from here. Only a teacher-confirmed session adds to it: practice never unlocks anything. */
const isQ=s=>/\?\s*$/.test(s||'');
function grammarOf(k,f){
  const u=unitOf(k);
  if(u)return[...(u.drill?.t||[]).map(t=>({id:'t:'+t,t,n:(TENSES.find(x=>x.id===t)?.n||t)+' tense'})),...(u.drill?.c?[{id:'c:'+u.drill.c,c:u.drill.c,n:CONTRASTS.find(x=>x.id===u.drill.c)?.n||u.drill.c}]:[])];
  return lines(f?.grammar||'').slice(0,8).map((n,i)=>({id:'g:'+i,n:plain(n).slice(0,90)}));
}
function topicsOf(p){
  if(!p)return[];
  const unl=p.unlocked||{},hold=p.hold||{},src=p.content?p:null,out=[];
  Object.keys(unl).sort((a,b)=>(unl[a].at||0)-(unl[b].at||0)).forEach(k=>{
    const f=info(k,src);if(!f)return;const om=unl[k].omit||{},ow=new Set(om.w||[]),og=new Set(om.g||[]);
    const words=[],seen=new Set(),add=w=>{if(!w?.es)return;const kk=strip(w.es);if(seen.has(kk)||ow.has(kk))return;seen.add(kk);words.push({es:w.es,en:w.en,ex:w.ex||'',k:kk,key:k,topic:f.title})};
    (f.vocab||[]).forEach(add);(p.lessons||[]).filter(l=>l.status==='done'&&l.key===k).forEach(l=>(l.vocab||[]).forEach(add));
    const gram=grammarOf(k,f).filter(g=>!og.has(g.id));
    out.push({key:k,title:f.title,level:f.level||'',at:unl[k].at||0,held:!!hold[k],words,phrases:(f.ex||[]).filter(e=>e&&e[0]).map(([es,en])=>({es,en,key:k})),
      tenses:gram.filter(g=>g.t).map(g=>g.t),contrasts:gram.filter(g=>g.c).map(g=>g.c),grammar:gram,sets:(p.practice||[]).filter(x=>x.key===k)});
  });
  /* a session that isn't linked to a path lesson still adds its word list as a topic of its own */
  (p.lessons||[]).filter(l=>l.status==='done'&&!l.key&&(l.vocab||[]).length).forEach(l=>{const k='l:'+l.id,ws=[],seen=new Set();
    l.vocab.forEach(w=>{const kk=strip(w.es||'');if(kk&&!seen.has(kk)){seen.add(kk);ws.push({es:w.es,en:w.en,ex:w.ex||'',k:kk,key:k,topic:l.title})}});
    out.push({key:k,title:l.title,level:'',at:l.at||0,held:!!hold[k],words:ws,phrases:[],tenses:[],contrasts:[],grammar:[],sets:[],lesson:true})});
  return out;
}
/* the material practice may use: every active topic, or just one */
function pool(p,key){
  const ts=topicsOf(p).filter(t=>!t.held&&(!key||t.key===key)),ws=[],seen=new Set();
  ts.forEach(t=>t.words.forEach(w=>{if(!seen.has(w.k)){seen.add(w.k);ws.push(w)}}));
  const loose=key?[]:(p?.practice||[]).filter(x=>!x.key);
  loose.filter(x=>x.type==='vocab').forEach(x=>(x.items||[]).forEach(w=>{const k=strip(w.es||'');if(k&&!seen.has(k)){seen.add(k);ws.push({...w,k,key:'',topic:x.title})}}));
  const ph=ts.flatMap(t=>t.phrases);
  return{ts,ws,ph,tenses:[...new Set(ts.flatMap(t=>t.tenses))],contrasts:[...new Set(ts.flatMap(t=>t.contrasts))],sets:[...ts.flatMap(t=>t.sets),...loose],
    dlg:ph.flatMap((x,i)=>{const y=ph[i+1];return y&&y.key===x.key&&isQ(x.es)&&!isQ(y.es)?[[x,y]]:[]})};
}
const wordsFor=(p,key)=>pool(p,key).ws;
const phrasesFor=(p,key)=>pool(p,key).ph;
const tensesFor=(p,key)=>pool(p,key).tenses;
const contrastsFor=(p,key)=>pool(p,key).contrasts;

/* taught → practised → mastered, or needs revision. One exercise never makes a topic mastered. */
const MASTER={n:20,days:3,acc:85};
function topicProgress(w,key){
  const s=w?.topics?.[key]||{},n=s.n||0,rec=s.rec||'',ra=rec.length?pct([...rec].filter(c=>c==='1').length,rec.length):null;
  const days=Object.keys(s.days||{}).length,since=s.last?Math.floor((Date.now()-s.last)/864e5):null;
  const open=Object.values(w?.wrong||{}).filter(x=>x.key===key&&!x.fixed).length;
  let st='taught';
  if(n){st='practised';if(n>=MASTER.n&&days>=MASTER.days&&ra>=MASTER.acc&&open<3&&since<=30)st='mastered';else if((n>=6&&ra<70)||open>=3||since>21)st='revise'}
  return{st,n,ok:s.ok||0,acc:n?pct(s.ok||0,n):null,recent:ra,days,since,open,last:s.last||0};
}
const STL={taught:'Taught · available to practise',practised:'Practised',revise:'Needs revision',mastered:'Demonstrated understanding'};
const STP={taught:'pill',practised:'pill lv',revise:'pill due',mastered:'pill ok'};
const stPill=st=>`<span class="${STP[st]}">${st==='mastered'?ico('crown'):st==='revise'?ico('redo'):''}${esc(STL[st])}</span>`;
const MASTER_TXT=`Demonstrated understanding means at least ${MASTER.n} answers on ${MASTER.days} different days, ${MASTER.acc}% right recently and almost no open mistakes.`;

/* practice categories and games: each one is open only when the taught material can fill it */
const spellable=ws=>ws.filter(w=>/^[a-záéíóúñü]{3,10}$/i.test(String(w.es).replace(/^(el|la|los|las|un|una|unos|unas)\s+/i,'')));
const buildable=ph=>ph.filter(x=>{const c=String(x.es).replace(/[¿¡?!.,;:«»"“”()…]/g,' ').split(/\s+/).filter(Boolean).length;return c>=2&&c<=9});
const CATS=[
 {id:'vocab',n:'Vocabulary',i:'words',c:'c-blue',sk:'vocab',d:'Meanings, spelling and matching',need:m=>m.ws.length>=2,lock:'Opens when your teacher has taught you some words'},
 {id:'grammar',n:'Grammar',i:'open',c:'c-lav',sk:'grammar',d:'The grammar points you’ve covered',need:m=>m.tenses.length+m.contrasts.length+m.sets.filter(x=>x.type==='mcq').length>0,lock:'Opens after a lesson that teaches a grammar point'},
 {id:'building',n:'Sentence building',i:'grid',c:'c-green',sk:'building',d:'Put sentences together, then translate',need:m=>buildable(m.ph).length>=1,lock:'Opens when your lessons include example sentences'},
 {id:'reading',n:'Reading comprehension',i:'file',c:'c-sun',sk:'reading',d:'Understand and complete sentences',need:m=>m.ph.length>=2||m.sets.some(x=>x.type==='reading'),lock:'Opens when you’ve learnt a few sentences'},
 {id:'listening',n:'Listening',i:'phones',c:'c-coral',sk:'listening',d:'Hear it, then pick or build it',need:m=>!!A.tts&&m.ph.length>=2,lock:'Needs audio and a few taught sentences'},
 {id:'talk',n:'Conversation',i:'chat',c:'c-lav',sk:'conversation',d:'Chat about what you’ve learnt',need:m=>!!A.ai&&m.ws.length>0,lock:'Not available in this view'}];
const GAMES=[
 {id:'match',n:'Vocabulary matching',i:'tiles',c:'gm3',d:'Pair each Spanish word with its meaning.',need:m=>m.ws.length>=4,lock:'Needs 4 taught words'},
 {id:'memory',n:'Memory cards',i:'grid',c:'gm1',d:'Flip cards to find words and meanings.',need:m=>m.ws.length>=4,lock:'Needs 4 taught words'},
 {id:'speed',n:'Timed vocabulary',i:'timer',c:'gm2',d:'Does it match? 60 seconds on the clock.',need:m=>m.ws.length>=4,lock:'Needs 4 taught words'},
 {id:'spell',n:'Word scramble',i:'spell',c:'gm5',d:'Unscramble the letters to spell the word.',need:m=>spellable(m.ws).length>=3,lock:'Needs 3 taught single words'},
 {id:'build',n:'Sentence builder',i:'open',c:'gm4',d:'Tap the words into the right order.',need:m=>buildable(m.ph).length>=1,lock:'Needs taught example sentences'},
 {id:'gap',n:'Missing word',i:'search',c:'gm6',d:'Find the word that completes the sentence.',need:m=>m.ph.length>=2,lock:'Needs a few taught sentences'},
 {id:'conj',n:'Verb conjugation',i:'bolt',c:'gm2',d:'Conjugate verbs in the tenses you’ve learnt.',need:m=>m.tenses.length>0,lock:'Opens after your teacher teaches a verb tense'},
 {id:'translate',n:'Translation challenge',i:'words',c:'gm1',d:'Translate taught phrases both ways.',need:m=>m.ph.length>=3,lock:'Needs 3 taught sentences'},
 {id:'dialogue',n:'Dialogue completion',i:'chat',c:'gm3',d:'Choose the right reply in a conversation.',need:m=>m.dlg.length>=2,lock:'Opens when your lessons include short dialogues'},
 {id:'listening',n:'Listening identification',i:'phones',c:'gm4',d:'Listen and pick the sentence you heard.',need:m=>!!A.tts&&m.ph.length>=2,lock:'Needs audio and a few taught sentences'}];
const gameName=id=>(GAMES.find(g=>g.id===id)||CATS.find(c=>c.id===id))?.n||({lesson:'Topic workout',mix:'Mixed revision',review:'Fix your mistakes',flash:'Flashcards',custom:'Teacher set',build:'Sentence builder',spell:'Word scramble'})[id]||id;

/* ======================= PEOPLE, CLASSES, ATTENDANCE, ASSIGNMENT STATUS =======================
   Student = roster record (one per learner, linked to one account). Class = a named group of roster ids.
   A class never unlocks anything: only a confirmed lesson does, and for a class lesson only for students marked present. */

/* ---------- built-in avatars: a small set of friendly monsters ---------- */
/* id: [name, background, body colour, body shape, eyes, mouth, extra] */
const AVS={
 m1:['Blob','#ece8ff','#5b3ff0','blob',2,'grin','antennae'],
 m2:['Fang','#dcf6ec','#16b47f','round',1,'fang','horns'],
 m3:['Spike','#ffe3df','#ff6b5e','spiky',3,'o',''],
 m4:['Tall','#dcebff','#2b8cf0','tall',2,'teeth','ears'],
 m5:['Sunny','#fff1c9','#e8a400','round',2,'smile','antennae'],
 m6:['Gloop','#e3f4f4','#0f8f8f','drip',2,'o','horns'],
 m7:['Boxy','#f0e3ec','#b8486a','box',3,'teeth',''],
 m8:['Nox','#e2e1ea','#2d2a4a','blob',1,'grin','ears'],
 m9:['Fizz','#ffe7d6','#e8742d','spiky',2,'fang','antennae'],
 m10:['Moss','#e6efd9','#4f8a3a','tall',1,'smile','horns']};
function avSVG(id){
  const v=AVS[id];if(!v)return'';const[,,c,sh,ne,mo,ex]=v,dk='#231f33';
  const B={blob:'M8 37c-1.5-9 1-21 12-21s13.5 12 12 21z',round:'M20 13a12 12 0 1 1 0 24 12 12 0 0 1 0-24z',
    spiky:'M7 37l2-14 3 3 2-8 3 4 3-7 3 7 3-4 2 8 3-3 2 14z',tall:'M11 37V16a9 9 0 0 1 18 0v21z',
    drip:'M9 31V22a11 11 0 0 1 22 0v9c0 3-2 3-2.5 0s-2.5-3-3 1-3 4-3.5 0-2.5-4-3 0-3 3-3.5 0-2 2-2.5 0-2-3-2.5-1z',box:'M10 15h20a2 2 0 0 1 2 2v20H8V17a2 2 0 0 1 2-2z'};
  let s='';
  if(ex==='antennae')s+=`<g stroke="${c}" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M16 ${sh==='tall'?9:15}l-3-6M24 ${sh==='tall'?9:15}l3-6"/></g><circle cx="12.6" cy="${sh==='tall'?2.8:8.8}" r="2" fill="${c}"/><circle cx="27.4" cy="${sh==='tall'?2.8:8.8}" r="2" fill="${c}"/>`;
  if(ex==='horns')s+=`<path d="M12.5 ${sh==='tall'?12:16}l-2.5-7 6 4zM27.5 ${sh==='tall'?12:16}l2.5-7-6 4z" fill="#f6efe2" stroke="${dk}" stroke-width=".6"/>`;
  if(ex==='ears')s+=`<path d="M9 ${sh==='tall'?18:22}l-4-6 7 1.5zM31 ${sh==='tall'?18:22}l4-6-7 1.5z" fill="${c}"/>`;
  s+=`<path d="${B[sh]}" fill="${c}"/><path d="${B[sh]}" fill="#fff" opacity=".12" transform="translate(-1.5 -1.5) scale(.98)"/>`;
  const ey=sh==='tall'?21:sh==='spiky'?25:24;
  const E=ne===1?[[20,ey,4.2]]:ne===3?[[14.2,ey+1,2.6],[20,ey-2.5,2.9],[25.8,ey+1,2.6]]:[[16,ey,3.2],[24,ey,3.2]];
  s+=E.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x+r*.25}" cy="${y+r*.15}" r="${r*.48}" fill="${dk}"/><circle cx="${x+r*.05}" cy="${y-r*.2}" r="${r*.16}" fill="#fff"/>`).join('');
  const my=ey+(ne===1?7:6);
  const M={grin:`<path d="M15 ${my}q5 5 10 0z" fill="${dk}"/><path d="M17.5 ${my+1.6}q2.5 1.6 5 0" fill="#ff8fa3"/>`,
    fang:`<path d="M15.5 ${my}q4.5 3.5 9 0" fill="none" stroke="${dk}" stroke-width="1.4" stroke-linecap="round"/><path d="M17.6 ${my+1.2}l1 2.4 1-2.2z" fill="#fff"/>`,
    o:`<ellipse cx="20" cy="${my+.8}" rx="2.2" ry="2.6" fill="${dk}"/>`,
    teeth:`<rect x="14.5" y="${my-.5}" width="11" height="4.5" rx="2" fill="${dk}"/><path d="M16.5 ${my-.5}h7v1.8h-7z" fill="#fff"/><path d="M18.8 ${my-.5}v1.8M21.2 ${my-.5}v1.8" stroke="${dk}" stroke-width=".5"/>`,
    smile:`<path d="M16 ${my}q4 4 8 0" fill="none" stroke="${dk}" stroke-width="1.5" stroke-linecap="round"/><circle cx="13.5" cy="${my-1}" r="1.6" fill="#ff8fa3" opacity=".55"/><circle cx="26.5" cy="${my-1}" r="1.6" fill="#ff8fa3" opacity=".55"/>`};
  s+=M[mo]||'';
  return`<svg viewBox="0 0 40 40" aria-hidden="true">${s}</svg>`;
}
const AV_DEFAULT=sid=>{const k=Object.keys(AVS);let h=0;for(const ch of String(sid||'x'))h=(h*31+ch.charCodeAt(0))>>>0;return k[h%k.length]};

/* a student's own avatar choice wins over a teacher-uploaded photo; with neither, initials */
function avOf(p){if(!p)return'';if(p.av)return p.av;if(p.uid&&A.work?.[p.uid]?.profile?.av)return A.work[p.uid].profile.av;if(p.v===2){const w=W();return w?.profile?.av||''}return''}
const profOf=r=>(r?.uid&&A.work?.[r.uid]?.profile)||{};
const dispName=r=>profOf(r).display||r?.name||'';

/* ---------- classes ---------- */
const classList=all=>Object.values(A.classes||{}).filter(c=>c&&c.id&&(all||c.status!=='archived')).sort((a,b)=>(a.name||'').localeCompare(b.name||''));
const membersOf=cid=>(A.classes?.[cid]?.sids||[]).filter(s=>A.roster[s]);
const classesOf=sid=>classList().filter(c=>(c.sids||[]).includes(sid));
const whoOf=l=>{const c=lesCidOf(l);return c?(A.classes?.[c]?.name||'Class')+' · class':sName(l?.sid)};
const PRESENT=['present','late'];
/* a lesson belongs to a student's history if it was theirs, or a class lesson they attended (or, while scheduled, their class's) */
const inLesson=(l,sid)=>l.sid===sid||(!!l.cid&&(l.status==='done'?PRESENT.includes(l.att?.[sid]):(A.classes?.[l.cid]?.sids||[]).includes(sid)));

/* ---------- assignments: who gets them and where each student's copy stands ---------- */
const asgSids=a=>[...new Set([...(a?.sids||[]),...(a?.cids||[]).flatMap(membersOf)])].filter(s=>A.roster[s]);
const isDraft=a=>a?.status==='draft';
const AST={new:['Not started','pill info'],progress:['In progress','pill lv'],submitted:['Submitted','pill due'],review:['Under review','pill due'],returned:['Returned for corrections','pill bad'],resubmitted:['Resubmitted','pill due'],graded:['Completed','pill ok']};
const astPill=k=>`<span class="${AST[k][1]}">${AST[k][0]}</span>`;
function subState(s,f,old){
  const at=s?.attempts||[],rd=f?.rounds||[],la=at[at.length-1],lr=rd[rd.length-1];
  if(la&&(!lr||la.at>lr.at))return f?.reviewAt>=la.at?'review':at.length>1?'resubmitted':'submitted';
  if(lr)return lr.final?'graded':'returned';
  if(old?.grade)return'graded';if(old?.text)return'submitted';
  return s?.started?'progress':'new';
}
/* teacher side: one student's copy of an assignment */
function copyOf(a,sid){const u=A.roster[sid]?.uid,s=u&&A.subs[u]?.items?.[a.id],f=u&&A.feedback[u]?.items?.[a.id],old={text:u&&A.work[u]?.subs?.[a.id]?.text,grade:a.grades?.[sid]};return{sid,uid:u,s,f,old,st:subState(s,f,old)}}
const TODO=['submitted','resubmitted','review'];
function pendingSubs(){const out=[];Object.values(A.assignments).forEach(a=>{if(!a||isDraft(a))return;asgSids(a).forEach(sid=>{const c=copyOf(a,sid);if(TODO.includes(c.st))out.push({a,sid,...c,at:c.s?.attempts?.slice(-1)[0]?.at||0})})});return out.sort((x,y)=>x.at-y.at)}
/* where an assignment sits in the curriculum */
function placeOf(key){if(!key)return null;for(const c of courseList())for(const m of c.modules||[])if((m.items||[]).some(i=>i.key===key))return{course:c.title,module:m.title,lesson:titleOf(key)};return{course:'',module:'',lesson:titleOf(key)}}
const lesCidOf=l=>l?.cid||(String(l?.sid||'').startsWith('c:')?l.sid.slice(2):'');
const lesSids=l=>{const c=lesCidOf(l);return c?(A.classes?.[c]?.sids||[]).filter(s=>A.roster[s]):l?.sid?[l.sid]:[]};
const lesDraft=s=>{const l=clone(s);if(l.cid)l.sid='c:'+l.cid;return l};

/* ======================= TEACHER PORTAL ======================= */
const TV={};
const students=(all)=>Object.values(A.roster).filter(r=>r&&r.id&&(all||r.status!=='archived')).sort((a,b)=>(a.name||'').localeCompare(b.name||''));
const sName=sid=>A.roster[sid]?.name||'No student';
function unreadFor(uid){const m=A.smsgs[uid]?.items||[],last=m[m.length-1];return last&&!(A.ui.read?.[uid]>=last.at)?1:0}
const unreadAll=()=>students().reduce((n,r)=>n+(r.uid?unreadFor(r.uid):0),0);
const TNAV=[['dashboard','Dashboard','home'],['students','My students','users',()=>Object.keys(A.joins).filter(u=>!linkedSid(u)).length],['planner','Lesson planner','clip'],['curriculum','Courses & curriculum','book'],['assignments','Assignments','check',()=>pendingSubs().length],['library','Practice library','spark'],['calendar','Calendar & scheduling','cal'],['analytics','Progress & analytics','chart'],['messages','Messages','chat',unreadAll],['settings','Settings','gear']];
const linkedSid=uid=>Object.values(A.roster).find(r=>r?.uid===uid)?.id;
const statusPill=s=>`<span class="pill ${s==='active'?'ok':s==='paused'?'due':s==='invited'?'info':''}">${esc(({active:'Active',paused:'Paused',invited:'Not linked yet',archived:'Archived'})[s]||s)}</span>`;
const loading=()=>`<div class="empty"><p>${A.slow?'Still loading… check your connection.':'Loading…'}</p></div>`;
const head=(title,sub,actions='')=>`<div class="ph"><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div><div class="row">${actions}</div></div>`;
const crumb=(view,label,extra='')=>`<div class="crumb"><button class="ghost sm" data-a="go" data-v="${view}">${ico('back')} ${label}</button>${extra}</div>`;
function nextLessonOf(sid){return lessonsOf(sid).find(l=>l.status==='scheduled'&&l.date>=today())}
function progressOf(sid){const r=A.roster[sid];const items=(r?.courses||['core']).map(courseById).filter(Boolean).flatMap(itemsOf);const d=items.filter(i=>r?.unlocked?.[i.key]).length;return{d,n:items.length}}

/* ---------- dashboard ---------- */
TV.dashboard=()=>{
  if(!ready('roster','lessons'))return head('Dashboard')+loading();
  const set=A.settings||{},t=today(),h=new Date().getHours(),act=students().filter(r=>r.status==='active'||r.status==='invited');
  const all=lessonsOf(),todays=all.filter(l=>l.date===t&&l.status!=='cancelled'),up=all.filter(l=>l.date>t&&l.status==='scheduled').slice(0,6);
  const recent=all.filter(l=>l.status==='done').sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)).slice(0,5),pend=pendingSubs();
  const overdue=Object.values(A.assignments).filter(a=>a&&!isDraft(a)&&a.due&&a.due<t).reduce((n,a)=>n+asgSids(a).filter(sid=>{const st=copyOf(a,sid).st;return st==='new'||st==='progress'}).length,0);
  const feed=[];students().forEach(r=>{const w=r.uid&&A.work[r.uid];(w?.hist||[]).slice(-6).forEach(x=>feed.push({at:x.at,r,t:`${x.kind==='chat'?'Practised a conversation':'Practised '+(x.title||'')} · ${x.ok}/${x.n} correct`}));Object.entries(w?.subs||{}).forEach(([aid,s])=>feed.push({at:s.at,r,t:`Handed in “${A.assignments[aid]?.title||'an assignment'}”`}));(A.smsgs[r.uid]?.items||[]).slice(-2).forEach(m=>feed.push({at:m.at,r,t:'Sent you a message'}))});
  feed.sort((a,b)=>b.at-a.at);
  const greet=h<12?'Good morning':h<18?'Good afternoon':'Good evening';
  const legacy=A.legacy.length?`<div class="card c-sun" style="border:0;margin-bottom:18px"><div class="row sp"><div><b>${A.legacy.length} lesson plan${A.legacy.length>1?'s':''} from the old planner</b><p class="small">Bring them into the new lesson planner. Their learner names don’t link to students, so they arrive unassigned.</p></div><button class="pri" data-a="importLegacy">Import them</button></div></div>`:'';
  return head(`${greet}${set.teacherName?', '+esc(set.teacherName.split(' ')[0]):''}`,`${fmtLong(t)} · ${todays.length?`${todays.length} lesson${todays.length>1?'s':''} today`:'No lessons today'}${pend.length?` · ${pend.length} submission${pend.length>1?'s':''} to review`:''}`,`<button class="pri" data-a="newLesson">${ico('plus')} Create a lesson</button>`)+legacy+
  nextBand(all,t)+
  (act.length?'':`<div class="card c-lav" style="border:0;margin-bottom:18px"><h2>Set up your tutoring space</h2><ol class="steps" style="margin-top:12px"><li><em>1</em><div><b>Add your first student.</b>Their portal is created ${onWeb?'as soon as you link their account, after they sign in for the first time.':'as soon as you link their Claude account.'}</div></li><li><em>2</em><div><b>Plan a lesson for them.</b>Pick a lesson from the curriculum and the session plan fills itself in.</div></li><li><em>3</em><div>${onWeb?'<b>Send them the website address.</b>They sign in with their email and press “Let my teacher know I’m here”. Then you link them, and they see only their own portal.':'<b>Share this page with them.</b>From the page’s Share menu on claude.ai, with permission to interact. They sign in and see only their own portal.'}</div></li></ol><div class="row" style="margin-top:14px"><button class="pri" data-a="addStudent">${ico('plus')} Add a student</button>${set.teacherName?'':`<button data-a="go" data-v="settings">Add your name</button>`}</div></div>`)+
  `<div class="grid g4"><div class="stat c-lav"><b>${act.length}</b><span>Active students</span></div><div class="stat c-blue"><b>${all.filter(l=>l.status==='scheduled'&&l.date>=t&&l.date<=addDays(t,6)).length}</b><span>Lessons in the next 7 days</span></div><div class="stat c-sun"><b>${pend.length}</b><span>Submissions to review</span></div><div class="stat c-green"><b>${all.filter(l=>l.status==='done'&&(l.doneAt||0)>Date.now()-30*864e5).length}</b><span>Lessons taught, last 30 days</span></div></div>
  <div class="card" style="margin-top:18px"><h3>Quick actions</h3><div class="qa">${[['addStudent','users','Add a student'],['newLesson','clip','Create a lesson'],['schedule','cal','Schedule a session'],['newAssignment','check','Create an assignment'],['newPractice','spark','Add a practice activity']].map(([a,i,n])=>`<button data-a="${a}">${ico(i)}<span>${n}</span></button>`).join('')}</div></div>
  <div class="grid main2" style="margin-top:18px"><div class="grid" style="align-content:start">
   <div class="card"><div class="hd"><h3>Today’s schedule</h3><button class="ghost sm" data-a="go" data-v="calendar">Calendar</button></div>${todays.length?`<div class="sched">${todays.map(slot).join('')}</div>`:'<p class="muted">Nothing scheduled today.</p>'}</div>
   <div class="card"><div class="hd"><h3>Upcoming lessons</h3><button class="ghost sm" data-a="go" data-v="planner">Lesson planner</button></div>${up.length?`<div class="sched">${up.map(slot).join('')}</div>`:'<p class="muted">No upcoming lessons. Plan one from a student’s profile or the lesson planner.</p>'}</div>
   <div class="card"><div class="hd"><h3>Student progress</h3><button class="ghost sm" data-a="go" data-v="analytics">Analytics</button></div>${act.length?`<div class="bars">${act.map(r=>{const p=progressOf(r.id);return`<div class="bar"><span>${esc(r.name)}</span><i><span style="width:${pct(p.d,p.n)}%"></span></i><em>${p.d}/${p.n}</em></div>`}).join('')}</div><p class="muted small" style="margin-top:10px">Lessons completed in each student’s assigned courses.</p>`:'<p class="muted">Add students to see their progress.</p>'}</div>
  </div><div class="grid" style="align-content:start">
   <div class="card"><div class="hd"><h3>Pending assignments</h3><button class="ghost sm" data-a="go" data-v="assignments">All</button></div>${pend.length?`<div class="list">${pend.slice(0,5).map(x=>`<div class="li">${avatar(A.roster[x.sid])}<div class="tx"><b>${esc(x.a.title)}</b><span>${esc(dispName(A.roster[x.sid]))} · ${x.at?ago(x.at):"typed answer"}</span></div><button class="sm" data-a="go" data-v="review" data-s-aid="${esc(x.a.id)}" data-s-sid="${esc(x.sid)}">Correct</button></div>`).join('')}</div>`:`<p class="muted">Nothing waiting for review.</p>`}${overdue?`<p class="pill bad" style="margin-top:10px">${overdue} overdue and not handed in</p>`:''}</div>
   <div class="card"><h3>Recently completed lessons</h3>${recent.length?`<div class="list">${recent.map(l=>`<div class="li"><div class="tx"><b>${esc(l.title)}</b><span>${esc(whoOf(l))} · ${fmtShort(l.date)}</span></div><button class="sm" data-a="openLesson" data-v="${esc(l.id)}">Open</button></div>`).join('')}</div>`:'<p class="muted">Lessons you mark as completed appear here.</p>'}</div>
   <div class="card"><h3>Recent student activity</h3>${feed.length?`<div class="list">${feed.slice(0,7).map(f=>`<div class="li">${avatar(f.r)}<div class="tx"><b>${esc(f.r.name)}</b><span>${esc(f.t)} · ${ago(f.at)}</span></div></div>`).join('')}</div>`:'<p class="muted">When students practise or hand in work, it shows here.</p>'}</div>
  </div></div>`;
};
function slot(l){return`<div class="slot"><time>${esc(l.time||'—')}</time><div><b>${esc(l.title||'Untitled lesson')}</b><span>${esc(whoOf(l))} · ${fmtShort(l.date)} · ${l.dur||lmins(l)} min</span></div><div class="row">${l.status==='done'?'<span class="pill ok">Done</span>':`<button class="sm sec" data-a="runLesson" data-v="${esc(l.id)}">${ico('play')} Run</button>`}<button class="sm" data-a="openLesson" data-v="${esc(l.id)}">Open</button></div></div>`}
ACT.importLegacy=async()=>{
  const made=A.legacy.map(p=>newLesson({id:'old-'+p.id,title:p.title||'Untitled lesson',date:p.date||today(),time:p.time||'',level:p.level||'A1',key:p.unit?'u:'+p.unit:'',objectives:p.objective||'',materials:p.mat||'',hw:p.hw||'',status:p.done?'done':'scheduled',review:{taught:'',improve:p.notes||'',summary:'',priv:p.who?'Learner in the old planner: '+p.who:''},acts:(p.stages||[]).map(s=>ACT0(s.n,+s.m||0,s.a||'',(s.say||[]).join('\n'),s.check||'','',s.tip||''))}));
  try{for(const l of made)await put('lessons/'+l.id,l);A.ui.imported=[...(A.ui.imported||[]),...A.legacy.map(p=>p.id)];saveUI();A.legacy=[];toast(made.length+' lessons imported');render()}catch(e){toast('Couldn’t import them this time')}
};

/* ---------- students ---------- */
TV.students=()=>{
  if(!ready('roster'))return head('My students')+loading();
  const f=A.sel.sf||'current',list=students(true).filter(r=>f==='all'||(f==='archived'?r.status==='archived':r.status!=='archived'));
  const waiting=Object.entries(A.joins).filter(([u])=>!linkedSid(u));
  return head('My students',`${students().length} student${students().length===1?'':'s'}. Click a student to see their profile, progress and learning access.`,`<button class="pri" data-a="addStudent">${ico('plus')} Add a student</button>`)+
  (waiting.length?`<div class="card c-blue" style="border:0;margin-bottom:18px"><h3>Waiting to join</h3><p class="small" style="margin:4px 0 10px">These people opened your page and asked to join. Create a student for them, or link them to a student you already added.</p><div class="list">${waiting.map(([u,j])=>`<div class="li">${avatar({name:nameOf(u)||'?'})}<div class="tx"><b>${esc(nameOf(u)||'Someone')}</b><span>Asked ${ago(j.at)}</span></div><button class="sm pri" data-a="addStudent" data-v="${esc(u)}">Create student</button>${students().filter(r=>!r.uid).length?`<button class="sm" data-a="linkPick" data-v="${esc(u)}">Link to…</button>`:''}<button class="sm ghost" data-a="dismissJoin" data-v="${esc(u)}">Dismiss</button></div>`).join('')}</div></div>`:'')+
  `<div class="row sp" style="margin-bottom:12px"><div class="tabs">${[['current','Current'],['archived','Archived'],['all','All']].map(([k,n])=>`<button aria-pressed="${f===k}" data-a="sf" data-v="${k}">${n}</button>`).join('')}</div></div>`+
  (list.length?`<div class="card" style="padding:8px 12px"><div class="scroll"><table class="stack"><thead><tr><th>Student</th><th>Age</th><th>Level</th><th>Status</th><th>Next lesson</th><th>Recent progress</th></tr></thead><tbody>${list.map(r=>{const n=nextLessonOf(r.id),p=progressOf(r.id),w=r.uid&&A.work[r.uid],last=(w?.hist||[]).slice(-1)[0];return`<tr class="click" data-a="go" data-v="student" data-s-sid="${esc(r.id)}"><td><div class="row" style="flex-wrap:nowrap;gap:12px">${avatar(r)}<b>${esc(r.name)}</b></div></td><td>${esc(r.age||'')}</td><td><span class="pill lv">${esc(lvName(r.level))}</span></td><td>${statusPill(r.status)}</td><td>${n?`${esc(fmtShort(n.date))}${n.time?' '+esc(n.time):''}`:'<span class="muted">None</span>'}</td><td><div class="prog" style="max-width:140px"><span style="width:${pct(p.d,p.n)}%"></span></div><span class="muted small">${p.d} lessons${last?' · practised '+ago(last.at):''}</span></td></tr>`}).join('')}</tbody></table></div></div>`:`<div class="empty"><h3>${f==='archived'?'No archived students':'No students yet'}</h3><p>Add a student to plan lessons for them and give them their own portal.</p><button class="pri" data-a="addStudent">${ico('plus')} Add a student</button></div>`);
};
ACT.sf=v=>{A.sel.sf=v;render()};
ACT.dismissJoin=v=>saved(del('joins/'+v),'Dismissed');
const stuFields=()=>`<div class="fg">${fld('Full name',inp('stu.name',{req:1,id:'stu-name'}))}${fld('Age',inp('stu.age',{type:'number',min:3}))}${fld('Spanish level',sel('stu.level',CEFR.map(l=>[l,lvName(l)])))}${fld('Status',sel('stu.status',[['active','Active'],['paused','Paused'],['invited','Not linked yet'],['archived','Archived']]))}${fld('Email <small>(for your records)</small>',inp('stu.email',{type:'email'}))}${fld('Phone <small>(for your records)</small>',inp('stu.phone'))}${fld('Learning objectives',area('stu.goals',{rows:3,ph:'e.g. Hold a conversation with family in Mexico by summer'}),'full')}</div>`;
ACT.addStudent=uid=>{
  A.d.stu={id:nid(),name:uid?nameOf(uid):'',age:'',level:'A0',status:uid?'active':'invited',email:'',phone:'',goals:'',uid:uid||'',courses:['core'],unlocked:{},created:Date.now()};
  modal(`<form id="stu-form"><div class="dh"><h2>Add a student</h2><button type="button" class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd">${stuFields()}<p class="muted small">${uid?'This student is linked to the account that asked to join: their portal opens straight away.':onWeb?'After saving, send the student this website’s address. They sign in with their email and press “Let my teacher know I’m here”. You then link them from My students, and their portal opens.':'After saving, link their Claude account from their profile (Learning access). Until then they have no portal.'} The built-in course is assigned; change it under Learning access.</p></div><div class="df"><button type="button" data-a="close">Cancel</button><button class="pri" type="submit">Add student</button></div></form>`);
  $('#stu-form').onsubmit=async e=>{e.preventDefault();const s=A.d.stu;s.name=s.name.trim();if(!s.name){toast('Add a name');return}try{await put('roster/'+s.id,s);if(s.uid)await del('joins/'+s.uid).catch(()=>{});A.roster[s.id]=s;queuePortal(s.id);closeModal();go('student',{sid:s.id,tab:'profile'});toast(s.name+' added')}catch(err){toast('Couldn’t add the student')}};
  setTimeout(()=>$('#stu-name')?.focus(),30);
};
ACT.linkPick=uid=>{
  modal(`<div class="dh"><h2>Link ${esc(nameOf(uid)||'this person')} to a student</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><div class="list">${students().filter(r=>!r.uid).map(r=>`<div class="li">${avatar(r)}<div class="tx"><b>${esc(r.name)}</b></div><button class="sm pri" data-a="doLink" data-v="${esc(r.id+'|'+uid)}">Link</button></div>`).join('')}</div></div>`);
};
ACT.doLink=async v=>{const[sid,uid]=v.split('|');const r=clone(A.roster[sid]);if(!r)return;if(linkedSid(uid)&&linkedSid(uid)!==sid){toast('That account is already linked to '+sName(linkedSid(uid)));return}r.uid=uid;if(r.status==='invited')r.status='active';try{await put('roster/'+sid,r);A.roster[sid]=r;await del('joins/'+uid).catch(()=>{});queuePortal(sid);closeModal();toast('Account linked: their portal is ready');render()}catch(e){toast('Couldn’t link the account')}};
ACT.unlink=async sid=>{const r=clone(A.roster[sid]);if(!r?.uid)return;const old=r.uid;r.uid='';r.status='invited';try{await put('roster/'+sid,r);await del('portal/'+old).catch(()=>{});delete lastP[sid];A.roster[sid]=r;toast('Account unlinked: they no longer see a portal');render()}catch(e){toast('Couldn’t unlink')}};

/* ---------- one student ---------- */
TV.student=()=>{
  const sid=A.sel.sid,r=A.roster[sid];if(!r)return ready('roster')?crumb('students','My students')+'<div class="empty"><h3>Student not found</h3></div>':loading();
  const tab=A.sel.tab||'profile',w=(r.uid&&A.work[r.uid])||{},n=nextLessonOf(sid);
  const tabs=[['profile','Profile'],['learning','Learning'],['practice','Practice & games'],['notes','Teacher observations'],['access','Learning access']];
  return crumb('students','My students')+`<div class="card" style="margin-bottom:18px"><div class="row" style="gap:18px;align-items:center">${avatar(r,'xl')}<div style="flex:1;min-width:200px"><h1>${esc(r.name)}</h1><div class="row" style="margin-top:8px"><span class="pill lv">${esc(lvName(r.level))}</span>${statusPill(r.status)}${r.age?`<span class="pill">${esc(r.age)} years old</span>`:''}<span class="xp">${ico('star')} ${xpOf(w)} XP</span></div><p class="muted small" style="margin-top:8px">${n?`Next lesson: ${esc(n.title)}, ${esc(fmtLong(n.date))}${n.time?' at '+esc(n.time):''}`:'No lesson scheduled'}</p></div><div class="row"><button class="pri" data-a="newLesson" data-v="${esc(sid)}">${ico('plus')} Plan a lesson</button><button data-a="newAssignment" data-v="${esc(sid)}">Assign work</button>${r.uid?`<button data-a="go" data-v="messages" data-s-uid="${esc(r.uid)}">Message</button>`:''}<button data-a="preview" data-v="${esc(sid)}">${ico('eye')} Preview portal</button></div></div></div>
  <div class="tabs" style="margin-bottom:18px">${tabs.map(([k,n])=>`<button aria-pressed="${tab===k}" data-a="stab" data-v="${k}">${n}</button>`).join('')}</div>`+({profile:(r,w)=>stuProfile(r)+stuExtra(r,w),learning:stuLearning,practice:stuPractice,notes:stuNotes,access:stuAccess})[tab](r,w);
};
ACT.stab=v=>{A.sel.tab=v;A.d.stu=null;render()};
function stuProfile(r){
  const ed=A.d.stu&&A.d.stu.id===r.id;
  if(ed)return`<div class="card"><h2>Edit details</h2><div style="margin-top:14px">${stuFields()}</div><div class="row end" style="margin-top:16px"><button data-a="stuCancel">Cancel</button><button class="pri" data-a="stuSave">Save changes</button></div></div>`;
  return`<div class="grid g2"><div class="card"><div class="hd"><h3>Personal information</h3><button class="sm" data-a="stuEdit">${ico('edit')} Edit</button></div><div class="list">${[['Name',r.name],['Age',r.age],['Email',r.email],['Phone',r.phone],['Account status',({active:'Active',paused:'Paused',invited:'Not linked yet',archived:'Archived'})[r.status]],[onWeb?'Sign-in account':'Claude account',r.uid?(nameOf(r.uid)||'Linked'):'Not linked'],['Added',r.created?new Date(r.created).toLocaleDateString('en-GB'):'']].map(([k,v])=>`<div class="li"><div class="tx"><span>${k}</span><b>${esc(v||'—')}</b></div></div>`).join('')}</div></div>
  <div class="grid" style="align-content:start"><div class="card"><h3>Profile picture</h3><div class="row" style="gap:16px">${avatar(r,'lg')}${A.assets?`<label class="btn">${ico('up')} Upload a photo<input type="file" class="sr" id="stu-photo" accept="image/*"></label>${r.photo?'<button class="ghost" data-a="photoDel">Remove</button>':''}`:'<p class="muted small">Only the owner or an editor of this page can upload photos.</p>'}</div></div>
  <div class="card"><div class="hd"><h3>Learning objectives</h3><button class="sm" data-a="stuEdit">${ico('edit')} Edit</button></div><p style="white-space:pre-wrap">${esc(r.goals||'No objectives yet.')}</p></div></div></div>`;
}
ACT.stuEdit=()=>{A.d.stu=clone(A.roster[A.sel.sid]);A.sel.tab='profile';render()};
ACT.stuCancel=()=>{A.d.stu=null;render()};
ACT.stuSave=async()=>{const s=A.d.stu;if(!s?.name?.trim()){toast('Add a name');return}s.name=s.name.trim();try{await put('roster/'+s.id,s);A.roster[s.id]=clone(s);A.d.stu=null;queuePortal(s.id);toast('Saved');render()}catch(e){toast('Couldn’t save')}};
document.addEventListener('change',async e=>{
  if(e.target.id!=='stu-photo'||!e.target.files[0])return;const f=e.target.files[0],sid=A.sel.sid;
  try{toast('Uploading…');const res=await A.assets.upload(f);const r=clone(A.roster[sid]);r.photo=res.id;await put('roster/'+sid,r);A.roster[sid]=r;queuePortal(sid);toast('Photo updated');render()}catch(err){toast(err?.message||'Couldn’t upload the photo')}
});
ACT.photoDel=async()=>{const r=clone(A.roster[A.sel.sid]);r.photo='';await saved(put('roster/'+r.id,r),'Photo removed');queuePortal(r.id)};
function stuLearning(r,w){
  const sid=r.id,les=lessonsOf(sid),done=les.filter(l=>l.status==='done').reverse(),up=les.filter(l=>l.status==='scheduled'&&l.date>=today());
  const p=r.uid?buildPortal(sid):buildPortal(sid),words=wordsFor(p),asg=Object.values(A.assignments).filter(a=>a&&!isDraft(a)&&asgSids(a).includes(sid));
  return`<div class="grid main2"><div class="grid" style="align-content:start">
   <div class="card"><h3>Current modules</h3>${(r.courses||['core']).map(courseById).filter(Boolean).map(c=>{const its=itemsOf(c),d=its.filter(i=>r.unlocked?.[i.key]).length;const curM=(c.modules||[]).find(m=>(m.items||[]).some(i=>!r.unlocked?.[i.key]));return`<div style="margin-bottom:14px"><div class="row sp"><b>${esc(c.title)}</b><span class="muted small">${d}/${its.length} lessons</span></div><div class="prog" style="margin:8px 0"><span style="width:${pct(d,its.length)}%"></span></div><span class="small muted">${curM?'Working on: '+esc(curM.title):'All modules complete'}${p.current?' · Current lesson: '+esc(titleOf(p.current)):''}</span></div>`}).join('')}</div>
   <div class="card"><h3>Upcoming lessons</h3>${up.length?`<div class="sched">${up.map(slot).join('')}</div>`:`<p class="muted">None scheduled.</p>`}<button class="sec" style="margin-top:12px" data-a="newLesson" data-v="${esc(sid)}">${ico('plus')} Plan a lesson</button></div>
   <div class="card"><h3>Learning history</h3>${done.length?`<div class="list">${done.map(l=>`<div class="li"><div class="tx"><b>${esc(l.title)}</b><span>${fmtShort(l.date)}${l.review?.improve?' · To improve: '+esc(l.review.improve.slice(0,90)):''}</span></div><button class="sm" data-a="openLesson" data-v="${esc(l.id)}">Open</button></div>`).join('')}</div>`:'<p class="muted">No completed lessons yet.</p>'}</div>
  </div><div class="grid" style="align-content:start">
   <div class="card"><h3>Completed curriculum</h3><div class="stat c-green" style="margin-bottom:10px"><b>${Object.keys(r.unlocked||{}).length}</b><span>lessons unlocked</span></div><div class="list">${Object.keys(r.unlocked||{}).slice(-8).reverse().map(k=>`<div class="li"><div class="tx"><b>${esc(titleOf(k))}</b><span>${esc(fmtDT(r.unlocked[k].at))}</span></div></div>`).join('')}</div></div>
   <div class="card"><h3>Unlocked practice</h3><div class="bars"><div class="bar"><span>Words</span><i><span style="width:100%"></span></i><em>${words.length}</em></div><div class="bar"><span>Phrases</span><i><span style="width:100%"></span></i><em>${phrasesFor(p).length}</em></div><div class="bar"><span>Grammar sets</span><i><span style="width:100%"></span></i><em>${tensesFor(p).length+contrastsFor(p).length}</em></div><div class="bar"><span>Your activities</span><i><span style="width:100%"></span></i><em>${p.practice.length}</em></div></div></div>
   <div class="card"><h3>Assignment history</h3>${asg.length?`<div class="list">${asg.map(a=>{const c=copyOf(a,sid),g=a.grades?.[sid];return`<div class="li"><div class="tx"><b>${esc(a.title)}</b><span>${a.due?'Due '+fmtShort(a.due):'No due date'}${g&&g.score!=null?' · grade '+esc(g.score)+(a.max?'/'+a.max:''):''}</span></div>${astPill(c.st)}${c.st!=='new'&&c.st!=='progress'?`<button class="sm" data-a="go" data-v="review" data-s-aid="${esc(a.id)}" data-s-sid="${esc(sid)}">Open</button>`:''}</div>`}).join('')}</div>`:'<p class="muted">No assignments yet.</p>'}</div>
  </div></div>`;
}
function stuNotes(r){
  const sid=r.id;if(!A.d.notes||A.d.notes._sid!==sid)A.d.notes={_sid:sid,...clone(A.notes[sid]||{})};
  const F=[['strengths','Strengths','What they do well'],['weaknesses','Weaknesses','What holds them back'],['mistakes','Recurring mistakes','e.g. ser/estar with location; drops the a in ir a'],['revision','Topics requiring revision','Topics to recycle in warm-ups'],['next','Recommended next steps','What to teach or practise next'],['priv','Private teaching notes','Anything else: never shown to the student']];
  return`<div class="card"><div class="hd"><h3>Teacher observations</h3><span class="pill bad">${ico('lock')} Private: students never see these</span></div><div class="fg">${F.map(([k,n,ph])=>fld(n,area('notes.'+k,{rows:3,ph}))).join('')}</div><div class="row sp" style="margin-top:14px"><span class="muted small">${A.notes[sid]?.at?'Last saved '+fmtDT(A.notes[sid].at):''}</span><button class="pri" data-a="notesSave">Save observations</button></div></div>`;
}
ACT.notesSave=async()=>{const n={...A.d.notes,at:Date.now()},sid=n._sid;delete n._sid;try{await put('notes/'+sid,n);A.notes[sid]=n;toast('Observations saved');render()}catch(e){toast('Couldn’t save')}};
function stuAccess(r){
  const sid=r.id,cs=r.courses||['core'],p=buildPortal(sid);
  const link=r.uid?`<div class="li">${avatar({name:nameOf(r.uid)||r.name})}<div class="tx"><b>${esc(nameOf(r.uid)||'Linked account')}</b><span>Signs in to this page and sees only their own portal.</span></div><button class="sm danger" data-a="unlink" data-v="${esc(sid)}">Unlink</button></div>`:`<p class="small">${onWeb?`Link the account ${esc(r.name)} signs in with. First ask them to open this website, sign in with their email and press “Let my teacher know I’m here”. They then appear under My students, waiting to join. You can also search for them here once they’ve signed in.`:`Link the Claude account ${esc(r.name)} signs in with. Search people in your organization or guests you’ve invited, or ask them to open the page and press “Let my teacher know I’m here”; they then appear under My students, waiting to join.`}</p><div class="row" style="margin-top:10px"><input id="acct-q" placeholder="${onWeb?'Search by name or email':'Search by name'}" style="flex:1 1 220px" data-a2="search"><button data-a="acctSearch">Search</button></div><div id="acct-res" class="list"></div>`;
  return`<div class="grid g2" style="align-items:start"><div class="grid">
   <div class="card"><h3>Account</h3>${link}</div>
   <div class="card"><h3>Level</h3><p class="small muted">Only you change a student’s level. Practice and XP never change it.</p><div class="row" style="margin-top:10px"><select id="lvl-set" style="width:auto">${CEFR.map(l=>`<option value="${l}"${r.level===l?' selected':''}>${lvName(l)}</option>`).join('')}</select><button data-a="setLevel">Update level</button></div></div>
   <div class="card"><h3>Assigned courses</h3><div class="grid" style="gap:0">${courseList().map(c=>`<label class="ck"><input type="checkbox" data-ctog="${esc(c.id)}"${cs.includes(c.id)?' checked':''}> ${esc(c.title)}</label>`).join('')}</div><button class="ghost sm" data-a="customCourse" data-v="${esc(sid)}">${ico('copy')} Make a personal copy of a course for ${esc(r.name)}</button></div>
  </div>
  <div class="card"><h3>Unlocked content</h3><p class="small muted">Lessons unlock when you mark a session with them as completed. You can also unlock or lock one here. Locked lessons, their practice and their vocabulary stay hidden from the student.</p>${p.courses.map(c=>`<h4 style="margin:16px 0 8px">${esc(c.title)}</h4>${c.modules.map(m=>`<details class="mod"${m.items.some(i=>i.state!=='locked')?' open':''}><summary><span>${esc(m.title)}</span><span class="muted small">${m.items.filter(i=>i.state==='done').length}/${m.items.length}</span></summary><div>${m.items.map(i=>`<div class="item ${i.state}" style="cursor:default"><span class="st">${i.state==='done'?ico('ok'):i.state==='current'?ico('play'):ico('lock')}</span><span class="tx"><b>${esc(titleOf(i.key))}</b><span>${i.state==='done'?'Unlocked':i.state==='current'?'Current lesson':'Locked'}</span></span>${i.state==='done'?`<button class="sm" data-a="lockItem" data-v="${esc(i.key)}">Lock</button>`:`<button class="sm" data-a="setCurrent" data-v="${esc(i.key)}">${i.state==='current'?'Clear current':'Set current'}</button><button class="sm sec" data-a="unlockItem" data-v="${esc(i.key)}">Unlock</button>`}</div>`).join('')}</div></details>`).join('')}`).join('')}</div></div>`;
}
async function saveR(r,msg){try{await put('roster/'+r.id,r);A.roster[r.id]=r;queuePortal(r.id);msg&&toast(msg);render()}catch(e){toast('Couldn’t save')}}
ACT.setLevel=()=>{const r=clone(A.roster[A.sel.sid]);r.level=$('#lvl-set').value;saveR(r,'Level updated to '+lvName(r.level))};
ACT.toggleCourse=(cid,el)=>{const r=clone(A.roster[A.sel.sid]);const s=new Set(r.courses||['core']);el.checked?s.add(cid):s.delete(cid);r.courses=[...s];saveR(r)};
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.ctog)ACT.toggleCourse(el.dataset.ctog,el)});
ACT.unlockItem=k=>{const r=clone(A.roster[A.sel.sid]);r.unlocked={...(r.unlocked||{}),[k]:{at:Date.now(),by:'manual'}};if(r.current===k)r.current='';saveR(r,'Unlocked: '+titleOf(k))};
ACT.lockItem=k=>{const r=clone(A.roster[A.sel.sid]);delete r.unlocked[k];saveR(r,'Locked: '+titleOf(k))};
ACT.setCurrent=k=>{const r=clone(A.roster[A.sel.sid]);r.current=r.current===k?'':k;saveR(r)};
ACT.acctSearch=async()=>{
  const q=$('#acct-q')?.value||'',box=$('#acct-res');if(!box)return;
  if(!A.user?.search){box.innerHTML='<p class="muted small">Search isn’t available here. Ask the student to open the page instead.</p>';return}
  box.innerHTML='<p class="muted small">Searching…</p>';
  try{const res=await A.user.search(q);const hits=(Array.isArray(res)?res:res?.results||res?.users||[]).filter(h=>h&&h.id&&h.id!==A.uid);box.innerHTML=hits.length?hits.slice(0,8).map(h=>{A.names[h.id]=h.name||A.names[h.id]||'';return`<div class="li">${avatar({name:h.name})}<div class="tx"><b>${esc(h.name||'Someone')}</b>${h.guest?'<span>Guest</span>':''}</div><button class="sm pri" data-a="doLink" data-v="${esc(A.sel.sid+'|'+h.id)}">Link</button></div>`}).join(''):'<p class="muted small">'+(onWeb?'Nobody found. They need to sign in to this website once before you can find them.':'Nobody found. Ask them to open the page and press “Let my teacher know I’m here”.')+'</p>'}catch(e){box.innerHTML='<p class="muted small">Search failed. Try again.</p>'}
};
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='acct-q'){e.preventDefault();ACT.acctSearch()}});
ACT.preview=sid=>{A.preview=sid;A.quiz=null;A.chat=[];location.hash='home';render();scrollTo(0,0)};
ACT.endPreview=()=>{const sid=A.preview;A.preview=null;A.quiz=null;go('student',{sid,tab:A.sel.tab||'profile'})};
/* the dashboard's lead: the next session, ready to run */
function nextBand(all,t){
  const nx=all.filter(l=>l.status==='scheduled'&&l.date>=t).sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')))[0];
  if(!nx)return students().length?`<div class="band"><div><small>${ico('cal')} Nothing scheduled</small><h2>Plan the next session</h2><p>Pick a student and a lesson from the curriculum: the plan fills itself in.</p></div><div class="row"><button data-a="newLesson">${ico('plus')} Create a lesson</button></div></div>`:'';
  const r=A.roster[nx.sid];
  return`<div class="band"><div><small>${ico('clock')} Next up · ${nx.date===t?'Today':esc(fmtLong(nx.date))}${nx.time?' at '+esc(nx.time):''}</small><h2>${esc(nx.title||'Untitled lesson')}</h2><p>${esc(r?.name||'No student')} · ${nx.dur||lmins(nx)} min · ${(nx.acts||[]).length} activities planned</p></div><div class="row"><button data-a="runLesson" data-v="${esc(nx.id)}">${ico('play')} Run session</button><button class="ghost" data-a="openLesson" data-v="${esc(nx.id)}">Open plan</button></div></div>`;
}

/* ---------- one student: practice & games, read from the same records the student's portal uses ---------- */
const recKinds=()=>[['mix','Mixed revision'],['lesson','Topic workout (choose a topic)'],['review','Fix their mistakes'],...CATS.filter(c=>c.id!=='talk').map(c=>[c.id,'Skill: '+c.n]),...GAMES.map(g=>[g.id,'Game: '+g.n])];
function stuPractice(r,w){
  const sid=r.id,p=buildPortal(sid),ts=topicsOf(p),m=pool(p),first=(r.name||'').split(' ')[0]||'this student';
  const pr=Object.fromEntries(ts.map(t=>[t.key,topicProgress(w,t.key)])),hist=(w.hist||[]).slice().reverse();
  const wrong=Object.values(w.wrong||{}).filter(x=>!x.fixed).sort((a,b)=>(b.n-a.n)||((b.last||0)-(a.last||0))).slice(0,10);
  const strug=ts.filter(t=>!t.held&&pr[t.key].n>=5&&(pr[t.key].st==='revise'||(pr[t.key].recent??100)<80)).sort((a,b)=>(pr[a.key].recent??0)-(pr[b.key].recent??0)).slice(0,5);
  const c4=s=>ts.filter(t=>pr[t.key].st===s).length,recs=(r.recs||[]).slice().reverse();
  A.d.rec=A.d.rec&&A.d.rec._sid===sid?A.d.rec:{_sid:sid,kind:'mix',key:'',note:''};
  const tsel=[['','All taught topics'],...ts.filter(t=>!t.held).map(t=>[t.key,t.title])];
  const kindN=h=>gameName(h.kind)+(h.key?' · '+titleOf(h.key,p):'');
  return`${r.uid?'':`<div class="card c-sun" style="border:0;margin-bottom:18px"><p style="color:var(--ink)">${esc(first)} hasn’t linked an account yet, so there is no practice history. Everything below shows what they’ll be able to practise.</p></div>`}
  <div class="grid g4" style="margin-bottom:18px"><div class="stat c-blue"><b>${ts.length}</b><span>Topics taught</span></div><div class="stat c-lav"><b>${c4('practised')}</b><span>Practising</span></div><div class="stat c-green"><b>${c4('mastered')}</b><span>Understanding shown</span></div><div class="stat c-coral"><b>${c4('revise')}</b><span>Need revision</span></div></div>
   <div class="card"><div class="hd"><h3>Taught, practised, mastered</h3></div><p class="small muted">Topics come from lessons you’ve completed on their path. ${esc(MASTER_TXT)} Pausing a topic takes it out of their practice and games without locking the lesson.</p>
    ${ts.length?`<div class="scroll" style="margin-top:12px"><table class="stack"><thead><tr><th>Topic</th><th>Status</th><th>Accuracy</th><th>Answers</th><th>Last practised</th><th></th></tr></thead><tbody>${ts.map(t=>{const x=pr[t.key];return`<tr><td><b>${esc(t.title)}</b><div class="small muted">Taught ${t.at?esc(ago(t.at)):''} · ${t.words.length} words${t.grammar.length?' · '+t.grammar.length+' grammar':''}</div></td><td>${t.held?'<span class="pill bad">Paused</span>':stPill(x.st)}</td><td>${x.acc==null?'–':x.acc+'%'}${x.recent!=null&&x.n>=5?`<div class="small muted">recent ${x.recent}%</div>`:''}</td><td>${x.n}</td><td>${x.last?esc(ago(x.last)):'Not yet'}</td><td><button class="sm ghost" data-a="holdTopic" data-v="${esc(t.key)}">${t.held?'Resume':'Pause'}</button></td></tr>`}).join('')}</tbody></table></div>`:`<p class="muted" style="margin-top:10px">Nothing taught yet. Complete a session from their path and its topic appears here.</p>`}</div>
  <div class="grid main2" style="margin-top:18px"><div class="grid" style="align-content:start">
   <div class="card"><h3>Frequently incorrect answers</h3>${wrong.length?`<div class="list">${wrong.map(x=>`<div class="li"><div class="tx"><b>${esc(x.q||'(question)')} → ${esc(x.a)}</b><span>${x.g?`They answered “${esc(x.g)}” · `:''}${x.key?esc(titleOf(x.key,p))+' · ':''}${esc(ago(x.last||0))}</span></div><span class="pill bad">×${x.n}</span></div>`).join('')}</div>`:'<p class="muted small">No open mistakes. Answers drop off this list once they get them right twice.</p>'}</div>
   <div class="card"><h3>Practice completion</h3>${hist.length?`<div class="list">${hist.slice(0,12).map(h=>`<div class="li"><div class="tx"><b>${esc(h.title||kindN(h))}</b><span>${esc(gameName(h.kind))} · ${esc(ago(h.at))}${h.rec?' · recommended by you':''}${h.asg?' · for an assignment':''}</span></div><span class="pill ${pct(h.ok,h.n)>=80?'ok':pct(h.ok,h.n)>=50?'lv':'bad'}">${h.ok}/${h.n}</span></div>`).join('')}</div>`:'<p class="muted small">No practice yet.</p>'}</div>
  </div><div class="grid" style="align-content:start">
   <div class="card"><h3>Recommend for revision</h3><p class="small muted">Shows at the top of ${esc(first)}’s Practice page until they complete it. Only material they’ve been taught is used.</p><div class="fg" style="margin-top:10px">${fld('Activity',sel('rec.kind',recKinds()),'full')}${fld('Topic',sel('rec.key',tsel),'full')}${fld('Note for the student',inp('rec.note',{ph:'e.g. Before Thursday, focus on the numbers'}),'full')}</div><button class="pri" style="margin-top:12px" data-a="recAdd">${ico('plus')} Recommend</button>
    ${recs.length?`<div class="list" style="margin-top:14px">${recs.map(x=>{const d=(w.hist||[]).filter(h=>h.rec===x.id);return`<div class="li"><div class="tx"><b>${esc(gameName(x.kind))}${x.key?' · '+esc(titleOf(x.key,p)):''}</b><span>${d.length?`Done ${esc(ago(d[d.length-1].at))}: ${d[d.length-1].ok}/${d[d.length-1].n}`:'Not done yet'}${x.note?' · '+esc(x.note):''}</span></div>${d.length?'<span class="pill ok">Done</span>':''}<button class="icon sm ghost" data-a="recDel" data-v="${esc(x.id)}" aria-label="Remove">${ico('x')}</button></div>`}).join('')}</div>`:''}
    <button class="sec" style="margin-top:14px" data-a="newAssignment" data-v="${esc(sid)}">${ico('check')} Assign practice as homework</button></div>
   ${strug.length?`<div class="card"><h3>Struggling with</h3><div class="list">${strug.map(t=>`<div class="li"><div class="tx"><b>${esc(t.title)}</b><span>${pr[t.key].recent}% recently · ${pr[t.key].open} open mistakes</span></div><button class="sm" data-a="recQuick" data-v="${esc(t.key)}">Recommend</button></div>`).join('')}</div></div>`:''}
   <div class="card"><h3>Available to ${esc(first)} now</h3><p class="small muted">${m.ws.length} words · ${m.ph.length} sentences · ${m.tenses.length+m.contrasts.length} grammar drills. Each new completed session adds more.</p>
    <h4 style="margin:14px 0 6px">Practice</h4><div class="avl">${CATS.map(c=>`<span class="${c.need(m)?'on':''}">${ico(c.need(m)?'ok':'lock')}${esc(c.n)}</span>`).join('')}</div>
    <h4 style="margin:14px 0 6px">Games</h4><div class="avl">${GAMES.map(g=>`<span class="${g.need(m)?'on':''}" title="${g.need(m)?'':esc(g.lock)}">${ico(g.need(m)?'ok':'lock')}${esc(g.n)}</span>`).join('')}</div></div>
  </div></div>`;
}
ACT.holdTopic=k=>{const r=clone(A.roster[A.sel.sid]);r.hold={...(r.hold||{})};if(r.hold[k])delete r.hold[k];else r.hold[k]=true;saveR(r,r.hold[k]?'Paused in practice: '+titleOf(k):'Back in practice: '+titleOf(k))};
ACT.recAdd=()=>{const sid=A.sel.sid,x=A.d.rec,r=clone(A.roster[sid]);if(x.kind==='lesson'&&!x.key){toast('Choose a topic for a topic workout');return}
  const m=pool(buildPortal(sid),x.key),need=(GAMES.find(g=>g.id===x.kind)||CATS.find(c=>c.id===x.kind))?.need;
  if(need&&!need(m)){toast('Not available for '+r.name.split(' ')[0]+' yet: there isn’t enough taught material for it');return}
  r.recs=[...(r.recs||[]),{id:nid(),kind:x.kind,key:x.key||'',note:(x.note||'').trim(),at:Date.now()}].slice(-20);A.d.rec={_sid:sid,kind:'mix',key:'',note:''};saveR(r,'Recommended to '+r.name.split(' ')[0])};
ACT.recQuick=k=>{A.d.rec={_sid:A.sel.sid,kind:'lesson',key:k,note:'Let’s revise this one'};ACT.recAdd()};
ACT.recDel=id=>{const r=clone(A.roster[A.sel.sid]);r.recs=(r.recs||[]).filter(x=>x.id!==id);saveR(r,'Recommendation removed')};

/* ======================= CLASSES (teacher) =======================
   classes/{id} = {id,name,desc,course,level,sids[],status,created}. Admin-only in the db rules.
   A student can be in any number of classes; the roster record stays the one account. */
TNAV.splice(2,0,['classes','Classes','cls']);
const classLessons=cid=>Object.values(A.lessons).filter(l=>l&&l.cid===cid).sort(byWhen);
const classAsgs=cid=>Object.values(A.assignments).filter(a=>a&&(a.cids||[]).includes(cid)).sort((a,b)=>(b.created||0)-(a.created||0));
function attRate(sid,cid){const ls=Object.values(A.lessons).filter(l=>l&&l.cid&&l.status==='done'&&(!cid||l.cid===cid)&&l.att&&l.att[sid]);const p=ls.filter(l=>PRESENT.includes(l.att[sid])).length;return{p,n:ls.length}}

TV.classes=()=>{
  if(!ready('roster'))return head('Classes')+loading();
  const f=A.sel.cf||'active',list=classList(true).filter(c=>f==='archived'?c.status==='archived':c.status!=='archived');
  return head('Classes','Group students together to schedule group lessons, take attendance and hand out assignments to everyone at once. A student can be in several classes with the same account.',`<button class="pri" data-a="classNew">${ico('plus')} New class</button>`)+
  `<div class="tabs" style="margin-bottom:14px">${[['active','Active'],['archived','Archived']].map(([k,n])=>`<button aria-pressed="${f===k}" data-a="cf" data-v="${k}">${n}</button>`).join('')}</div>`+
  (list.length?`<div class="grid g3">${list.map(c=>{const m=membersOf(c.id),nx=classLessons(c.id).find(l=>l.status==='scheduled'&&l.date>=today());return`<button class="card clc" data-a="go" data-v="class" data-s-cid="${esc(c.id)}"><div class="row sp"><h3>${esc(c.name)}</h3>${c.status==='archived'?'<span class="pill">Archived</span>':''}</div><p class="muted small">${esc(c.desc||'No description')}</p><div class="row" style="margin:10px 0">${c.level?`<span class="pill lv">${esc(lvName(c.level))}</span>`:''}${c.course?`<span class="pill info">${esc(courseById(c.course)?.title||'Course')}</span>`:''}<span class="pill">${m.length} student${m.length===1?'':'s'}</span></div><div class="avrow">${m.slice(0,6).map(s=>avatar(A.roster[s],'sm')).join('')}${m.length>6?`<span class="more">+${m.length-6}</span>`:''}</div><p class="small" style="margin-top:10px">${nx?`Next: ${esc(nx.title)}, ${esc(fmtShort(nx.date))}`:'<span class="muted">No group lesson scheduled</span>'}</p></button>`}).join('')}</div>`
  :`<div class="empty"><h3>${f==='archived'?'No archived classes':'No classes yet'}</h3><p>${f==='archived'?'Archived classes appear here.':'Create a class, add students, then schedule group lessons for everyone.'}</p>${f==='archived'?'':`<button class="pri" data-a="classNew">${ico('plus')} New class</button>`}</div>`);
};
ACT.cf=v=>{A.sel.cf=v;render()};
function classForm(title,isNew){
  modal(`<form id="cls-form"><div class="dh"><h2>${title}</h2><button type="button" class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><div class="fg">${fld('Class name',inp('cls.name',{req:1,id:'cls-name',ph:'e.g. Tuesday evening beginners'}),'full')}${fld('Description',area('cls.desc',{rows:2,ph:'Who it’s for, when it meets'}),'full')}${fld('Course',sel('cls.course',[['','No specific course']].concat(courseList().map(c=>[c.id,c.title]))))}${fld('Level',sel('cls.level',[['','Mixed levels']].concat(CEFR.map(l=>[l,lvName(l)]))))}</div>${isNew?'<p class="muted small">Next you can add students. Being in a class never unlocks content by itself: students only progress from group lessons they attend.</p>':''}</div><div class="df"><button type="button" data-a="close">Cancel</button><button class="pri" type="submit">${isNew?'Create class':'Save changes'}</button></div></form>`);
  $('#cls-form').onsubmit=async e=>{e.preventDefault();const c=clone(A.d.cls);c.name=(c.name||'').trim();if(!c.name){toast('Give the class a name');return}try{await put('classes/'+c.id,c);A.classes[c.id]=c;membersOf(c.id).forEach(queuePortal);closeModal();toast(isNew?'Class created':'Saved');go('class',{cid:c.id})}catch(err){toast('Couldn’t save the class')}};
  setTimeout(()=>$('#cls-name')?.focus(),30);
}
ACT.classNew=()=>{A.d.cls={id:nid(),name:'',desc:'',course:'',level:'',sids:[],status:'active',created:Date.now()};classForm('New class',true)};
ACT.classEdit=cid=>{A.d.cls=clone(A.classes[cid]);classForm('Edit class',false)};
async function saveClass(c,msg,touched){await put('classes/'+c.id,c);A.classes[c.id]=c;(touched||[]).forEach(queuePortal);if(msg)toast(msg);render()}
ACT.classArchive=async cid=>{const c=clone(A.classes[cid]);c.status=c.status==='archived'?'active':'archived';try{await saveClass(c,c.status==='archived'?'Class archived: its history is kept':'Class restored',membersOf(cid))}catch(e){toast('Couldn’t update the class')}};

TV.class=()=>{
  const cid=A.sel.cid,c=A.classes[cid];if(!c)return crumb('classes','Classes')+(ready('classes')?'<div class="empty"><h3>Class not found</h3></div>':loading());
  const m=membersOf(cid),ls=classLessons(cid),t=today(),up=ls.filter(l=>l.status==='scheduled'&&l.date>=t),past=ls.filter(l=>l.status==='done'||l.date<t&&l.status!=='cancelled').reverse(),as=classAsgs(cid);
  const feed=[];m.forEach(s=>{const r=A.roster[s],w=r.uid&&A.work[r.uid];(w?.hist||[]).slice(-5).forEach(x=>feed.push({at:x.at,r,t:`Practised ${x.title||''} · ${x.ok}/${x.n} correct`}));as.forEach(a=>{const cp=copyOf(a,s),la=cp.s?.attempts?.slice(-1)[0];if(la)feed.push({at:la.at,r,t:`Handed in “${a.title}”`})})});feed.sort((a,b)=>b.at-a.at);
  return crumb('classes','Classes')+`<div class="ph"><div><h1>${esc(c.name)}</h1><p>${esc(c.desc||'')}</p><div class="row" style="margin-top:8px">${c.level?`<span class="pill lv">${esc(lvName(c.level))}</span>`:''}${c.course?`<span class="pill info">${esc(courseById(c.course)?.title||'Course')}</span>`:''}<span class="pill">${m.length} student${m.length===1?'':'s'}</span>${c.status==='archived'?'<span class="pill">Archived</span>':''}</div></div><div class="row"><button data-a="classEdit" data-v="${esc(cid)}">${ico('edit')} Edit</button><button data-a="classArchive" data-v="${esc(cid)}">${c.status==='archived'?'Restore':'Archive'}</button><button class="pri" data-a="newLesson" data-v="c:${esc(cid)}">${ico('cal')} Schedule a group lesson</button></div></div>
  <div class="grid main2"><div class="grid" style="align-content:start">
   <div class="card"><div class="hd"><h3>Students</h3><button class="sm pri" data-a="classAdd" data-v="${esc(cid)}">${ico('plus')} Add students</button></div>${m.length?`<div class="list">${m.map(s=>{const r=A.roster[s],ar=attRate(s,cid);return`<div class="li">${avatar(r)}<div class="tx"><b>${esc(dispName(r))}</b><span>${esc(lvName(r.level))}${ar.n?` · attended ${ar.p} of ${ar.n} lessons`:''}${r.uid?'':' · account not linked yet'}</span></div><button class="sm" data-a="go" data-v="student" data-s-sid="${esc(s)}" data-s-tab="profile">Profile</button><button class="sm ghost" data-a="classMove" data-v="${esc(s)}">Move</button><button class="sm ghost icon" aria-label="Remove ${esc(r.name)} from this class" data-a="classRemove" data-v="${esc(s)}">${ico('x')}</button></div>`}).join('')}</div>`:'<p class="muted">No students yet. Add existing students or create new ones.</p>'}</div>
   <div class="card"><div class="hd"><h3>Assignments</h3><button class="sm" data-a="asgNew" data-v="c:${esc(cid)}">${ico('plus')} New for this class</button></div>${as.length?`<div class="list">${as.map(a=>{const cnt={};asgSids(a).filter(s=>m.includes(s)).forEach(s=>{const k=copyOf(a,s).st;cnt[k]=(cnt[k]||0)+1});return`<div class="li"><div class="tx"><b>${esc(a.title)}</b><span>${isDraft(a)?'Draft':a.due?'Due '+esc(fmtShort(a.due)):'No due date'} · ${Object.entries(cnt).map(([k,n])=>n+' '+AST[k][0].toLowerCase()).join(', ')||'no students'}</span></div><button class="sm" data-a="go" data-v="assignment" data-s-aid="${esc(a.id)}">Open</button></div>`}).join('')}</div>`:'<p class="muted">No assignments for this class yet.</p>'}</div>
   <div class="card"><h3>Recent activity</h3>${feed.length?`<div class="list">${feed.slice(0,8).map(x=>`<div class="li">${avatar(x.r,'sm')}<div class="tx"><b>${esc(dispName(x.r))}</b><span>${esc(x.t)} · ${ago(x.at)}</span></div></div>`).join('')}</div>`:'<p class="muted">Nothing yet.</p>'}</div>
  </div><div class="grid" style="align-content:start">
   <div class="card"><h3>Upcoming group lessons</h3>${up.length?`<div class="list">${up.map(l=>`<div class="li"><div class="tx"><b>${esc(l.title)}</b><span>${esc(fmtShort(l.date))}${l.time?' · '+esc(l.time):''}${l.dur?' · '+l.dur+' min':''}</span></div><button class="sm" data-a="openLesson" data-v="${esc(l.id)}">Open</button></div>`).join('')}</div>`:'<p class="muted">None scheduled.</p>'}</div>
   <div class="card"><h3>Previous lessons</h3>${past.length?`<div class="list">${past.map(l=>{const n=Object.values(l.att||{}).filter(v=>PRESENT.includes(v)).length;return`<div class="li"><div class="tx"><b>${esc(l.title)}</b><span>${esc(fmtShort(l.date))} · ${l.status==='done'?`${n} attended`:'Not confirmed yet'}</span></div><button class="sm" data-a="openLesson" data-v="${esc(l.id)}">Open</button></div>`}).join('')}</div>`:'<p class="muted">No lessons yet.</p>'}</div>
  </div></div>`;
};
ACT.classAdd=cid=>{
  const c=A.classes[cid],out=students().filter(r=>!(c.sids||[]).includes(r.id));A.d.cnew={name:'',level:c.level||'A1'};
  modal(`<div class="dh"><h2>Add students to ${esc(c.name)}</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd">${out.length?`<h3>Existing students</h3><div class="ckg" id="cadd">${out.map(r=>`<label class="ck">${avatar(r,'sm')}<input type="checkbox" value="${esc(r.id)}"> ${esc(r.name)}</label>`).join('')}</div><button class="pri" style="margin-top:12px" data-a="classAddGo" data-v="${esc(cid)}">Add selected</button>`:'<p class="muted">Every current student is already in this class.</p>'}
   <h3 style="margin-top:22px">Or create a new student</h3><div class="fg">${fld('Full name',inp('cnew.name',{id:'cnew-name'}))}${fld('Level',sel('cnew.level',CEFR.map(l=>[l,lvName(l)])))}</div><button style="margin-top:12px" data-a="classNewStu" data-v="${esc(cid)}">${ico('plus')} Create and add</button><p class="muted small" style="margin-top:8px">New students start as “Not linked yet”. ${onWeb?'Once they have signed in to this website with their email, link their account from their profile so their portal opens.':'Link their Claude account from their profile so their portal opens.'}</p></div>`);
};
async function addToClass(cid,ids){const c=clone(A.classes[cid]);c.sids=[...new Set([...(c.sids||[]),...ids])];
  for(const s of ids){const r=A.roster[s];if(c.course&&r&&!(r.courses||['core']).includes(c.course)){const x=clone(r);x.courses=[...(x.courses||['core']),c.course];await put('roster/'+s,x);A.roster[s]=x}}
  await saveClass(c,`${ids.length} student${ids.length>1?'s':''} added`,ids)}
ACT.classAddGo=async cid=>{const ids=[...document.querySelectorAll('#cadd input:checked')].map(x=>x.value);if(!ids.length){toast('Tick at least one student');return}try{await addToClass(cid,ids);closeModal()}catch(e){toast('Couldn’t add them')}};
ACT.classNewStu=async cid=>{const n=(A.d.cnew.name||'').trim();if(!n){toast('Add a name');$('#cnew-name')?.focus();return}const s={id:nid(),name:n,age:'',level:A.d.cnew.level||'A1',status:'invited',email:'',phone:'',goals:'',uid:'',courses:['core'],unlocked:{},created:Date.now()};try{await put('roster/'+s.id,s);A.roster[s.id]=s;await addToClass(cid,[s.id]);closeModal()}catch(e){toast('Couldn’t create the student')}};
ACT.classRemove=async sid=>{const cid=A.sel.cid,c=clone(A.classes[cid]),old=clone(c);c.sids=(c.sids||[]).filter(x=>x!==sid);try{await saveClass(c,'',[sid]);toast(`${sName(sid)} removed from the class`,()=>saveClass(old,'Restored',[sid]))}catch(e){toast('Couldn’t remove')}};
ACT.classMove=sid=>{const cid=A.sel.cid,to=classList().filter(c=>c.id!==cid);if(!to.length){toast('Create another class first');return}
  modal(`<div class="dh"><h2>Move ${esc(sName(sid))}</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><p class="muted">They leave ${esc(A.classes[cid].name)} and join the class you pick. Their history and unlocked content stay as they are.</p><div class="list">${to.map(c=>`<div class="li"><div class="tx"><b>${esc(c.name)}</b><span>${membersOf(c.id).length} students</span></div><button class="sm pri" data-a="classMoveGo" data-v="${esc(sid+'|'+c.id)}">Move here</button></div>`).join('')}</div></div>`)};
ACT.classMoveGo=async v=>{const[sid,to]=v.split('|'),from=clone(A.classes[A.sel.cid]);from.sids=(from.sids||[]).filter(x=>x!==sid);try{await put('classes/'+from.id,from);A.classes[from.id]=from;await addToClass(to,[sid]);closeModal();toast(`Moved to ${A.classes[to].name}`)}catch(e){toast('Couldn’t move the student')}};

/* classes on a student's profile */
function stuClassesCard(r){const cs=classesOf(r.id),other=classList().filter(c=>!cs.includes(c)),ar=attRate(r.id);
  return`<div class="card"><h3>Classes</h3>${cs.length?`<div class="list">${cs.map(c=>`<div class="li"><div class="tx"><b>${esc(c.name)}</b><span>${membersOf(c.id).length} students</span></div><button class="sm" data-a="go" data-v="class" data-s-cid="${esc(c.id)}">Open</button></div>`).join('')}</div>`:'<p class="muted">Not in any class.</p>'}${other.length?`<div class="row" style="margin-top:12px"><select id="stu-addcls" style="flex:1;min-width:160px" aria-label="Class to add to"><option value="">Add to a class…</option>${other.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>`:''}${ar.n?`<p class="small" style="margin-top:12px">Group lesson attendance: <b>${ar.p} of ${ar.n}</b></p>`:''}</div>`}
document.addEventListener('change',async e=>{if(e.target.id!=='stu-addcls'||!e.target.value)return;try{await addToClass(e.target.value,[A.sel.sid])}catch(err){toast('Couldn’t add to the class')}});
/* what the student filled in themselves, their tutorial, and their classes: shown under the teacher's profile tab */
function stuExtra(r,w){const p=w?.profile||{},t=w?.tour||{};
  const tour=t.status==='done'?'Completed':t.status==='skipped'?'Skipped':t.status==='later'?`Paused at step ${(t.step||0)+1}`:r.uid?'Not started':'No account linked yet';
  return`<div class="grid g3" style="margin-top:18px">${stuClassesCard(r)}
   <div class="card"><h3>From the student</h3>${r.uid?`<div class="list">${[['Display name',p.display],['Lives in',p.place],['Native language',p.lang],['Their goals',p.goals],['About them',p.intro]].map(([k,v])=>`<div class="li"><div class="tx"><span>${k}</span><b style="white-space:pre-wrap;font-weight:500">${esc(v||'—')}</b></div></div>`).join('')}</div><p class="muted small" style="margin-top:10px">Students edit these on their Profile page. Level, courses and unlocks stay under your control.</p>`:'<p class="muted">Link their account first.</p>'}</div>
   <div class="card"><h3>Getting-started tour</h3><p><b>${tour}</b>${t.at?` <span class="muted small">· ${ago(t.at)}</span>`:''}</p><p class="muted small" style="margin:6px 0 12px">The tour opens automatically the first time they sign in. Reset it to show it again on their next visit.</p>${r.uid?`<button data-a="tourReset" data-v="${esc(r.id)}">${ico('redo')} Reset tour</button>`:''}</div></div>`}
ACT.tourReset=async sid=>{const r=clone(A.roster[sid]);r.tourReset=Date.now();try{await put('roster/'+sid,r);A.roster[sid]=r;queuePortal(sid);toast('The tour will show again on their next visit');render()}catch(e){toast('Couldn’t reset the tour')}};

/* ---------- lesson planner ---------- */
TV.planner=()=>{
  if(!ready('lessons','roster'))return head('Lesson planner')+loading();
  const f=A.sel.pf||'upcoming',st=A.sel.pst||'',t=today();
  let ls=lessonsOf(st||undefined);
  if(f==='upcoming')ls=ls.filter(l=>l.status==='scheduled'&&l.date>=t);else if(f==='past')ls=ls.filter(l=>l.status!=='scheduled'||l.date<t).reverse();
  const tpls=Object.values(A.library).filter(x=>x.kind==='template'),acts=Object.values(A.library).filter(x=>x.kind==='activity');
  return head('Lesson planner','Prepare complete sessions: objectives, vocabulary, grammar and timed activities with instructions, examples, questions and expected answers.',`<button class="pri" data-a="newLesson">${ico('plus')} New lesson</button>`)+
  `<div class="row sp" style="margin-bottom:14px"><div class="tabs">${[['upcoming','Upcoming'],['past','Past'],['all','All']].map(([k,n])=>`<button aria-pressed="${f===k}" data-a="pf" data-v="${k}">${n}</button>`).join('')}</div><select id="pst" style="width:auto;min-width:200px" aria-label="Student"><option value="">All students</option>${students(true).map(r=>`<option value="${esc(r.id)}"${st===r.id?' selected':''}>${esc(r.name)}</option>`).join('')}</select></div>`+
  `<div class="grid main2"><div>${ls.length?`<div class="card" style="padding:8px 12px"><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Lesson</th><th>Student</th><th>Length</th><th>Status</th></tr></thead><tbody>${ls.map(l=>`<tr class="click" data-a="openLesson" data-v="${esc(l.id)}"><td>${esc(fmtShort(l.date))}${l.time?'<br><span class="muted small">'+esc(l.time)+'</span>':''}</td><td><b>${esc(l.title||'Untitled lesson')}</b><br><span class="muted small">${esc(lvName(l.level))}${l.key?' · '+esc(titleOf(l.key)):''}</span></td><td>${esc(whoOf(l))}</td><td>${lmins(l)||l.dur} min</td><td>${lstatus(l)}</td></tr>`).join('')}</tbody></table></div></div>`:`<div class="empty"><h3>${f==='upcoming'?'No upcoming lessons':'No lessons here'}</h3><p>Create a lesson from scratch, from a curriculum lesson, or from one of your templates.</p><button class="pri" data-a="newLesson">${ico('plus')} New lesson</button></div>`}</div>
  <div class="grid" style="align-content:start"><div class="card"><h3>Your templates</h3>${tpls.length?`<div class="list">${tpls.map(x=>`<div class="li"><div class="tx"><b>${esc(x.title)}</b><span>${(x.acts||[]).length} activities · ${sum((x.acts||[]).map(a=>a.m))} min</span></div><button class="sm" data-a="useTpl" data-v="${esc(x.id)}">Use</button><button class="sm ghost icon" aria-label="Delete template" data-a="libDel" data-v="${esc(x.id)}">${ico('trash')}</button></div>`).join('')}</div>`:'<p class="muted small">Open a lesson and press “Save as template” to reuse its structure.</p>'}<h4 style="margin:16px 0 6px">Built-in templates</h4><div class="list">${TPL.map(t=>`<div class="li"><div class="tx"><b>${esc(t.n)}</b></div><button class="sm" data-a="useBuiltinTpl" data-v="${esc(t.id)}">Use</button></div>`).join('')}</div></div>
  <div class="card"><h3>Saved activities</h3>${acts.length?`<div class="list">${acts.map(x=>`<div class="li"><div class="tx"><b>${esc(x.act?.n)}</b><span>${x.act?.m||0} min</span></div><button class="sm ghost icon" aria-label="Delete activity" data-a="libDel" data-v="${esc(x.id)}">${ico('trash')}</button></div>`).join('')}</div>`:'<p class="muted small">In a lesson, use “Save for reuse” on any activity. Then insert it into other lessons.</p>'}</div></div></div>`;
};
const lstatus=l=>l.status==='done'?'<span class="pill ok">Completed</span>':l.status==='cancelled'?'<span class="pill bad">Cancelled</span>':l.date<today()?'<span class="pill due">Needs review</span>':'<span class="pill info">Scheduled</span>';
ACT.pf=v=>{A.sel.pf=v;render()};
document.addEventListener('change',e=>{if(e.target.id==='pst'){A.sel.pst=e.target.value;render()}});
ACT.libDel=async id=>{const x=A.library[id];try{await del('library/'+id);toast('Deleted',()=>put('library/'+id,x))}catch(e){toast('Couldn’t delete')}};

/* open / create */
ACT.newLesson=sid=>{const r=A.roster[sid],c=String(sid||'').startsWith('c:')&&A.classes[sid.slice(2)];A.d.les=newLesson({sid:sid||'',level:r?.level||c?.level||'A1'});A.d.lesNew=true;go('lesson',{lid:A.d.les.id})};
ACT.schedule=()=>{ACT.newLesson()};
ACT.openLesson=id=>{const l=A.lessons[id];if(!l)return;A.d.les=lesDraft(l);A.d.lesNew=false;go('lesson',{lid:id})};
ACT.useTpl=id=>{const x=A.library[id];A.d.les=newLesson({title:x.title,acts:clone(x.acts||[]).map(a=>({...a,id:nid()})),objectives:x.objectives||''});A.d.lesNew=true;go('lesson',{lid:A.d.les.id})};
ACT.useBuiltinTpl=id=>{const t=TPL.find(x=>x.id===id);A.d.les=newLesson({title:t.n.replace(/ \(.*/,''),acts:t.st.map(([n,m,a])=>ACT0(n,m,a))});A.d.lesNew=true;go('lesson',{lid:A.d.les.id})};
function itemOptions(){return[['','None']].concat(courseList().flatMap(c=>itemsOf(c).map(i=>[i.key,(c.builtin?'':c.title+' · ')+titleOf(i.key)])))}

TV.lesson=()=>{
  let l=A.d.les;
  if(!l||l.id!==A.sel.lid){const s=A.lessons[A.sel.lid];if(!s)return crumb('planner','Lesson planner')+(ready('lessons')?'<div class="empty"><h3>Lesson not found</h3></div>':loading());A.d.les=l=lesDraft(s);A.d.lesNew=false}
  const tot=lmins(l),u=unitOf(l.key),lcid=lesCid(l),stOpts=[['','Choose a student or class']].concat(classList().map(c=>['c:'+c.id,'Class: '+c.name+' ('+membersOf(c.id).length+')']),students(true).map(r=>[r.id,r.name]));
  return crumb('planner','Lesson planner',`<span>${A.d.lesNew?'New lesson':'Edit lesson'}</span>`)+
  `<div class="ph"><div><h1>${esc(l.title||'Untitled lesson')}</h1><p>${esc(whoOf(l))} · ${esc(fmtLong(l.date))}${l.time?' at '+esc(l.time):''} · ${tot} of ${l.dur||0} min planned ${lstatus(l)}</p></div><div class="row"><button data-a="runLesson" data-v="">${ico('play')} Run session</button>${l.status!=='done'?`<button class="sec" data-a="completeLesson">${ico('ok')} Mark completed</button>`:`<button class="sec" data-a="completeLesson">Edit review</button>`}<button class="pri" data-a="saveLesson">Save lesson</button></div></div>
  <div class="grid main2"><div class="grid" style="align-content:start">
   <div class="card"><h3>Lesson details</h3><div class="fg">${fld('Lesson title',inp('les.title',{ph:'e.g. Ordering at a café'}),'full')}${fld('Student or class',sel('les.sid',stOpts,{live:1}))}${fld('Level',sel('les.level',CEFR.map(x=>[x,lvName(x)])))}${fld('Date',inp('les.date',{type:'date'}))}${fld('Time',inp('les.time',{type:'time'}))}${fld('Duration (minutes)',inp('les.dur',{type:'number',min:5}))}${fld('Curriculum lesson',sel('les.key',itemOptions(),{live:1}),'full')}</div>${l.key?`<div class="row" style="margin-top:12px"><button class="sm sec" data-a="fillFromItem">${ico('bulb')} Fill in from “${esc(titleOf(l.key))}”</button><span class="muted small">Replaces objectives, vocabulary, grammar and activities with the curriculum’s ready-made session.</span></div>`:''}</div>
   <div class="card"><h3>Content</h3><div class="fg">${fld('Learning objectives',area('les.objectives',{rows:2,ph:'By the end, the student can…'}),'full')}${fld('Topics covered',area('les.topics',{rows:2}),'full')}${fld('Vocabulary <small>one per line: Spanish | English | example sentence</small>',area('les.vocab',{rows:5,ph:'la cuenta | the bill | La cuenta, por favor.'}),'full')}${fld('Grammar',area('les.grammar',{rows:3}),'full')}${fld('Exercises',area('les.exercises',{rows:3,ph:'Exercises to do in class or after'}),'full')}${fld('Teaching materials',area('les.materials',{rows:2}),'full')}${fld('Homework',area('les.hw',{rows:2}),'full')}</div></div>
   <div class="card"><div class="hd"><h3>Timed activities</h3><span class="muted">${tot} / ${l.dur||0} min</span></div><div class="tbar" style="margin-bottom:12px">${(l.acts||[]).map(a=>`<span style="flex:${+a.m||1}" title="${esc(a.n)}"></span>`).join('')}</div>
    <div class="acts">${(l.acts||[]).map((a,i)=>actRow(a,i,(l.acts||[]).length)).join('')||'<p class="muted">No activities yet. Fill in from a curriculum lesson, add one, or insert a saved activity.</p>'}</div>
    <div class="row" style="margin-top:12px"><button data-a="addAct">${ico('plus')} Add activity</button>${Object.values(A.library).some(x=>x.kind==='activity')?`<select id="ins-act" style="width:auto"><option value="">Insert a saved activity…</option>${Object.values(A.library).filter(x=>x.kind==='activity').map(x=>`<option value="${esc(x.id)}">${esc(x.act?.n)} (${x.act?.m} min)</option>`).join('')}</select>`:''}</div></div>
  </div><div class="grid" style="align-content:start">
   ${lcid?`<div class="card"><div class="hd"><h3>Attendance</h3><button class="sm" data-a="attAll">Mark everyone present</button></div><p class="muted small">${l.status==='done'?'Change attendance here, then use “Edit review” to apply it to unlocks.':'Mark who came. Nothing unlocks until you confirm the lesson with “Mark completed”.'}</p>${membersOf(lcid).length?`<div class="attl">${attRows(l,membersOf(lcid),'att-e')}</div>`:'<p class="muted">This class has no students yet.</p>'}</div>`:''}<div class="card"><h3>Files for this lesson</h3><p class="muted small">Students see these after the lesson is completed${''}, or now if you tick “Share before the lesson”.</p>${filesList(l.files||[],'lesFile')}${upBtn('les-up')}<label class="ck"><input type="checkbox" data-b="les.share"${l.share?' checked':''}> Share before the lesson</label></div>
   ${l.status==='done'?`<div class="card"><h3>Post-session review</h3>${[['What was taught',l.review?.taught],['Needs improvement',l.review?.improve],['Summary for the student',l.review?.summary]].map(([k,v])=>`<p class="small muted" style="margin-top:8px">${k}</p><p style="white-space:pre-wrap">${esc(v||'—')}</p>`).join('')}${l.review?.priv?`<p class="note priv small" style="margin-top:10px">${esc(l.review.priv)}</p>`:''}</div>`:''}
   ${u?`<div class="card"><h3>Teacher briefing</h3><div class="prose small">${briefHTML(u)}</div></div>`:''}
   <div class="card"><h3>More</h3><div class="grid" style="gap:8px"><button data-a="lesTpl">${ico('copy')} Save as template</button><button data-a="lesDup">${ico('copy')} Duplicate for next week</button><button data-a="lesCopy">${ico('copy')} Copy as text</button>${l.status!=='cancelled'?`<button data-a="lesCancel">Cancel this lesson</button>`:`<button data-a="lesReopen">Reschedule</button>`}${A.d.lesNew?'':`<button class="danger" data-a="lesDel">${ico('trash')} Delete lesson</button>`}</div></div>
  </div></div>`;
};
function actRow(a,i,n){const p='les.acts.'+i;return`<div class="act"><div class="ah"><b>${i+1}</b><input id="a${i}-n" data-b="${p}.n" value="${esc(a.n)}" aria-label="Activity name" placeholder="Activity"><input id="a${i}-m" type="number" min="0" data-b="${p}.m" data-live value="${+a.m||0}" aria-label="Minutes"><div class="row" style="flex-wrap:nowrap;gap:2px"><button class="sm icon ghost" data-a="actMove" data-v="${i}|-1" aria-label="Move up"${i?'':' disabled'}>${ico('au')}</button><button class="sm icon ghost" data-a="actMove" data-v="${i}|1" aria-label="Move down"${i<n-1?'':' disabled'}>${ico('ad')}</button><button class="sm icon ghost" data-a="actDel" data-v="${i}" aria-label="Remove activity">${ico('trash')}</button></div></div>
  <details${a._open?' open':''} data-i="${i}"><summary>Instructions, examples, questions and answers</summary><div class="ab">${fld('Teaching instructions',`<textarea id="a${i}-in" data-b="${p}.instr" rows="3">${esc(a.instr||'')}</textarea>`)}${fld('Examples <small>(one per line; Spanish lines get a Listen button in Run mode)</small>',`<textarea id="a${i}-ex" data-b="${p}.ex" rows="3">${esc(a.ex||'')}</textarea>`)}<div class="fg">${fld('Questions to ask',`<textarea id="a${i}-q" data-b="${p}.qs" rows="3">${esc(a.qs||'')}</textarea>`)}${fld('Expected answers',`<textarea id="a${i}-an" data-b="${p}.ans" rows="3">${esc(a.ans||'')}</textarea>`)}</div>${fld('If the student gets stuck',`<input id="a${i}-tip" data-b="${p}.tip" value="${esc(a.tip||'')}">`)}<div class="row end"><button class="sm" data-a="actSave" data-v="${i}">Save for reuse</button></div></div></details></div>`}
document.addEventListener('toggle',e=>{const d=e.target;if(d.tagName==='DETAILS'&&d.dataset.i!=null&&A.d.les?.acts?.[+d.dataset.i])A.d.les.acts[+d.dataset.i]._open=d.open},true);
ACT.addAct=()=>{A.d.les.acts=[...(A.d.les.acts||[]),{...ACT0('',10),_open:true}];render();afterRender.push(()=>$('#a'+(A.d.les.acts.length-1)+'-n')?.focus())};
ACT.actDel=i=>{const a=A.d.les.acts.splice(+i,1)[0];render();toast('Activity removed',()=>{A.d.les.acts.splice(+i,0,a);render()})};
ACT.actMove=v=>{const[i,d]=v.split('|').map(Number),a=A.d.les.acts,j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];render()};
ACT.actSave=async i=>{const a=clone(A.d.les.acts[+i]);delete a._open;if(!a.n){toast('Name the activity first');return}const id=nid();await saved(put('library/'+id,{id,kind:'activity',act:a,created:Date.now()}),'Saved: insert it into any lesson')};
document.addEventListener('change',e=>{if(e.target.id==='ins-act'&&e.target.value){const x=A.library[e.target.value];A.d.les.acts=[...(A.d.les.acts||[]),{...clone(x.act),id:nid()}];render();toast('Activity inserted')}});
ACT.fillFromItem=()=>{const l=A.d.les,old=clone(l),f=lessonFromItem(l.key,{dur:+l.dur||60});Object.assign(l,{title:l.title||f.title,level:f.level,objectives:f.objectives,topics:f.topics,vocab:f.vocab,grammar:f.grammar,materials:f.materials||l.materials,hw:f.hw||l.hw,acts:f.acts});render();toast('Filled in from the curriculum',()=>{A.d.les=old;render()})};
function lesValid(l){if(!l.title)l.title=l.key?titleOf(l.key):'';if(!l.title){toast('Give the lesson a title');return false}if(!l.date){toast('Pick a date');return false}return true}
async function storeLesson(l,msg){const c=clone(l),cid=lesCid(c);if(cid){c.cid=cid;c.sid=''}else c.cid='';lesSids(c).forEach(queuePortal);(c.acts||[]).forEach(a=>delete a._open);c.updated=Date.now();await put('lessons/'+c.id,c);A.lessons[c.id]=c;A.d.lesNew=false;if(c.sid)queuePortal(c.sid);if(A.d.lesOldSid&&A.d.lesOldSid!==c.sid)queuePortal(A.d.lesOldSid);msg&&toast(msg)}
ACT.saveLesson=async()=>{const l=A.d.les;if(!lesValid(l))return;try{await storeLesson(l,'Lesson saved');render()}catch(e){toast('Couldn’t save the lesson')}};
ACT.lesDel=async()=>{const l=A.lessons[A.d.les.id];if(!l)return;try{await del('lessons/'+l.id);delete A.lessons[l.id];lesSids(l).forEach(queuePortal);go('planner');toast('Lesson deleted',async()=>{await put('lessons/'+l.id,l);A.lessons[l.id]=l;if(l.sid)queuePortal(l.sid);render()})}catch(e){toast('Couldn’t delete')}};
ACT.lesCancel=async()=>{const l=A.d.les;if(!lesValid(l))return;l.status='cancelled';try{await storeLesson(l,'Lesson cancelled');render()}catch(e){}};
ACT.lesReopen=async()=>{const l=A.d.les;l.status='scheduled';try{await storeLesson(l,'Lesson back on the schedule');render()}catch(e){}};
ACT.lesDup=()=>{const l=clone(A.d.les);A.d.les={...l,id:nid(),date:addDays(l.date||today(),7),status:'scheduled',review:{taught:'',improve:'',summary:'',priv:''},doneAt:0,created:Date.now(),acts:(l.acts||[]).map(a=>({...a,id:nid()}))};A.d.lesNew=true;go('lesson',{lid:A.d.les.id});toast('Copy for the same day next week: adjust it and save')};
ACT.lesTpl=async()=>{const l=A.d.les,id=nid();await saved(put('library/'+id,{id,kind:'template',title:l.title||'Lesson template',objectives:l.objectives||'',acts:clone(l.acts||[]).map(a=>{delete a._open;return a}),created:Date.now()}),'Saved as a template')};
ACT.lesCopy=()=>{const l=A.d.les,t=[`${l.title} — ${fmtLong(l.date)} ${l.time||''}`,`${whoOf(l)} · ${lvName(l.level)} · ${lmins(l)} min`,l.objectives&&'Objectives: '+l.objectives,l.topics&&'Topics: '+l.topics,l.vocab&&'Vocabulary:\n'+l.vocab,l.grammar&&'Grammar: '+l.grammar,'',...(l.acts||[]).map((a,i)=>[`${i+1}. ${a.n} (${a.m} min): ${a.instr||''}`,a.ex&&'   Examples: '+lines(a.ex).join(' / '),a.qs&&'   Questions: '+lines(a.qs).join(' / '),a.ans&&'   Answers: '+lines(a.ans).join(' / ')].filter(Boolean).join('\n')),'',l.materials&&'Materials: '+l.materials,l.hw&&'Homework: '+l.hw].filter(x=>x!=null&&x!==false).join('\n');copyText(t)};
function copyText(t){navigator.clipboard?.writeText(t).then(()=>toast('Copied')).catch(()=>{modal(`<div class="dh"><h2>Copy this text</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><textarea id="cp-box" rows="14" readonly>${esc(t)}</textarea></div>`);$('#cp-box').select()})}

/* files (lesson attachments, unit materials, assignment resources) */
const filesList=(fs,act)=>fs.length?`<div class="files" style="margin:8px 0">${fs.map((f,i)=>`<div class="fr"><span><b>${esc(f.name)}</b><small>${/pdf/i.test(f.type||'')?'PDF':esc(f.type||'File')}${f.size?' · '+Math.max(1,Math.round(f.size/1024))+' KB':''}</small></span><span class="row"><a class="btn sm" href="${blob(f.id)}" target="_blank" rel="noopener">Open</a>${act?`<button class="sm ghost" data-a="${act}" data-v="${i}">Remove</button>`:''}</span></div>`).join('')}</div>`:'';
const upBtn=id=>A.assets?`<div class="row" style="margin:8px 0"><label class="btn">${ico('up')} Upload PDF or image<input type="file" class="sr" id="${id}" accept="application/pdf,image/*" multiple></label><span class="muted small" id="${id}-msg"></span></div>`:'<p class="muted small">Only the owner or an editor of this page can upload files.</p>';
async function uploadAll(list,msgId){const out=[];for(const f of list){const m=$('#'+msgId);if(m)m.textContent='Uploading '+f.name+'…';try{const r=await A.assets.upload(f);out.push({id:r.id,name:f.name,size:r.sizeBytes||f.size,type:r.contentType||f.type})}catch(e){toast(e?.message||'Couldn’t upload '+f.name)}}return out}
document.addEventListener('change',async e=>{
  const id=e.target.id,fs=[...(e.target.files||[])];if(!fs.length)return;
  if(id==='les-up'){const add=await uploadAll(fs,'les-up-msg');if(add.length){A.d.les.files=[...(A.d.les.files||[]),...add];toast('Attached. Save the lesson to keep it');render()}}
  else if(id==='asg-up'){const add=await uploadAll(fs,'asg-up-msg');if(add.length){A.d.asg.files=[...(A.d.asg.files||[]),...add];toast('Attached. Save the assignment to keep it');render()}}
  else if(id==='item-up'){const add=await uploadAll(fs,'item-up-msg');if(add.length){const k=A.sel.item,u=unitOf(k);if(u){const items=[...(A.files[u.id]?.items||[]),...add];await saved(put('files/'+u.id,{items}),'Added to the lesson materials')}else{A.d.item.files=[...(A.d.item.files||[]),...add];render()}}}
});
ACT.lesFile=i=>{A.d.les.files.splice(+i,1);render()};

/* ---------- complete a lesson: post-session review, unlocks content ---------- */
ACT.completeLesson=()=>{
  const l=A.d.les;if(!lesValid(l))return;const cid=lesCid(l);if(!l.sid&&!cid){toast('Choose the student or class first');return}
  const mem=cid?membersOf(cid):[l.sid];if(cid&&!mem.length){toast('This class has no students yet');return}
  l.att=l.att||{};
  l.review={taught:'',improve:'',summary:'',priv:'',...(l.review||{})};if(l.status!=='done'&&!l.review.taught)l.review.taught=[l.objectives,l.topics].filter(Boolean).join('\n');
  const first=mem.find(s=>A.roster[s]?.unlocked?.[l.key]?.lid===l.id)||mem[0];
  A.d.unlock=l.status==='done'?mem.some(s=>A.roster[s]?.unlocked?.[l.key]):true;
  const who=cid?whoOf(l).replace(' · class',''):sName(l.sid);
  const cf=l.key&&info(l.key),om=A.roster[first]?.unlocked?.[l.key]?.omit||{},cg=cf?grammarOf(l.key,cf):[],cw=[],cs=new Set();[...(cf?.vocab||[]),...parseVocab(l.vocab||'')].forEach(w=>{const k=strip(w.es||'');if(k&&!cs.has(k)){cs.add(k);cw.push({es:w.es,k})}});
  const cov=cf&&(cg.length||cw.length)?`<div class="cov" id="cov"${A.d.unlock?'':' hidden'}><h3>Confirm what you covered</h3><p class="muted small">Only ticked items go into ${cid?'the present students’':esc(who)+'’s'} practice and games. Untick anything you didn’t get to: it stays out until you tick it here again.</p>${cg.length?`<h4>Grammar</h4><div class="ckg">${cg.map(g=>`<label class="ck"><input type="checkbox" data-cov="g" value="${esc(g.id)}"${(om.g||[]).includes(g.id)?'':' checked'}> ${esc(g.n)}</label>`).join('')}</div>`:''}${cw.length?`<h4>Vocabulary <small class="muted">${cw.length} words</small></h4><div class="ckg">${cw.map(w=>`<label class="ck"><input type="checkbox" data-cov="w" value="${esc(w.k)}"${(om.w||[]).includes(w.k)?'':' checked'}> ${esc(w.es)}</label>`).join('')}</div>`:''}</div>`:'';
  const att=cid?`<div class="cov"><div class="row sp"><h3>Attendance</h3><button type="button" class="sm" data-a="attAll">Mark everyone present</button></div><p class="muted small">Only students marked present or late get this lesson in their history${l.key?' and its content unlocked':''}. Absent or unmarked students get nothing from it.</p><div class="attl">${attRows(l,mem,'att-m')}</div></div>`:'';
  modal(`<form id="rev-form"><div class="dh"><h2>Post-session review</h2><button type="button" class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><p class="muted">${esc(l.title)} · ${esc(who)} · ${esc(fmtLong(l.date))}</p>${att}${fld('What was taught',area('les.review.taught',{rows:3}))}${fld('What needs improvement',area('les.review.improve',{rows:3}))}${fld('Summary for the student'+(cid?'s':'')+' <small>(shown in their lesson history)</small>',area('les.review.summary',{rows:3,ph:'What we covered, what went well, what to practise'}))}${fld('Private notes <small>(never shown to students)</small>',area('les.review.priv',{rows:2}))}${l.key?`<label class="ck"><input type="checkbox" data-b="unlock"${A.d.unlock?' checked':''}> Unlock “${esc(titleOf(l.key))}” for ${cid?'students who attended':esc(who)}: its content, practice and vocabulary</label>`+cov:'<p class="muted small">This lesson isn’t linked to a curriculum lesson, so nothing new unlocks. Its vocabulary list still goes to the vocabulary of '+(cid?'students who attended':'the student')+'.</p>'}</div><div class="df"><button type="button" data-a="close">Cancel</button><button class="pri" type="submit">${l.status==='done'?'Save review':'Confirm and complete'}</button></div></form>`,'wide');
  $('#rev-form').onsubmit=async e=>{e.preventDefault();
    if(cid){const un=mem.filter(s=>!l.att[s]);if(un.length&&!confirm(`${un.length} student${un.length>1?'s are':' is'} not marked. They will count as absent. Continue?`))return;mem.forEach(s=>{if(!l.att[s])l.att[s]='absent'})}
    const was=l.status;l.status='done';l.doneAt=l.doneAt||Date.now();
    const un=t=>[...document.querySelectorAll(`[data-cov="${t}"]`)].filter(x=>!x.checked).map(x=>x.value),omit={w:un('w'),g:un('g')};
    try{await storeLesson(l);let n=0;
      for(const s of mem){const r=clone(A.roster[s]);if(!r||!l.key)continue;const here=!cid||PRESENT.includes(l.att[s]);r.unlocked={...(r.unlocked||{})};const had=r.unlocked[l.key];
        if(A.d.unlock&&here){r.unlocked[l.key]={at:had?.at||Date.now(),lid:l.id,omit,by:'lesson'};n++}
        else if(had&&(!cid||had.lid===l.id||!A.d.unlock))delete r.unlocked[l.key];
        else continue;
        if(r.current===l.key)r.current='';await put('roster/'+r.id,r);A.roster[r.id]=r}
      mem.forEach(queuePortal);closeModal();
      toast(was==='done'?'Review saved':`Lesson completed${l.key&&A.d.unlock?`: content unlocked for ${cid?n+' student'+(n===1?'':'s'):who}`:''}`);render()}catch(err){console.error(err);toast('Couldn’t save the review')}};
};
const lesCid=l=>l?.cid||(String(l?.sid||'').startsWith('c:')?l.sid.slice(2):'');
const ATT=[['','Not marked'],['present','Present'],['late','Late'],['absent','Absent']];
function attRows(l,mem,id){return mem.map(s=>{const r=A.roster[s];return`<div class="li">${avatar(r)}<div class="tx"><b>${esc(dispName(r))}</b>${(r.unlocked?.[l.key]&&r.unlocked[l.key].lid!==l.id)?'<span>Already has this lesson unlocked</span>':''}</div><div class="seg" role="radiogroup" aria-label="Attendance for ${esc(r.name)}">${ATT.slice(1).map(([v,n])=>`<label class="${(l.att||{})[s]===v?'on':''}"><input type="radio" class="sr" name="${id}-${esc(s)}" data-b="les.att.${esc(s)}" value="${v}"${(l.att||{})[s]===v?' checked':''}>${n}</label>`).join('')}</div></div>`}).join('')}
ACT.attAll=()=>{const l=A.d.les,cid=lesCid(l);l.att=l.att||{};membersOf(cid).forEach(s=>l.att[s]='present');document.querySelectorAll('.attl input[value="present"]').forEach(x=>{x.checked=true});document.querySelectorAll('.attl .seg label').forEach(x=>x.classList.toggle('on',!!x.querySelector('input:checked')));if(!$('#dlg'))render()};
document.addEventListener('change',e=>{const t=e.target;if(t.type==='radio'&&t.closest('.seg'))t.closest('.seg').querySelectorAll('label').forEach(x=>x.classList.toggle('on',x.contains(t)&&t.checked))});

/* ---------- run mode ---------- */
let R=null,RT=null;
const mmss=s=>{const a=Math.abs(s);return`${s<0?'+':''}${Math.floor(a/60)}:${pad(a%60)}`};
ACT.runLesson=id=>{const l=id?A.lessons[id]:A.d.les;if(!l)return;if(!(l.acts||[]).length){toast('Add activities first');if(id)ACT.openLesson(id);return}R={l:clone(l),i:-1,left:0,el:0,on:false};modal(`<div class="dh"><div><div class="muted small" id="run-sub"></div><h2 id="run-h"></h2></div><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="rprog" id="run-prog"></div><div class="dbd" id="run-body"></div><div class="df" style="justify-content:space-between"><button id="run-prev" data-a="runGo" data-v="-1">${ico('back')} Back</button><span class="muted" id="run-clock" style="align-self:center"></span><button class="pri" id="run-next" data-a="runGo" data-v="1">Start</button></div>`,'run');A.onClose=()=>{clearInterval(RT);R=null};drawRun();clearInterval(RT);RT=setInterval(()=>{if(R&&R.on){R.left--;R.el++;tickRun()}},1000)};
ACT.runGo=d=>{const n=R.l.acts.length,i=R.i+(+d);if(i>n){const id=R.l.id;closeModal();if(A.lessons[id]&&A.d.les?.id!==id)ACT.openLesson(id);if(A.d.les?.id===id)setTimeout(ACT.completeLesson,50);return}R.i=Math.max(-1,i);const a=R.l.acts[R.i];R.left=a?(+a.m||0)*60:0;R.on=!!a;drawRun();$('#dlg').scrollTop=0};
ACT.runPause=()=>{R.on=!R.on;tickRun()};ACT.runAdd=()=>{R.left+=60;tickRun()};
function drawRun(){
  const l=R.l,st=l.acts,n=st.length,i=R.i;$('#run-sub').textContent=[whoOf(l),fmtLong(l.date),lmins(l)+' min'].join(' · ');$('#run-h').textContent=l.title;
  $('#run-prog').innerHTML=st.map((s,k)=>`<span class="${k<i?'past':k===i?'on':''}" style="flex:${+s.m||1}"></span>`).join('');
  const prev=lessonsOf(l.sid).filter(x=>x.id!==l.id&&x.status==='done'&&x.date<=l.date).pop(),notes=A.notes[l.sid];let h;
  if(i<0)h=`<div class="grid main2"><div class="grid" style="gap:14px;align-content:start"><div><p class="muted small">Objective</p><h2>${esc(l.objectives||l.title)}</h2></div>${prev?.review?.improve?`<p class="note"><b>From last session (${esc(fmtShort(prev.date))}):</b> ${esc(prev.review.improve)}</p>`:''}${notes?.mistakes?`<p class="note priv"><b>Recurring mistakes:</b> ${esc(notes.mistakes)}</p>`:''}${l.materials?`<p><b>You’ll need:</b> ${esc(l.materials)}</p>`:''}<ol class="steps">${st.map(a=>`<li><em>${+a.m||0} min</em><div><b>${esc(a.n)}</b>${esc(a.instr||'')}</div></li>`).join('')}</ol></div><div class="card c-lav" style="border:0;align-self:start"><h3>How Run mode works</h3><ul class="small" style="padding-left:18px;margin:10px 0 0"><li>One activity at a time with a countdown. It keeps counting past zero so you can see an overrun.</li><li>Model the examples first; the student repeats, then uses them alone.</li><li>Check the expected answers before moving on.</li><li>Running late? Shorten the guided exercises, never the recap.</li></ul></div></div>`;
  else if(i<n){const a=st[i],ex=lines(a.ex),qs=lines(a.qs),an=lines(a.ans),tech=techFor({n:a.n,a:a.instr});h=`<div class="grid main2"><div class="grid" style="gap:14px;align-content:start"><div><p class="muted small">Activity ${i+1} of ${n} · ${+a.m||0} min</p><h2>${esc(a.n)}</h2></div><p style="font-size:18px;white-space:pre-wrap">${esc(a.instr||'')}</p>${ex.length?`<div><p class="muted small" style="margin-bottom:6px">Examples to model</p><ul class="lines">${ex.map(x=>`<li><span>${esc(x)}</span>${A.tts?`<button class="sm" data-a="say" data-v="${esc(x)}">${ico('vol')} Listen</button>`:''}</li>`).join('')}</ul></div>`:''}${qs.length?`<div class="card" style="box-shadow:none"><h3>Questions and expected answers</h3><div class="list">${qs.map((q,k)=>`<div class="li"><div class="tx"><b>${esc(q)}</b>${an[k]?`<span>${esc(an[k])}</span>`:''}</div></div>`).join('')}${an.slice(qs.length).map(x=>`<div class="li"><div class="tx"><span>${esc(x)}</span></div></div>`).join('')}</div></div>`:''}</div><div class="grid" style="gap:14px;align-content:start"><div class="card" style="box-shadow:none"><div class="timer" id="run-t"></div><div class="muted" id="run-tl"></div><div class="row" style="margin-top:10px"><button id="run-pause" data-a="runPause">Pause</button><button data-a="runAdd">+1 min</button></div></div>${a.tip?`<p class="note"><b>If they get stuck:</b> ${esc(a.tip)}</p>`:''}${tech.map(techHTML).join('')}</div></div>`}
  else h=`<div class="grid" style="gap:14px;max-width:680px"><p class="muted">Session finished · ${mmss(R.el)} taught against ${lmins(l)} min planned</p><h2>Well done. Now record how it went.</h2><p>Next: the post-session review. Note what was taught and what needs improvement, write a summary for the student, and unlock the lesson’s content for them.</p></div>`;
  $('#run-body').innerHTML=h;$('#run-prev').hidden=i<0;$('#run-next').innerHTML=i<0?'Start activity 1':i<n-1?'Next: '+esc(st[i+1].n):i===n-1?'Finish session':'Write the review';tickRun();
}
function tickRun(){if(!R)return;const a=R.l.acts[R.i],t=$('#run-t');if(t&&a){t.textContent=mmss(R.left);t.classList.toggle('over',R.left<0);$('#run-tl').textContent=R.left<0?'Over time: move on once the answers are right':`left of ${+a.m||0} min`;$('#run-pause').textContent=R.on?'Pause':'Resume'}const c=$('#run-clock');if(c)c.textContent=R.i>=0?`${mmss(R.el)} elapsed`:''}
const techHTML=t=>`<details class="tech"><summary>How to: ${esc(t.n)}</summary><p style="margin:0 0 6px">${t.what}</p><ol style="padding-left:20px;margin:4px 0">${t.how.map(x=>`<li>${x}</li>`).join('')}</ol>${t.tip?`<p class="muted small">${t.tip}</p>`:''}</details>`;
function briefHTML(u){
  const b=u.brief;
  if(b)return`<p><b>What this lesson is really about.</b> ${b.why}</p><p style="margin-top:8px"><b>Make sure they get these right:</b></p><ul>${b.focus.map(x=>`<li>${x}</li>`).join('')}</ul><div class="pit"><b>Don’t teach yet:</b> ${b.skip}</div><p style="margin-top:8px"><b>Questions students often ask</b></p>${b.qs.map(([q,a])=>`<p style="margin-top:6px"><b>${q}</b><br>${a}</p>`).join('')}`;
  return`<p><b>Goal.</b> ${esc(u.can)}</p><p style="margin-top:8px"><b>Explain, in this order:</b></p><ol>${u.notes.map(n=>`<li>${n}</li>`).join('')}</ol><p><b>Listen for:</b></p><ul>${u.pit.map(p=>`<li>${p}</li>`).join('')}</ul>`;
}
document.addEventListener('change',e=>{if(e.target.dataset?.b==='unlock'){const c=$('#cov');if(c)c.hidden=!e.target.checked}});

/* ---------- courses & curriculum ---------- */
TV.curriculum=()=>{
  const cs=courseList();
  return head('Courses & curriculum','Build courses from modules and lessons, from A0 to C2. Students only move forward when you complete a lesson with them or unlock it yourself.',`<button class="pri" data-a="newCourse">${ico('plus')} New course</button>`)+
  `<div class="grid g3">${cs.map((c,i)=>{const its=itemsOf(c),who=students().filter(r=>(r.courses||['core']).includes(c.id));return`<div class="card" style="display:grid;gap:10px;align-content:start"><div class="row sp"><span class="pill ${['lv','info','ok','due'][i%4]}">${esc(c.level||'')}</span>${c.builtin?'<span class="pill">Built in</span>':c.forSid?`<span class="pill">For ${esc(sName(c.forSid))}</span>`:''}</div><h2>${esc(c.title)}</h2><p class="muted small">${esc(c.desc||'')}</p><p class="small"><b>${(c.modules||[]).length}</b> modules · <b>${its.length}</b> lessons · <b>${who.length}</b> student${who.length===1?'':'s'}</p><div class="row"><button class="sec" data-a="go" data-v="course" data-s-cid="${esc(c.id)}">Open</button></div></div>`}).join('')}</div>`;
};
ACT.newCourse=(forSid)=>{const id=nid();A.d.course={id,title:'',level:'A1',desc:'',objectives:[],modules:[{id:nid(),title:'Module 1',items:[]}],created:Date.now(),forSid:forSid||''};A.sel.cid=id;A.sel.cedit=true;go('course',{cid:id})};
ACT.customCourse=sid=>{
  modal(`<div class="dh"><h2>Personal copy for ${esc(sName(sid))}</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><p>Copy a course, then add, remove or reorder lessons just for this student. The copy replaces the original in their assigned courses.</p><div class="list">${courseList().map(c=>`<div class="li"><div class="tx"><b>${esc(c.title)}</b><span>${itemsOf(c).length} lessons</span></div><button class="sm pri" data-a="dupCourse" data-v="${esc(c.id+'|'+sid)}">Copy</button></div>`).join('')}</div></div>`);
};
ACT.dupCourse=async v=>{const[cid,sid]=v.split('|'),c=courseById(cid);if(!c)return;const id=nid(),r=sid&&A.roster[sid];const n={id,title:c.title+(r?' · '+r.name:' (copy)'),level:c.level,desc:c.desc||'',objectives:clone(c.objectives||[]),modules:clone(c.modules).map(m=>({...m,id:nid()})),created:Date.now(),forSid:sid||''};
  try{await put('curriculum/'+id,n);A.curriculum[id]=n;if(r){const rr=clone(r);rr.courses=[...(rr.courses||['core']).filter(x=>x!==cid),id];await put('roster/'+sid,rr);A.roster[sid]=rr;queuePortal(sid)}closeModal();go('course',{cid:id});toast('Copy created: edit it freely')}catch(e){toast('Couldn’t copy the course')}};
TV.course=()=>{
  const cid=A.sel.cid,saved0=courseById(cid),editing=A.sel.cedit&&A.d.course?.id===cid,c=editing?A.d.course:saved0;
  if(!c)return crumb('curriculum','Courses & curriculum')+(ready('curriculum')?'<div class="empty"><h3>Course not found</h3></div>':loading());
  const who=students(true).filter(r=>(r.courses||['core']).includes(cid));
  if(editing)return crumb('curriculum','Courses & curriculum')+`<div class="card"><h2>${A.curriculum[cid]?'Edit course':'New course'}</h2><div class="fg" style="margin-top:14px">${fld('Course title',inp('course.title',{ph:'e.g. Business Spanish'}),'full')}${fld('Level',sel('course.level',CEFR.map(x=>[x,lvName(x)]).concat([['Mixed','Mixed levels']])))}${fld('Course overview',area('course.desc',{rows:3}),'full')}${fld('Learning objectives <small>one per line</small>',`<textarea id="c-obj" data-b="course.objText" rows="3">${esc(c.objText??(c.objectives||[]).join('\n'))}</textarea>`,'full')}</div>
   <h3 style="margin:22px 0 10px">Modules and lessons</h3>${(c.modules||[]).map((m,mi)=>`<div class="mod" style="padding:12px"><div class="row" style="flex-wrap:nowrap"><input id="m${mi}" data-b="course.modules.${mi}.title" value="${esc(m.title)}" aria-label="Module title"><button class="sm icon ghost" data-a="modMove" data-v="${mi}|-1" aria-label="Move module up"${mi?'':' disabled'}>${ico('au')}</button><button class="sm icon ghost" data-a="modMove" data-v="${mi}|1" aria-label="Move module down"${mi<c.modules.length-1?'':' disabled'}>${ico('ad')}</button><button class="sm icon ghost" data-a="modDel" data-v="${mi}" aria-label="Delete module">${ico('trash')}</button></div><div class="grid" style="gap:6px;margin-top:10px">${(m.items||[]).map((it,ii)=>`<div class="item" style="cursor:default"><span class="st">${ii+1}</span><span class="tx"><b>${esc(titleOf(it.key))}</b><span>${it.key.startsWith('u:')?'Built-in lesson':'Your lesson'}</span></span>${it.key.startsWith('c:')?`<button class="sm" data-a="itemEdit" data-v="${esc(it.key)}">Edit</button>`:''}<button class="sm icon ghost" data-a="itMove" data-v="${mi}|${ii}|-1" aria-label="Move up"${ii?'':' disabled'}>${ico('au')}</button><button class="sm icon ghost" data-a="itMove" data-v="${mi}|${ii}|1" aria-label="Move down"${ii<m.items.length-1?'':' disabled'}>${ico('ad')}</button><button class="sm icon ghost" data-a="itDel" data-v="${mi}|${ii}" aria-label="Remove">${ico('trash')}</button></div>`).join('')}</div><div class="row" style="margin-top:10px"><button class="sm sec" data-a="itemEdit" data-v="new|${mi}">${ico('plus')} Write a lesson</button><select id="addu-${mi}" data-mi="${mi}" style="width:auto;flex:1 1 220px"><option value="">Add a built-in lesson…</option>${LV0.map(lv=>`<optgroup label="${esc(lvName(lv))}">${UNITS.filter(u=>u.lvl===lv).map(u=>`<option value="u:${u.id}">${esc(u.t)}</option>`).join('')}</optgroup>`).join('')}</select></div></div>`).join('')}
   <button data-a="modAdd">${ico('plus')} Add module</button>
   <div class="row end" style="margin-top:18px">${A.curriculum[cid]?'<button class="danger" data-a="courseDel">Delete course</button>':''}<button data-a="courseCancel">Cancel</button><button class="pri" data-a="courseSave">Save course</button></div></div>`;
  return crumb('curriculum','Courses & curriculum')+head(esc(c.title),esc(c.desc||''),`${c.builtin?`<button data-a="dupCourse" data-v="core|">${ico('copy')} Duplicate to customise</button>`:`<button class="pri" data-a="courseEdit">${ico('edit')} Edit course</button>`}<button data-a="assignCourse">${ico('users')} Assign to students</button><button data-a="workbook" data-v="${esc(cid)}">${ico('book')} Workbook PDF</button>`)+
  `<div class="grid main2"><div>${(c.modules||[]).map((m,mi)=>`<details class="mod"${mi<2?' open':''}><summary><span>${esc(m.title)}</span><span class="muted small">${(m.items||[]).length} lessons</span></summary><div>${(m.items||[]).map((it,ii)=>{const f=info(it.key);return`<button class="item" data-a="openItem" data-v="${esc(it.key)}"><span class="st">${ii+1}</span><span class="tx"><b>${esc(f?.title||'Missing lesson')}</b><span>${esc(lvName(f?.level))}${f?.can?' · '+esc(plain(f.can).slice(0,110)):''}</span></span>${ico('next')}</button>`}).join('')||'<p class="muted small">No lessons yet.</p>'}</div></details>`).join('')}</div>
   <div class="grid" style="align-content:start"><div class="card"><h3>Learning objectives</h3>${(c.objectives||[]).length?`<ul class="prose" style="padding-left:20px">${c.objectives.map(o=>`<li>${esc(o)}</li>`).join('')}</ul>`:'<p class="muted small">None yet.</p>'}</div><div class="card"><h3>Students on this course</h3>${who.length?`<div class="list">${who.map(r=>{const d=itemsOf(c).filter(i=>r.unlocked?.[i.key]).length;return`<div class="li">${avatar(r)}<div class="tx"><b>${esc(r.name)}</b><span>${d}/${itemsOf(c).length} lessons</span></div></div>`}).join('')}</div>`:'<p class="muted small">Nobody yet.</p>'}</div></div></div>`;
};
ACT.courseEdit=()=>{const c=clone(A.curriculum[A.sel.cid]);c.objText=(c.objectives||[]).join('\n');A.d.course=c;A.sel.cedit=true;render()};
ACT.courseCancel=()=>{A.sel.cedit=false;const was=A.curriculum[A.sel.cid];A.d.course=null;if(was)render();else go('curriculum')};
ACT.modAdd=()=>{A.d.course.modules.push({id:nid(),title:'Module '+(A.d.course.modules.length+1),items:[]});render()};
ACT.modDel=mi=>{const m=A.d.course.modules.splice(+mi,1)[0];render();toast('Module removed',()=>{A.d.course.modules.splice(+mi,0,m);render()})};
ACT.modMove=v=>{const[i,d]=v.split('|').map(Number),a=A.d.course.modules,j=i+d;[a[i],a[j]]=[a[j],a[i]];render()};
ACT.itMove=v=>{const[mi,i,d]=v.split('|').map(Number),a=A.d.course.modules[mi].items,j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];render()};
ACT.itDel=v=>{const[mi,i]=v.split('|').map(Number);A.d.course.modules[mi].items.splice(i,1);render()};
document.addEventListener('change',e=>{if(e.target.id?.startsWith('addu-')&&e.target.value){const mi=+e.target.dataset.mi;A.d.course.modules[mi].items.push({key:e.target.value});render()}});
ACT.courseSave=async()=>{const c=clone(A.d.course);c.title=(c.title||'').trim();if(!c.title){toast('Give the course a title');return}c.objectives=lines(c.objText??(c.objectives||[]).join('\n'));delete c.objText;try{await put('curriculum/'+c.id,c);A.curriculum[c.id]=c;A.sel.cedit=false;A.d.course=null;queueAllPortals();toast('Course saved');render()}catch(e){toast('Couldn’t save the course')}};
ACT.courseDel=async()=>{const c=A.curriculum[A.sel.cid];if(!c)return;try{await del('curriculum/'+c.id);delete A.curriculum[c.id];for(const r of students(true))if((r.courses||[]).includes(c.id)){const rr=clone(r);rr.courses=rr.courses.filter(x=>x!==c.id);if(!rr.courses.length)rr.courses=['core'];await put('roster/'+rr.id,rr);A.roster[rr.id]=rr}A.sel.cedit=false;A.d.course=null;queueAllPortals();go('curriculum');toast('Course deleted',async()=>{await put('curriculum/'+c.id,c)})}catch(e){toast('Couldn’t delete the course')}};
ACT.assignCourse=()=>{const cid=A.sel.cid;modal(`<div class="dh"><h2>Assign to students</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd">${students().map(r=>`<label class="ck"><input type="checkbox" data-ctog2="${esc(r.id)}"${(r.courses||['core']).includes(cid)?' checked':''}> ${esc(r.name)}</label>`).join('')||'<p class="muted">Add students first.</p>'}<p class="muted small">Assigning a course shows its outline to the student. Lessons stay locked until you complete or unlock them.</p></div><div class="df"><button class="pri" data-a="close">Done</button></div>`)};
document.addEventListener('change',async e=>{const sid=e.target.dataset?.ctog2;if(!sid)return;const r=clone(A.roster[sid]),s=new Set(r.courses||['core']);e.target.checked?s.add(A.sel.cid):s.delete(A.sel.cid);r.courses=[...s];try{await put('roster/'+sid,r);A.roster[sid]=r;queuePortal(sid);toast('Saved')}catch(err){toast('Couldn’t save')}});

/* custom lesson editor (inside a course being edited) */
ACT.itemEdit=v=>{
  const c=A.d.course;let it;
  if(v.startsWith('new|')){it={key:'c:'+c.id+':'+nid(),title:'',level:c.level&&CEFR.includes(c.level)?c.level:'A1',objectives:'',topics:'',grammar:'',vocabText:'',exText:'',notesText:'',files:[],_mi:+v.split('|')[1],_new:true}}
  else{for(const m of c.modules)for(const x of m.items)if(x.key===v)it=x;it=clone(it)}
  A.d.item=it;
  modal(`<form id="item-form"><div class="dh"><h2>${it._new?'Write a lesson':'Edit lesson'}</h2><button type="button" class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><div class="fg">${fld('Lesson title',inp('item.title',{id:'it-title'}),'full')}${fld('Level',sel('item.level',CEFR.map(x=>[x,lvName(x)])))}${fld('Learning objectives',area('item.objectives',{rows:2,ph:'By the end, the student can…'}),'full')}${fld('Topics',area('item.topics',{rows:2}),'full')}${fld('Grammar concepts',area('item.grammar',{rows:3}),'full')}${fld('Explanation for the student <small>one point per line</small>',area('item.notesText',{rows:4}),'full')}${fld('Example sentences <small>Spanish | English, one per line</small>',area('item.exText',{rows:4,ph:'Quería un café, por favor. | I’d like a coffee, please.'}),'full')}${fld('Vocabulary <small>Spanish | English | example, one per line</small>',area('item.vocabText',{rows:4}),'full')}</div><h3>Resources</h3>${filesList(it.files||[],'itemFileDel')}${upBtn('item-up')}<p class="muted small">Students see this lesson’s content, practice and vocabulary once it is unlocked for them.</p></div><div class="df"><button type="button" data-a="close">Cancel</button><button class="pri" type="submit">Save lesson</button></div></form>`);
  $('#item-form').onsubmit=e=>{e.preventDefault();const x=clone(A.d.item);if(!x.title?.trim()){toast('Give the lesson a title');return}const mi=x._mi,nw=x._new;delete x._mi;delete x._new;if(nw)A.d.course.modules[mi].items.push(x);else A.d.course.modules.forEach(m=>m.items=m.items.map(y=>y.key===x.key?x:y));closeModal();render();toast('Lesson added. Save the course to keep it')};
};
ACT.itemFileDel=i=>{A.d.item.files.splice(+i,1);const b=$('#dlg .files');if(b)b.outerHTML=filesList(A.d.item.files,'itemFileDel')};
ACT.openItem=key=>{
  const f=info(key);if(!f)return;A.sel.item=key;const u=f.u;
  modal(`<div class="dh"><div><span class="pill lv">${esc(lvName(f.level))}</span><h2 style="margin-top:6px">${esc(f.title)}</h2></div><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><p style="font-size:18px">${esc(plain(f.can))}</p><div class="row"><button class="pri" data-a="planItem" data-v="${esc(key)}">${ico('clip')} Plan this lesson</button>${u?`<button data-a="pdf" data-v="${esc(key)}">${ico('dl')} PDF handout</button>`:''}</div>
  ${f.notes?.length?`<div class="sect"><h3>How it works</h3><ul class="prose">${f.notes.map(n=>`<li>${u?n:esc(n)}</li>`).join('')}</ul></div>`:''}
  ${f.ex?.length?`<div class="sect"><h3>Examples</h3><div class="ex">${f.ex.map(([es,en])=>`<div><p>${esc(es)}<span>${esc(en)}</span></p>${A.tts?`<button class="sm" data-a="say" data-v="${esc(es)}">${ico('vol')}</button>`:''}</div>`).join('')}</div></div>`:''}
  ${u?.pit?.length?`<div class="sect"><h3>Common mistakes</h3>${u.pit.map(p=>`<div class="pit">${p}</div>`).join('')}</div>`:''}
  ${f.grammar?`<div class="sect"><h3>Grammar</h3><p style="white-space:pre-wrap">${esc(f.grammar)}</p></div>`:''}
  ${f.vocab?.length?`<div class="sect"><h3>Vocabulary</h3><p class="small">${f.vocab.map(w=>`<b>${esc(w.es)}</b> ${esc(w.en)}`).join(' · ')}</p></div>`:''}
  ${u?`<div class="sect"><h3>Teacher briefing</h3><div class="prose">${briefHTML(u)}</div></div><div class="sect"><h3>Session plan</h3><ol class="steps">${actsFromUnit(u,+A.settings?.dur||60).map(a=>`<li><em>${a.m} min</em><div><b>${esc(a.n)}</b>${esc(a.instr)}</div></li>`).join('')}</ol></div><div class="sect"><h3>Materials for students</h3>${filesList(A.files[u.id]?.items||[],'unitFileDel')}${upBtn('item-up')}</div>`:filesList(f.files||[])}</div>`);
};
ACT.unitFileDel=async i=>{const u=unitOf(A.sel.item),items=[...(A.files[u.id]?.items||[])];items.splice(+i,1);await saved(items.length?put('files/'+u.id,{items}):del('files/'+u.id),'Removed');closeModal()};
ACT.planItem=key=>{closeModal();A.d.les=lessonFromItem(key);A.d.lesNew=true;go('lesson',{lid:A.d.les.id})};

/* ---------- assignments: see 5b-assign.js ---------- */
const practiceOptions=()=>[['','None']].concat(Object.values(A.library).filter(x=>x.kind==='practice').map(x=>['p:'+x.id,'Your activity: '+x.title]),allItems().filter(i=>i.key.startsWith("u:")).map(i=>["k:"+i.key,"Lesson practice: "+titleOf(i.key)]),[["g:mix","Mixed revision of everything taught"],["g:review","Fix their mistakes"]],CATS.filter(c=>c.id!=="talk").map(c=>["g:"+c.id,"Skill practice: "+c.n+" (uses the curriculum lesson, or all taught topics)"]),GAMES.map(g=>["g:"+g.id,"Game: "+g.n+" (uses the curriculum lesson, or all taught topics)"]));
/* ---------- practice library ---------- */
TV.library=()=>{
  const mine=Object.values(A.library).filter(x=>x.kind==='practice').sort((a,b)=>(b.created||0)-(a.created||0));
  const built=allItems().map(i=>({key:i.key,f:info(i.key)})).filter(x=>x.f&&x.key.startsWith('u:'));
  const lvl=A.sel.ll||'A0';
  return head('Practice library','Every activity students can practise. Built-in practice comes with each curriculum lesson; add your own vocabulary lists, quizzes and reading passages. Students only get an activity once its lesson is unlocked for them.',`<button class="pri" data-a="newPractice">${ico('plus')} Add a practice activity</button>`)+
  `<div class="card" style="margin-bottom:18px"><h3>Your activities</h3>${mine.length?`<div class="list">${mine.map(x=>`<div class="li"><span class="pill ${x.type==='vocab'?'info':x.type==='mcq'?'lv':'ok'}">${({vocab:'Vocabulary',mcq:'Quiz',reading:'Reading'})[x.type]}</span><div class="tx"><b>${esc(x.title)}</b><span>${(x.items||[]).length} items · ${x.key?'Unlocks with '+esc(titleOf(x.key)):'Available to every student'}${x.sids?.length?' · '+x.sids.map(sName).map(esc).join(', '):''}</span></div><button class="sm" data-a="tryPractice" data-v="p:${esc(x.id)}">Try it</button><button class="sm" data-a="newPractice" data-v="${esc(x.id)}">Edit</button></div>`).join('')}</div>`:'<p class="muted">None yet. Quizzes, vocabulary lists and reading passages you add appear here.</p>'}</div>
  <div class="card"><div class="hd"><h3>Built-in practice by lesson</h3><div class="tabs">${LV0.map(l=>`<button aria-pressed="${lvl===l}" data-a="ll" data-v="${l}">${esc(l==='A0'?'Zero':l)}</button>`).join('')}</div></div><div class="list">${built.filter(x=>x.f.level===lvl).map(x=>{const u=x.f.u,t=[x.f.vocab.length?x.f.vocab.length+' words':'',x.f.ex.length+' phrases',u.drill?.t?'Conjugation: '+u.drill.t.map(t=>TENSES.find(z=>z.id===t)?.n).join(', '):'',u.drill?.c?CONTRASTS.find(c=>c.id===u.drill.c)?.n:''].filter(Boolean).join(' · ');return`<div class="li"><div class="tx"><b>${esc(x.f.title)}</b><span>${esc(t)}</span></div><button class="sm" data-a="tryPractice" data-v="k:${esc(x.key)}">Try it</button></div>`}).join('')}</div></div>`;
};
ACT.ll=v=>{A.sel.ll=v;render()};
ACT.newPractice=id=>{
  const x=id&&A.library[id];A.d.pr=x?{...clone(x),text:x.type==='vocab'?(x.items||[]).map(w=>[w.es,w.en,w.ex].join(' | ')).join('\n'):(x.items||[]).map(q=>[q.q,q.a,...(q.w||[])].join(' | ')).join('\n')}:{id:nid(),kind:'practice',type:'vocab',title:'',key:'',sids:[],text:'',passage:'',created:Date.now()};
  const draw=()=>{const p=A.d.pr;return`<form id="pr-form"><div class="dh"><h2>${x?'Edit':'Add a'} practice activity</h2><button type="button" class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><div class="fg">${fld('Type',`<select id="pr-type" data-b="pr.type"><option value="vocab"${p.type==='vocab'?' selected':''}>Vocabulary list</option><option value="mcq"${p.type==='mcq'?' selected':''}>Multiple-choice quiz</option><option value="reading"${p.type==='reading'?' selected':''}>Reading passage with questions</option></select>`)}${fld('Title',inp('pr.title',{id:'pr-title'}))}${fld('Unlocks with lesson',sel('pr.key',[['','Available straight away']].concat(itemOptions().slice(1))),'full')}</div>
   <div id="pr-help"></div>${fld('Reading passage','<textarea id="pr-pass" data-b="pr.passage" rows="6">'+esc(p.passage||'')+'</textarea>','pr-reading')}${fld('Items','<textarea id="pr-text" data-b="pr.text" rows="8">'+esc(p.text||'')+'</textarea>')}
   <h4>Only for some students? <small class="muted">(leave empty for everyone)</small></h4><div class="row">${students().map(r=>`<label class="ck" style="margin-right:12px"><input type="checkbox" data-prs="${esc(r.id)}"${(p.sids||[]).includes(r.id)?' checked':''}> ${esc(r.name)}</label>`).join('')}</div></div><div class="df">${x?'<button type="button" class="danger" data-a="prDel">Delete</button>':''}<button type="button" data-a="close">Cancel</button><button class="pri" type="submit">Save activity</button></div></form>`};
  modal(draw());
  const help=()=>{const t=$('#pr-type').value;A.d.pr.type=t;$('#pr-help').innerHTML=`<p class="muted small">${t==='vocab'?'One word per line: <b>Spanish | English | example sentence</b>':'One question per line: <b>Question | right answer | wrong answer | wrong answer</b>'}</p>`;$('.pr-reading').hidden=t!=='reading'};help();
  $('#pr-type').addEventListener('change',help);
  $('#dlg').addEventListener('change',e=>{const sid=e.target.dataset?.prs;if(!sid)return;const s=new Set(A.d.pr.sids||[]);e.target.checked?s.add(sid):s.delete(sid);A.d.pr.sids=[...s]});
  $('#pr-form').onsubmit=async e=>{e.preventDefault();const p=clone(A.d.pr);p.title=(p.title||'').trim();if(!p.title){toast('Give it a title');return}
    p.items=p.type==='vocab'?parseVocab(p.text):lines(p.text).map(l=>{const[q,a,...w]=l.split('|').map(s=>s.trim());return{q,a,w:w.filter(Boolean)}}).filter(q=>q.q&&q.a&&q.w.length);
    if(!p.items.length){toast(p.type==='vocab'?'Add at least one word':'Add at least one question with a wrong answer');return}if(p.type==='reading'&&!p.passage?.trim()){toast('Add the reading passage');return}
    delete p.text;try{await put('library/'+p.id,p);A.library[p.id]=p;queueAllPortals();closeModal();toast('Practice activity saved')}catch(err){toast('Couldn’t save')}};
};
ACT.prDel=async()=>{const p=A.library[A.d.pr.id];try{await del('library/'+p.id);delete A.library[p.id];queueAllPortals();closeModal();toast('Deleted',async()=>{await put('library/'+p.id,p)})}catch(e){toast('Couldn’t delete')}};
ACT.tryPractice=v=>{A.quiz=startQuiz(v.startsWith('p:')?{kind:'custom',id:v.slice(2),teacher:true}:{kind:'lesson',key:v.slice(2),teacher:true});if(!A.quiz){toast('Nothing to practise in that one');return}go('trial')};
TV.trial=()=>crumb('library','Practice library','<span>Trying an activity: nothing is saved</span>')+quizHTML();

/* ---------- calendar ---------- */
TV.calendar=()=>{
  if(!ready('lessons'))return head('Calendar & scheduling')+loading();
  const m0=A.sel.month||today().slice(0,8)+'01',d0=pd(m0),start=monday(m0),t=today(),days=Array.from({length:42},(_,i)=>addDays(start,i));
  const byDay={};lessonsOf().forEach(l=>(byDay[l.date]=byDay[l.date]||[]).push(l));
  const wk=Array.from({length:7},(_,i)=>addDays(monday(t),i)),agenda=wk.flatMap(d=>(byDay[d]||[]).filter(l=>l.status!=='cancelled'));
  return head('Calendar & scheduling',`${agenda.length} lesson${agenda.length===1?'':'s'} this week. Click a day to schedule a session.`,`<button class="pri" data-a="newLesson">${ico('plus')} Schedule a session</button>`)+
  `<div class="card"><div class="row sp" style="margin-bottom:14px"><h2>${d0.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h2><div class="row"><button class="icon" data-a="mon" data-v="-1" aria-label="Previous month">${ico('back')}</button><button data-a="mon" data-v="0">Today</button><button class="icon" data-a="mon" data-v="1" aria-label="Next month">${ico('next')}</button></div></div>
  <div class="month">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<div class="dh">${x}</div>`).join('')}${days.filter((d,i)=>i<35||d.slice(0,7)===m0.slice(0,7)).map(d=>`<div class="mday${d.slice(0,7)!==m0.slice(0,7)?' out':''}${d===t?' now':''}" data-a="dayNew" data-v="${d}" role="button" tabindex="0" aria-label="Schedule on ${esc(fmtLong(d))}"><span>${pd(d).getDate()}<span class="muted" style="font-weight:500">${window.innerWidth<700?' '+esc(fmtShort(d)):''}</span></span>${(byDay[d]||[]).map(l=>`<button class="ev ${l.status}" data-a="openLesson" data-v="${esc(l.id)}" style="${l.status==='scheduled'?`background:hsl(${hue(l.sid)} 70% 92%);color:hsl(${hue(l.sid)} 50% 30%)`:''}">${esc(l.time||'')} ${esc(whoOf(l).split(' ')[0])}: ${esc(l.title)}</button>`).join('')}</div>`).join('')}</div></div>
  <div class="card" style="margin-top:18px"><h3>This week</h3>${agenda.length?`<div class="sched">${agenda.map(slot).join('')}</div>`:'<p class="muted">Nothing this week.</p>'}</div>`;
};
ACT.mon=v=>{const m=A.sel.month||today().slice(0,8)+'01';if(+v===0)A.sel.month=today().slice(0,8)+'01';else{const d=pd(m);d.setMonth(d.getMonth()+(+v));A.sel.month=ymd(d).slice(0,8)+'01'}render()};
ACT.dayNew=(d,el,e)=>{if(e.target.closest('.ev'))return;A.d.les=newLesson({date:d});A.d.lesNew=true;go('lesson',{lid:A.d.les.id})};
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList?.contains('mday')){e.preventDefault();ACT.dayNew(e.target.dataset.v,e.target,e)}});

/* ---------- progress & analytics ---------- */
function statsFor(sid){
  const r=A.roster[sid],w=(r?.uid&&A.work[r.uid])||{},les=lessonsOf(sid),past=les.filter(l=>l.date<=today()&&l.status!=='scheduled'||l.date<today());
  const done=les.filter(l=>l.status==='done').length,canc=les.filter(l=>l.status==='cancelled').length,missed=les.filter(l=>l.status==='scheduled'&&l.date<today()).length;
  const as=Object.values(A.assignments).filter(a=>a&&!isDraft(a)&&asgSids(a).includes(sid)),handed=as.filter(a=>!['new','progress'].includes(copyOf(a,sid).st)).length,graded=as.map(a=>a.grades?.[sid]).filter(g=>g&&g.score!=null);
  const avgGrade=graded.length?Math.round(sum(graded.map((g,i)=>{const a=as.find(x=>x.grades?.[sid]===g);return a?.max?100*g.score/a.max:0}))/graded.length):null;
  const words=wordsFor(buildPortal(sid)),ws=w.words||{},practised=words.filter(x=>ws[x.k]).length,mastered=words.filter(x=>ws[x.k]&&ws[x.k].ok>=3&&ws[x.k].ok/ws[x.k].n>=.8).length;
  const tot=['vocab','grammar','reading','listening','building','conversation'].reduce((o,k)=>{const s=w.skills?.[k];o.ok+=s?.ok||0;o.n+=s?.n||0;return o},{ok:0,n:0});
  return{r,w,done,canc,missed,att:pct(done,done+missed+canc),as:as.length,handed,avgGrade,words:words.length,practised,mastered,acc:tot.n?pct(tot.ok,tot.n):null,xp:xpOf(w),streak:streakOf(w)};
}
TV.analytics=()=>{
  if(!ready('roster','lessons'))return head('Progress & analytics')+loading();
  const list=students(),sid=A.sel.an&&A.roster[A.sel.an]?A.sel.an:'';
  const pickSel=`<select id="an-sel" style="width:auto;min-width:220px" aria-label="Student"><option value="">All students</option>${list.map(r=>`<option value="${esc(r.id)}"${sid===r.id?' selected':''}>${esc(r.name)}</option>`).join('')}</select>`;
  if(!list.length)return head('Progress & analytics')+'<div class="empty"><h3>No students yet</h3><p>Analytics appear once students practise, hand in work and attend lessons.</p></div>';
  if(!sid)return head('Progress & analytics','An overview of every student. Pick one for their full report.',pickSel)+`<div class="card" style="padding:8px 12px"><div class="scroll"><table class="stack"><thead><tr><th>Student</th><th>Lessons</th><th>Attendance</th><th>Assignments</th><th>Accuracy</th><th>Words</th><th>XP</th></tr></thead><tbody>${list.map(r=>{const s=statsFor(r.id);return`<tr class="click" data-a="an" data-v="${esc(r.id)}"><td><div class="row" style="flex-wrap:nowrap;gap:10px">${avatar(r)}<b>${esc(r.name)}</b></div></td><td>${s.done}</td><td>${s.done+s.missed+s.canc?s.att+'%':'—'}</td><td>${s.handed}/${s.as}</td><td>${s.acc==null?'—':s.acc+'%'}</td><td>${s.practised}/${s.words}</td><td>${s.xp}</td></tr>`}).join('')}</tbody></table></div></div>`;
  const s=statsFor(sid),w=s.w,days=Array.from({length:14},(_,i)=>addDays(today(),i-13)),mx=Math.max(10,...days.map(d=>w.days?.[d]||0));
  const sk=[['vocab','Vocabulary'],['grammar','Grammar'],['reading','Reading comprehension'],['listening','Listening comprehension'],['building','Sentence building'],['conversation','Conversation']].map(([k,n])=>({k,n,p:skillPct(w,k),c:w.skills?.[k]?.n||0}));
  const weak=sk.filter(x=>x.p!=null&&x.c>=5).sort((a,b)=>a.p-b.p),notes=A.notes[sid]||{},missW=Object.entries(w.words||{}).filter(([,v])=>v.n-v.ok>=2).sort((a,b)=>(b[1].n-b[1].ok)-(a[1].n-a[1].ok)).slice(0,6);
  const areas=[...weak.slice(0,2).filter(x=>x.p<75).map(x=>`${x.n}: ${x.p}% correct over ${x.c} answers`),notes.revision&&'Your revision list: '+notes.revision,notes.mistakes&&'Recurring mistakes: '+notes.mistakes,missW.length&&'Words often missed: '+missW.map(([k])=>k).join(', '),s.as-s.handed>0&&`${s.as-s.handed} assignment${s.as-s.handed>1?'s':''} not handed in`,s.missed&&`${s.missed} past lesson${s.missed>1?'s':''} not marked as completed`].filter(Boolean);
  return head('Progress & analytics',esc(s.r.name)+' · '+esc(lvName(s.r.level)),pickSel+`<button data-a="report" data-v="${esc(sid)}">${ico('copy')} Copy progress report</button>`)+
  `<div class="grid g4"><div class="stat c-lav"><b>${s.done}</b><span>Lessons completed</span></div><div class="stat c-blue"><b>${s.done+s.missed+s.canc?s.att+'%':'—'}</b><span>Attendance</span></div><div class="stat c-green"><b>${s.acc==null?'—':s.acc+'%'}</b><span>Practice accuracy</span></div><div class="stat c-sun"><b>${s.xp}</b><span>XP · ${s.streak}-day streak</span></div></div>
  <div class="grid g2" style="margin-top:18px"><div class="card"><h3>Practice in the last 14 days</h3><p class="muted small">XP earned each day</p><div class="cols">${days.map(d=>{const v=w.days?.[d]||0;return`<div class="${v?'':'z'}"><i style="height:${Math.max(2,100*v/mx)}%">${v?`<b>${v}</b>`:''}</i>${pd(d).getDate()}</div>`}).join('')}</div></div>
   <div class="card"><h3>Skills</h3><p class="muted small">Share of correct answers in practice</p><div class="bars" style="margin-top:12px">${sk.map(x=>`<div class="bar"><span>${x.n}</span><i><span style="width:${x.p||0}%;background:${x.p==null?'transparent':x.p<60?'var(--coralSolid)':x.p<80?'var(--sunSolid)':'#2fa564'}"></span></i><em>${x.p==null?'—':x.p+'%'}</em></div>`).join('')}</div></div>
   <div class="card"><h3>Vocabulary development</h3><div class="bars" style="margin-top:12px"><div class="bar"><span>Taught</span><i><span style="width:100%"></span></i><em>${s.words}</em></div><div class="bar"><span>Practised</span><i><span style="width:${pct(s.practised,s.words)}%"></span></i><em>${s.practised}</em></div><div class="bar"><span>Understanding shown</span><i><span style="width:${pct(s.mastered,s.words)}%;background:#2fa564"></span></i><em>${s.mastered}</em></div></div><p class="muted small" style="margin-top:10px">Mastered: right at least three times, with 80% or more correct.</p></div>
   <div class="card"><h3>Assignments and attendance</h3><div class="row" style="gap:24px"><div class="ring" style="--p:${pct(s.handed,s.as)}"><b>${pct(s.handed,s.as)}%</b></div><div class="grid" style="gap:4px"><span><b>${s.handed}/${s.as}</b> assignments handed in</span><span><b>${s.avgGrade==null?'—':s.avgGrade+'%'}</b> average score</span><span><b>${s.done}</b> lessons attended, <b>${s.canc}</b> cancelled, <b>${s.missed}</b> not yet reviewed</span></div></div></div></div>
  <div class="card" style="margin-top:18px"><h3>Areas of improvement</h3>${areas.length?`<ul class="prose">${areas.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:'<p class="muted">Not enough practice yet to spot patterns. Add observations on the student’s profile.</p>'}${notes.next?`<p class="note" style="margin-top:10px"><b>Your next steps:</b> ${esc(notes.next)}</p>`:''}</div>`;
};
document.addEventListener('change',e=>{if(e.target.id==='an-sel'){A.sel.an=e.target.value;render()}});
ACT.an=v=>{A.sel.an=v;render();scrollTo(0,0)};
ACT.report=sid=>{const s=statsFor(sid),n=A.notes[sid]||{},sk=['vocab','grammar','reading','listening'].map(k=>`${k}: ${skillPct(s.w,k)??'—'}%`).join(', ');copyText([`Progress report: ${s.r.name} (${lvName(s.r.level)}), ${fmtLong(today())}`,'',`Lessons completed: ${s.done}. Attendance: ${s.att}%.`,`Assignments handed in: ${s.handed}/${s.as}${s.avgGrade!=null?', average score '+s.avgGrade+'%':''}.`,`Vocabulary: ${s.words} words taught, ${s.practised} practised, ${s.mastered} mastered.`,`Practice accuracy by skill: ${sk}. XP: ${s.xp}.`,n.strengths&&'Strengths: '+n.strengths,n.weaknesses&&'To work on: '+n.weaknesses,n.next&&'Next steps: '+n.next,'','Lessons:',...lessonsOf(sid).filter(l=>l.status==='done').map(l=>`- ${fmtShort(l.date)}: ${l.title}`)].filter(x=>x!==undefined&&x!==false&&x!=='').join('\n'))};

/* ---------- messages ---------- */
function thread(uid){return[...(A.msgs[uid]?.items||[]).map(m=>({...m,me:true})),...(A.smsgs[uid]?.items||[]).map(m=>({...m,me:false}))].sort((a,b)=>a.at-b.at)}
TV.messages=()=>{
  const linked=students().filter(r=>r.uid);if(!linked.length)return head('Messages')+'<div class="empty"><h3>No conversations yet</h3><p>Once a student’s account is linked, you can message them here and they reply from their portal.</p></div>';
  const uid=A.sel.uid&&linked.some(r=>r.uid===A.sel.uid)?A.sel.uid:linked[0].uid,r=linked.find(x=>x.uid===uid),th=thread(uid);
  if(th.length){A.ui.read={...(A.ui.read||{}),[uid]:th[th.length-1].at};saveUI()}
  afterRender.push(()=>{const c=$('#chat');if(c)c.scrollTop=c.scrollHeight});
  return head('Messages','Private conversations with each student.')+`<div class="grid" style="grid-template-columns:minmax(0,280px) minmax(0,1fr)"><div class="card" style="padding:10px"><div class="threads">${linked.map(x=>{const t=thread(x.uid),l=t[t.length-1];return`<button aria-pressed="${x.uid===uid}" data-a="thr" data-v="${esc(x.uid)}">${avatar(x)}<span class="tx"><b>${esc(x.name)}</b><span>${l?esc(l.t):'No messages yet'}</span></span>${unreadFor(x.uid)&&x.uid!==uid?'<span class="dot" aria-label="Unread"></span>':''}</button>`}).join('')}</div></div>
  <div class="card"><div class="row" style="margin-bottom:12px">${avatar(r)}<h3>${esc(r.name)}</h3></div><div class="chat" id="chat">${th.map(m=>`<div class="msg${m.me?' me':''}">${esc(m.t)}<small>${esc(fmtDT(m.at))}</small></div>`).join('')||'<p class="muted">Say hello.</p>'}</div><form id="msg-form" class="row" style="margin-top:12px;flex-wrap:nowrap"><textarea id="msg-in" data-b="msg" rows="2" placeholder="Write a message…">${esc(A.d.msg||'')}</textarea><button class="pri" type="submit">${ico('send')} Send</button></form></div></div>`;
};
ACT.thr=v=>{A.sel.uid=v;A.d.msg='';render()};
async function sendMsg(path,cur){const t=(A.d.msg||'').trim();if(!t)return;const items=[...(cur?.items||[]),{t,at:Date.now()}].slice(-300);try{await put(path,{items});A.d.msg='';const i=$('#msg-in');if(i)i.value='';render()}catch(e){toast('Couldn’t send the message')}}
document.addEventListener('submit',e=>{if(e.target.id!=='msg-form')return;e.preventDefault();if(A.preview){toast('Preview: messages aren’t sent');return}if(T()){const uid=A.sel.uid||students().find(r=>r.uid)?.uid;if(uid)sendMsg('msgs/'+uid,A.msgs[uid])}else sendMsg('smsgs/'+A.uid,A.mysmsgs)});
document.addEventListener('keydown',e=>{if(e.target.id==='msg-in'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.target.form.requestSubmit()}});

/* ---------- settings ---------- */
TV.settings=()=>{
  if(!A.d.set)A.d.set={teacherName:'',school:'',welcome:'',dur:60,...clone(A.settings||{})};
  return head('Settings')+`<div class="grid g2" style="align-items:start"><div class="card"><h3>Your details</h3><div class="fg">${fld('Your name <small>(students see it)</small>',inp('set.teacherName'))}${fld('School or business name',inp('set.school'))}${fld('Welcome message on every student dashboard',area('set.welcome',{rows:3,ph:'¡Hola! Practise a little every day.'}),'full')}${fld('Default lesson length (minutes)',inp('set.dur',{type:'number',min:15}))}</div><label class="ck" style="margin-top:12px"><input type="checkbox" data-b="set.intros"${A.d.set.intros!==false?' checked':''}> Let students write a short introduction on their profile</label><div class="row end" style="margin-top:14px"><button class="pri" data-a="setSave">Save settings</button></div></div>
  <div class="grid"><div class="card"><h3>Giving students access</h3><ol class="steps"><li><em>1</em><div><b>Add the student</b>under My students.</div></li><li><em>2</em><div>${onWeb?'<b>Send them this website’s address.</b>They type their email, open the sign-in link they receive, and press “Let my teacher know I’m here”.':'<b>Share this page</b>from its Share menu on claude.ai with the student, giving them permission to interact. View-only students can read but can’t practise, hand in work or message.'}</div></li><li><em>3</em><div><b>Link their account.</b>${onWeb?'They appear under My students, waiting to join: press “Link to…” and choose the student you added.':'Search for them on their profile, or they open the page and press “Let my teacher know I’m here”.'}</div></li></ol><p class="muted small" style="margin-top:10px">${onWeb?'Only teacher accounts see the teacher portal.':'Only you and the page’s editors see the teacher portal.'} Each student sees only their own portal; the server refuses anything else.</p></div>
  <div class="card"><h3>Your data</h3><p class="small">${students(true).length} students · ${Object.keys(A.lessons).length} lessons · ${Object.keys(A.assignments).length} assignments · ${courseList().length} courses</p>${A.legacy.length?`<button style="margin-top:10px" data-a="importLegacy">Import ${A.legacy.length} lessons from the old planner</button>`:''}</div></div></div>`;
};
ACT.setSave=async()=>{const s=clone(A.d.set);s.dur=+s.dur||60;try{await put('settings/main',s);A.settings=s;A.d.set=null;queueAllPortals();toast('Settings saved');render()}catch(e){toast('Couldn’t save settings')}};

/* ---------- teaching handbook ---------- */
const HB={shape:[['Conversational warm-up','5 min','Get them talking; reuse last lesson’s language. Easy, nothing new.'],['Previous lesson revision','10 min','Quick-fire questions on what they learnt last time.'],['New concept','15 min','You model, they repeat, you check understanding. Keep explanations short.'],['Vocabulary development','10 min','New words in context; the student uses each one about their own life.'],['Guided exercises','15 min','Practice with right answers first, then a role-play. Correct at once in drills; note errors in role-plays.'],['Recap','5 min','Fix two or three errors, say what they can now do, set homework.']],
corr:[['Recast','Say it back correctly and carry on: “Soy treinta.” → “Ah, tienes treinta años.”'],['Prompt','Repeat up to the error and let them fix it: “Buenos…?” → “Buenas tardes.”'],['Finger correction','One finger per word; touch the one with the mistake.'],['Write it later','In the recap, write the sentence as they said it; they find and fix the error.']],
trouble:[['The student freezes','Give the first word, offer a choice (“¿café o té?”), go back to repetition for a minute.'],['They keep switching to English','Answer in Spanish with the phrase they needed and have them repeat it.'],['A question you can’t answer','“Good question: I’ll check and tell you next time.” Write it in the review. Never invent a rule.'],['Running out of time','Shorten the guided exercises. Always keep the recap.'],['Finishing early','Repeat the role-play with a twist, or do the lesson’s practice in the student’s portal together.'],['It’s too easy','Remove supports, speed up, add a complication, and move on once the expected answers are right.']]};
TV.handbook=()=>head('Teaching handbook','How to run a strong session: the shape of a lesson, techniques, correcting mistakes and what to do when things go wrong.')+
 `<div class="grid g2"><div class="card"><h2>The shape of a good session</h2><ol class="steps" style="margin-top:12px">${HB.shape.map(([n,m,t])=>`<li><em>${m}</em><div><b>${n}</b>${t}</div></li>`).join('')}</ol></div><div class="card"><h2>Correcting mistakes</h2><p class="small muted" style="margin-top:6px">In drills, correct straight away. In conversation, write errors down and fix up to three in the recap.</p><div class="list" style="margin-top:8px">${HB.corr.map(([n,t])=>`<div class="li"><div class="tx"><b>${n}</b><span>${t}</span></div></div>`).join('')}</div></div></div>
 <div class="card" style="margin-top:18px"><h2>Teaching techniques</h2><p class="muted small" style="margin:6px 0 12px">Run mode shows the matching card next to each activity’s timer.</p><div class="grid g2">${TECH.map(techHTML).join('')}</div></div>
 <div class="card" style="margin-top:18px"><h2>When things go wrong</h2><div class="grid g3" style="margin-top:12px">${HB.trouble.map(([n,t])=>`<div class="stat c-lav" style="color:var(--ink)"><span style="font-size:16px">${n}</span><p class="small">${t}</p></div>`).join('')}</div></div>`;

/* ======================= ASSIGNMENTS: builder, PDF worksheets, submissions & corrections =======================
   assignments/{id}  (teacher only)  {id,title,desc,instr,sids[],cids[],due,key,practice,files[],max,qs[],status,pubAt,ver,grades,created}
   subs/{uid}        (that student)  {items:{aid:{started,attempts:[{n,at,files[],text}]}}}
   feedback/{uid}    (teacher writes, that student reads) {items:{aid:{reviewAt,rounds:[{at,attempt,corr[],notes,general,grade,max,files[],final}]}}}
   Nothing is ever overwritten: every attempt and every round of corrections is appended. */
const QT={grammar:['Grammar',2,'e.g. Complete with the right form of ser or estar: Mi madre ___ profesora.'],vocab:['Vocabulary',2,'e.g. Write the Spanish word for: the bill, the menu, the waiter'],translation:['Translation',3,'e.g. Translate into Spanish: I would like a coffee, please.'],sentence:['Sentence building',3,'e.g. Put the words in order: gusta / me / mucho / el / café'],writing:['Writing',10,'e.g. Write 80–100 words about your weekend.'],reading:['Reading comprehension',4,'e.g. ¿Dónde vive Lucía? Answer in Spanish.']};
const newQ=type=>({id:nid(),type,prompt:'',ref:'',table:'',img:'',lines:QT[type][1],pts:''});

/* ---------- list ---------- */
TV.assignments=()=>{
  if(!ready('assignments','roster'))return head('Assignments')+loading();
  const f=A.sel.af||'all',all=Object.values(A.assignments).filter(Boolean).sort((a,b)=>(b.created||0)-(a.created||0)),as=all.filter(a=>f==='all'||(f==='draft'?isDraft(a):!isDraft(a))),pend=pendingSubs();
  return head('Assignments','Build worksheets with numbered questions, hand them to students or whole classes, and get a ready-made A4 PDF for each student.',`<button class="pri" data-a="asgNew">${ico('plus')} New assignment</button>`)+
  (pend.length?`<div class="card c-sun" style="border:0;margin-bottom:18px"><div class="row sp"><h3>${pend.length} submission${pend.length>1?'s':''} waiting for correction</h3><button class="sm pri" data-a="go" data-v="submissions">Open Submissions & corrections</button></div></div>`:'')+
  `<div class="tabs" style="margin-bottom:14px">${[['all','All'],['published','Published'],['draft','Drafts']].map(([k,n])=>`<button aria-pressed="${f===k}" data-a="af" data-v="${k}">${n}</button>`).join('')}</div>`+
  (as.length?`<div class="card" style="padding:8px 12px"><div class="scroll"><table class="stack"><thead><tr><th>Assignment</th><th>Given to</th><th>Due</th><th>Progress</th></tr></thead><tbody>${as.map(a=>{const ss=asgSids(a),cp=ss.map(s=>copyOf(a,s).st),sub=cp.filter(x=>x!=='new'&&x!=='progress').length,dn=cp.filter(x=>x==='graded').length,pl=placeOf(a.key);
    return`<tr class="click" data-a="go" data-v="assignment" data-s-aid="${esc(a.id)}"><td><b>${esc(a.title||'Untitled')}</b> ${isDraft(a)?'<span class="pill">Draft</span>':'<span class="pill ok">Published</span>'}<br><span class="muted small">${pl?esc([pl.course,pl.module].filter(Boolean).join(' · ')):''}${(a.qs||[]).length?` · ${(a.qs||[]).length} questions`:''}</span></td><td>${esc(whoAsg(a))}</td><td>${a.due?esc(fmtShort(a.due)):'—'}${!isDraft(a)&&a.due&&a.due<today()&&sub<ss.length?' <span class="pill bad">Overdue</span>':''}</td><td>${isDraft(a)?'<span class="muted small">Not sent yet</span>':`<div class="prog" style="max-width:120px"><span style="width:${pct(sub,ss.length)}%"></span></div><span class="small muted">${sub}/${ss.length} handed in · ${dn} completed</span>`}</td></tr>`}).join('')}</tbody></table></div></div>`
  :`<div class="empty"><h3>${f==='draft'?'No drafts':'No assignments yet'}</h3><p>Create an assignment, add questions and publish it to students or a class.</p><button class="pri" data-a="asgNew">${ico('plus')} New assignment</button></div>`);
};
ACT.af=v=>{A.sel.af=v;render()};
const whoAsg=a=>[...(a.cids||[]).map(c=>A.classes[c]?.name).filter(Boolean),...(a.sids||[]).map(s=>A.roster[s]?.name).filter(Boolean)].join(', ')||'Nobody yet';
ACT.asgNew=v=>{const id=nid(),sid=v&&!v.startsWith('c:')?v:'',cid=v?.startsWith('c:')?v.slice(2):'';A.d.asg={id,title:'',desc:'',instr:'',sids:sid?[sid]:[],cids:cid?[cid]:[],due:addDays(today(),7),key:'',practice:'',files:[],max:10,qs:[newQ('grammar')],status:'draft',ver:0,grades:{},created:Date.now(),_new:true};A.sel.atab='build';go('assignment',{aid:id})};
ACT.newAssignment=ACT.asgNew;

/* ---------- one assignment: build + students ---------- */
TV.assignment=()=>{
  const aid=A.sel.aid,s=A.assignments[aid];
  if(!A.d.asg||A.d.asg.id!==aid){if(!s)return crumb('assignments','Assignments')+(ready('assignments')?'<div class="empty"><h3>Assignment not found</h3></div>':loading());A.d.asg=clone(s);A.d.asg.qs=A.d.asg.qs||[];A.d.asg.cids=A.d.asg.cids||[]}
  const a=A.d.asg,tab=a._new||isDraft(s)?'build':A.sel.atab||'students',pl=placeOf(a.key),dirty=s&&JSON.stringify(strip_(a))!==JSON.stringify(strip_(s));
  const tabs=a._new||isDraft(s)?'':`<div class="tabs" style="margin-bottom:18px">${[['students','Students & submissions'],['build','Edit worksheet']].map(([k,n])=>`<button aria-pressed="${tab===k}" data-a="atab" data-v="${k}">${n}</button>`).join('')}</div>`;
  const top=crumb('assignments','Assignments')+`<div class="ph"><div><h1>${esc(a.title||'New assignment')}</h1><p>${s&&!isDraft(s)?`Published${s.ver>1?` · version ${s.ver}`:''} · ${esc(whoAsg(s))}`:'Draft · students don’t see it yet'}${a.due?' · due '+esc(fmtLong(a.due)):''}</p></div><div class="row"><button data-a="asgPreview">${ico('eye')} Preview</button><button data-a="asgPDF" data-v="">${ico('dl')} Download PDF</button>${tab==='build'?`<button data-a="asgSave">${a._new||isDraft(s)?'Save draft':'Save changes'}</button><button class="pri" data-a="asgPublish">${ico('send')} ${s&&!isDraft(s)?'Publish update':'Publish'}</button>`:''}</div></div>`+tabs;
  if(tab==='students')return top+asgStudents(s);
  return top+`<div class="grid main2"><div class="grid" style="align-content:start">
   <div class="card"><h3>Details</h3><div class="fg">${fld('Title',inp('asg.title',{ph:'e.g. Ordering food: worksheet'}),'full')}${fld('Description <small>(a sentence students see in their list)</small>',inp('asg.desc'),'full')}${fld('Instructions',area('asg.instr',{rows:4,ph:'Answer every question in Spanish. Write clearly and use accents.'}),'full')}${fld('Curriculum lesson',sel('asg.key',itemOptions(),{live:1}),'full')}${fld('Due date',inp('asg.due',{type:'date'}))}${fld('Total score <small>(0 for no score)</small>',inp('asg.max',{type:'number',min:0}))}${fld('Linked practice <small>(optional)</small>',sel('asg.practice',practiceOptions()),'full')}</div>${pl?`<p class="small muted" style="margin-top:10px">${ico('book')} ${esc([pl.course,pl.module,pl.lesson].filter(Boolean).join(' › '))}</p>`:''}</div>
   <div class="card"><div class="hd"><h3>Questions</h3><span class="muted small">${(a.qs||[]).length} · numbered automatically</span></div><div class="qed">${(a.qs||[]).map((q,i)=>qRow(q,i,a.qs.length)).join('')||'<p class="muted">No questions yet.</p>'}</div>
    <p class="small muted" style="margin:14px 0 8px">Add a question</p><div class="row">${Object.entries(QT).map(([k,[n]])=>`<button class="sm" data-a="qAdd" data-v="${k}">${ico('plus')} ${n}</button>`).join('')}</div></div>
  </div><div class="grid" style="align-content:start">
   <div class="card"><h3>Give it to</h3>${classList().length?`<h4 style="margin:10px 0 6px">Classes</h4><div class="ckg">${classList().map(c=>`<label class="ck"><input type="checkbox" data-asgc="${esc(c.id)}"${(a.cids||[]).includes(c.id)?' checked':''}> ${esc(c.name)} <span class="muted small">(${membersOf(c.id).length})</span></label>`).join('')}</div>`:''}<h4 style="margin:14px 0 6px">Individual students</h4><div class="ckg">${students().map(r=>`<label class="ck"><input type="checkbox" data-asgs="${esc(r.id)}"${(a.sids||[]).includes(r.id)?' checked':''}> ${esc(r.name)}</label>`).join('')||'<span class="muted">Add students first.</span>'}</div><p class="muted small" style="margin-top:10px">${asgSids(a).length} student${asgSids(a).length===1?'':'s'} will get their own copy and their own PDF. Students who join a class later get class assignments too.</p></div>
   <div class="card"><h3>Reference material & files</h3><p class="muted small">Attached files show to students next to the worksheet.</p>${filesList(a.files||[],'asgFile')}${upBtn('asg-up')}</div>
   <div class="card"><h3>More</h3><div class="grid" style="gap:8px"><button data-a="asgDup">${ico('copy')} Duplicate</button>${a._new?'':`<button class="danger" data-a="asgDel">${ico('trash')} Delete</button>`}</div>${dirty&&s&&!isDraft(s)?'<p class="pill due" style="margin-top:12px">Unsaved changes: press Publish update so students get the new version.</p>':''}</div>
  </div></div>`;
};
const strip_=a=>{const c=clone(a);delete c._new;return c};
ACT.atab=v=>{A.sel.atab=v;render()};
function qRow(q,i,n){const p='asg.qs.'+i;return`<div class="qe"><div class="row sp"><b class="qn">${i+1}</b>${sel(p+'.type',Object.entries(QT).map(([k,[x]])=>[k,x]),{id:'q'+i+'-t'})}<span style="flex:1"></span><button class="icon ghost sm" aria-label="Move question ${i+1} up" data-a="qMove" data-v="${i}|-1"${i?'':' disabled'}>${ico('up')}</button><button class="icon ghost sm" aria-label="Move question ${i+1} down" data-a="qMove" data-v="${i}|1"${i<n-1?'':' disabled'}><span style="display:inline-flex;transform:rotate(180deg)">${ico('up')}</span></button><button class="icon ghost sm" aria-label="Duplicate question ${i+1}" data-a="qDup" data-v="${i}">${ico('copy')}</button><button class="icon ghost sm" aria-label="Delete question ${i+1}" data-a="qDel" data-v="${i}">${ico('trash')}</button></div>
  ${fld('Question',`<textarea id="q${i}-p" data-b="${p}.prompt" rows="2" placeholder="${esc(QT[q.type]?.[2]||'')}">${esc(q.prompt||'')}</textarea>`)}
  <details${q.ref||q.table||q.img?' open':''}><summary class="small">Reading text, table or image</summary><div class="fg" style="margin-top:8px">${fld(q.type==='reading'?'Reading text':'Reference text <small>(word bank, example…)</small>',`<textarea id="q${i}-r" data-b="${p}.ref" rows="${q.type==='reading'?5:2}">${esc(q.ref||'')}</textarea>`,'full')}${fld('Table <small>one row per line, cells separated by |</small>',`<textarea id="q${i}-tb" data-b="${p}.table" rows="3" placeholder="yo | hablo\ntú | hablas">${esc(q.table||'')}</textarea>`,'full')}<div class="full">${q.img?`<div class="row"><img src="${blob(q.img)}" alt="" style="max-height:90px;border-radius:10px"><button class="sm ghost" data-a="qImgDel" data-v="${i}">Remove image</button></div>`:A.assets?`<label class="btn sm">${ico('up')} Add an image<input type="file" class="sr" data-qimg="${i}" accept="image/png,image/jpeg"></label>`:''}</div></div></details>
  <div class="row" style="gap:16px;margin-top:8px">${fld('Answer lines',`<input type="number" min="0" max="30" id="q${i}-l" data-b="${p}.lines" value="${esc(q.lines)}" style="width:90px">`,'inl')}${fld('Points',`<input type="number" min="0" id="q${i}-pt" data-b="${p}.pts" value="${esc(q.pts)}" style="width:90px">`,'inl')}</div></div>`}
ACT.qAdd=t=>{A.d.asg.qs=[...(A.d.asg.qs||[]),newQ(t)];render();afterRender.push(()=>$('#q'+(A.d.asg.qs.length-1)+'-p')?.focus())};
ACT.qDel=i=>{const q=A.d.asg.qs.splice(+i,1)[0];render();toast('Question removed',()=>{A.d.asg.qs.splice(+i,0,q);render()})};
ACT.qDup=i=>{const q=clone(A.d.asg.qs[+i]);q.id=nid();A.d.asg.qs.splice(+i+1,0,q);render()};
ACT.qMove=v=>{const[i,d]=v.split('|').map(Number),a=A.d.asg.qs,j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];render()};
ACT.qImgDel=i=>{A.d.asg.qs[+i].img='';render()};
document.addEventListener('change',async e=>{const t=e.target;
  if(t.dataset?.qimg!=null&&t.files?.[0]){const i=+t.dataset.qimg;try{toast('Uploading…');const r=await A.assets.upload(t.files[0]);A.d.asg.qs[i].img=r.id;render();toast('Image added')}catch(err){toast(err?.message||'Couldn’t upload the image')}return}
  if(t.dataset?.asgc&&A.d.asg){const s=new Set(A.d.asg.cids||[]);t.checked?s.add(t.dataset.asgc):s.delete(t.dataset.asgc);A.d.asg.cids=[...s];render();return}
  if(t.dataset?.asgs&&A.d.asg){const s=new Set(A.d.asg.sids||[]);t.checked?s.add(t.dataset.asgs):s.delete(t.dataset.asgs);A.d.asg.sids=[...s];render()}});
ACT.asgFile=i=>{A.d.asg.files.splice(+i,1);render()};
async function storeAsg(a,msg){const prev=A.assignments[a.id];delete a._new;a.max=+a.max||0;a.grades=prev?.grades||a.grades||{};a.qs=(a.qs||[]).map(q=>({...q,lines:+q.lines||0,pts:q.pts===''?'':+q.pts}));a.updated=Date.now();
  await put('assignments/'+a.id,a);A.assignments[a.id]=a;A.d.asg=clone(a);new Set([...asgSids(a),...(prev?asgSids(prev):[])]).forEach(queuePortal);toast(msg);render()}
const asgOK=a=>{a.title=(a.title||'').trim();if(!a.title){toast('Give the assignment a title');return false}return true};
ACT.asgSave=async()=>{const a=clone(A.d.asg);if(!asgOK(a))return;try{await storeAsg(a,isDraft(a)?'Draft saved: students don’t see it yet':'Saved')}catch(e){toast('Couldn’t save')}};
ACT.asgPublish=async()=>{const a=clone(A.d.asg);if(!asgOK(a))return;if(!asgSids(a).length){toast('Choose a class or at least one student');return}if(!(a.qs||[]).some(q=>q.prompt?.trim())&&!a.instr?.trim()){toast('Add instructions or at least one question');return}
  const upd=a.status==='published';a.status='published';a.pubAt=a.pubAt||Date.now();a.ver=(+a.ver||0)+1;
  try{await storeAsg(a,upd?`Version ${a.ver} published: students get the updated worksheet`:`Published to ${asgSids(a).length} student${asgSids(a).length>1?'s':''}`);A.sel.atab='students';render()}catch(e){toast('Couldn’t publish')}};
ACT.asgDup=()=>{const a=clone(A.d.asg),id=nid();Object.assign(a,{id,title:(a.title||'Assignment')+' (copy)',status:'draft',ver:0,pubAt:0,grades:{},created:Date.now(),_new:true});a.qs=(a.qs||[]).map(q=>({...q,id:nid()}));A.d.asg=a;go('assignment',{aid:id});toast('Copy created as a draft: save it to keep it')};
ACT.asgDel=async()=>{const a=A.assignments[A.sel.aid];if(!a)return;const hasWork=asgSids(a).some(s=>{const c=copyOf(a,s);return c.s?.attempts?.length||c.f?.rounds?.length});if(hasWork&&!confirm('Students have handed in work for this assignment. Their files and your corrections stay stored, but the assignment disappears from their portal. Delete it?'))return;
  try{await del('assignments/'+a.id);delete A.assignments[a.id];asgSids(a).forEach(queuePortal);A.d.asg=null;go('assignments');toast('Assignment deleted',async()=>{await put('assignments/'+a.id,a);A.assignments[a.id]=a;asgSids(a).forEach(queuePortal)})}catch(e){toast('Couldn’t delete')}};

function asgStudents(a){
  const rows=asgSids(a).map(s=>copyOf(a,s));
  return`<div class="card" style="padding:8px 12px"><div class="scroll"><table class="stack"><thead><tr><th>Student</th><th>Status</th><th>Last activity</th><th></th></tr></thead><tbody>${rows.map(c=>{const r=A.roster[c.sid],la=c.s?.attempts?.slice(-1)[0],lr=c.f?.rounds?.slice(-1)[0];return`<tr><td><div class="row" style="flex-wrap:nowrap;gap:10px">${avatar(r,'sm')}<b>${esc(r.name)}</b></div></td><td>${astPill(c.st)}${c.s?.attempts?.length>1?` <span class="muted small">${c.s.attempts.length} attempts</span>`:''}${!r.uid?' <span class="muted small">account not linked</span>':''}</td><td class="small">${la?'Handed in '+esc(fmtDT(la.at)):c.old.text?'Typed answer (old format)':c.s?.started?'Opened '+ago(c.s.started):'—'}${lr?'<br>Corrected '+esc(fmtDT(lr.at)):''}</td><td><div class="row end" style="flex-wrap:nowrap"><button class="sm ghost" data-a="asgPDF" data-v="${esc(c.sid)}" aria-label="Download ${esc(r.name)}’s worksheet">${ico('dl')} PDF</button>${la||c.old.text?`<button class="sm ${TODO.includes(c.st)?'pri':''}" data-a="go" data-v="review" data-s-aid="${esc(a.id)}" data-s-sid="${esc(c.sid)}">${TODO.includes(c.st)?'Correct':'Open'}</button>`:''}</div></td></tr>`}).join('')||'<tr><td colspan="4" class="muted">No students yet.</td></tr>'}</tbody></table></div></div>`;
}

/* ---------- Submissions & corrections ---------- */
TNAV.splice(TNAV.findIndex(x=>x[0]==='assignments')+1,0,['submissions','Submissions & corrections','inbox',()=>{const n=pendingSubs().length;if(A.d.lastPend!=null&&n>A.d.lastPend)toast('New work handed in: open Submissions & corrections');if(ready('subs','assignments'))A.d.lastPend=n;return n}]);
{const x=TNAV.find(x=>x[0]==='assignments');if(x)x[3]=0}
TV.submissions=()=>{
  if(!ready('assignments','roster'))return head('Submissions & corrections')+loading();
  const f=A.sel.sbf||'todo',rows=[];Object.values(A.assignments).forEach(a=>{if(!a||isDraft(a))return;asgSids(a).forEach(s=>{const c=copyOf(a,s);if(c.st==='new'||c.st==='progress')return;rows.push({a,...c,at:Math.max(c.s?.attempts?.slice(-1)[0]?.at||0,c.f?.rounds?.slice(-1)[0]?.at||0)})})});
  const list=rows.filter(x=>f==='all'||(f==='todo'?TODO.includes(x.st):f==='returned'?x.st==='returned':x.st==='graded')).sort((x,y)=>f==='todo'?x.at-y.at:y.at-x.at);
  return head('Submissions & corrections','Open a student’s work, mark the mistakes with corrections and explanations, then return it for corrections or mark it complete. Every version is kept.')+
  `<div class="tabs" style="margin-bottom:14px">${[['todo','To correct'],['returned','Returned'],['graded','Completed'],['all','All']].map(([k,n])=>`<button aria-pressed="${f===k}" data-a="sbf" data-v="${k}">${n}${k==='todo'&&pendingSubs().length?` (${pendingSubs().length})`:''}</button>`).join('')}</div>`+
  (list.length?`<div class="card" style="padding:8px 12px"><div class="list">${list.map(x=>{const r=A.roster[x.sid];return`<div class="li">${avatar(r)}<div class="tx"><b>${esc(x.a.title)}</b><span>${esc(dispName(r))} · ${x.at?esc(fmtDT(x.at)):'typed answer'}${x.s?.attempts?.length>1?` · attempt ${x.s.attempts.length}`:''}</span></div>${astPill(x.st)}<button class="sm ${TODO.includes(x.st)?'pri':''}" data-a="go" data-v="review" data-s-aid="${esc(x.a.id)}" data-s-sid="${esc(x.sid)}">${TODO.includes(x.st)?'Correct':'Open'}</button></div>`}).join('')}</div></div>`:`<div class="empty"><h3>${f==='todo'?'Nothing to correct':'Nothing here yet'}</h3><p>${f==='todo'?'New submissions appear here, and on your dashboard, as soon as a student hands in work.':'Work moves here as you correct it.'}</p></div>`);
};
ACT.sbf=v=>{A.sel.sbf=v;render()};
const fileView=(f,big)=>{const u=blob(f.id),img=/^image\//.test(f.type||'')||/\.(png|jpe?g|gif|webp)$/i.test(f.name||'');return img?`<img class="docimg" src="${u}" alt="${esc(f.name||'Uploaded image')}">`:/pdf/i.test(f.type||f.name||'')?`<iframe class="docfr${big?' big':''}" src="${u}" title="${esc(f.name||'Document')}"></iframe>`:`<iframe class="docfr txt" src="${u}" title="${esc(f.name||'Document')}"></iframe>`};
TV.review=()=>{
  const a=A.assignments[A.sel.aid],sid=A.sel.sid,r=A.roster[sid];if(!a||!r)return crumb('submissions','Submissions & corrections')+(ready('assignments')?'<div class="empty"><h3>Not found</h3></div>':loading());
  if(A.sel.revKey!==a.id+sid){A.sel.revKey=a.id+sid;delete A.sel.att}const c=copyOf(a,sid),at=c.s?.attempts||[],rd=c.f?.rounds||[],ai=Math.min(+(A.sel.att??at.length-1),at.length-1),cur=at[ai];
  if(c.uid&&(c.st==='submitted'||c.st==='resubmitted')&&!A.d.revMark?.[a.id+sid]){A.d.revMark={...(A.d.revMark||{}),[a.id+sid]:1};markReview(a,c)}
  const key=a.id+'|'+sid;if(A.d.corr?.key!==key){const lr=rd[rd.length-1];A.d.corr={key,corr:[{q:'',ans:'',fix:'',why:''}],notes:'',general:'',grade:lr?.grade??'',files:[]}}
  const d=A.d.corr,qs=a.qs||[];
  return crumb('submissions','Submissions & corrections')+`<div class="ph"><div><h1>${esc(a.title)}</h1><p>${esc(dispName(r))} · ${astPill(c.st)}${a.due?' · due '+esc(fmtShort(a.due)):''}</p></div><div class="row"><button data-a="asgPDF" data-v="${esc(sid)}">${ico('dl')} Their worksheet</button></div></div>
  <div class="grid rev"><div class="grid" style="align-content:start">
   <div class="card"><div class="hd"><h3>Submitted work</h3>${at.length>1?`<div class="tabs">${at.map((x,i)=>`<button aria-pressed="${i===ai}" data-a="revAtt" data-v="${i}">${i?'Resubmission '+i:'Original'}</button>`).join('')}</div>`:''}</div>
    ${cur?`<p class="muted small">Handed in ${esc(fmtDT(cur.at))}${cur.files?.length?` · ${cur.files.length} file${cur.files.length>1?'s':''}`:''}</p>${(cur.files||[]).map(f=>`<div class="doc"><div class="row sp"><b class="small">${esc(f.name||'File')}</b><a class="btn sm ghost" href="${blob(f.id)}" target="_blank" rel="noopener">${ico('open')} Open full size</a></div>${fileView(f,1)}</div>`).join('')}${cur.text?`<h4 style="margin:12px 0 6px">Written answer / note</h4><div class="note" style="white-space:pre-wrap">${esc(cur.text)}</div>`:''}`:c.old.text?`<p class="muted small">Typed answer (handed in before uploads were added)</p><div class="note" style="white-space:pre-wrap">${esc(c.old.text)}</div>`:'<p class="muted">Nothing handed in yet.</p>'}</div>
   ${rd.length?`<div class="card"><h3>Earlier corrections</h3>${rd.map((x,i)=>roundHTML(x,i,a,true)).reverse().join('')}</div>`:''}
  </div>
  <div class="card cpanel" style="align-self:start"><h3>Corrections</h3><p class="muted small">One row per mistake: what they wrote, the correct version and why. Students see all of this.</p>
   <div class="corrl">${d.corr.map((x,i)=>`<div class="cr"><div class="row sp"><span class="small muted">Mistake ${i+1}</span><button class="icon ghost sm" aria-label="Remove mistake ${i+1}" data-a="corrDel" data-v="${i}">${ico('x')}</button></div><div class="fg">${fld('Question',sel('corr.corr.'+i+'.q',[['','General']].concat(qs.map((q,j)=>[String(j+1),'Q'+(j+1)+(q.prompt?': '+q.prompt.slice(0,40):'')]))))}${fld('They wrote',inp('corr.corr.'+i+'.ans',{ph:'Yo soy cansado'}))}${fld('Correct answer',inp('corr.corr.'+i+'.fix',{ph:'Estoy cansado'}))}${fld('Explanation',inp('corr.corr.'+i+'.why',{ph:'Feelings use estar'}),'full')}</div></div>`).join('')}</div>
   <button class="sm" data-a="corrAdd">${ico('plus')} Add a mistake</button>
   ${fld('Annotations <small>(comments on specific parts, e.g. “Q3 line 2: …”)</small>',area('corr.notes',{rows:3}))}
   ${fld('General feedback',area('corr.general',{rows:4,ph:'What went well, what to focus on next'}))}
   <div class="row" style="gap:16px">${fld('Grade <small>(optional)</small>',`<input type="number" min="0" data-b="corr.grade" id="corr-grade" value="${esc(d.grade)}" style="width:110px">`,'inl')}${a.max?`<span class="muted">out of ${a.max}</span>`:''}</div>
   <h4 style="margin:14px 0 6px">Corrected document <small class="muted">(optional: your marked-up PDF or photo)</small></h4>${filesList(d.files,'corrFile')}${A.assets?`<label class="btn sm">${ico('up')} Upload corrected file<input type="file" class="sr" id="corr-up" accept="application/pdf,image/*"></label>`:''}
   <p class="muted small" style="margin-top:12px">A corrections PDF is also generated automatically for the student.</p>
   <div class="row end" style="margin-top:12px"><button data-a="corrSend" data-v="return"${at.length||c.old.text?'':' disabled'}>${ico('redo')} Return for corrections</button><button class="pri" data-a="corrSend" data-v="final"${at.length||c.old.text?'':' disabled'}>${ico('ok')} Mark completed</button></div></div></div>`;
};
ACT.revAtt=v=>{A.sel.att=+v;render()};
ACT.corrAdd=()=>{A.d.corr.corr.push({q:'',ans:'',fix:'',why:''});render()};
ACT.corrDel=i=>{A.d.corr.corr.splice(+i,1);if(!A.d.corr.corr.length)A.d.corr.corr.push({q:'',ans:'',fix:'',why:''});render()};
ACT.corrFile=i=>{A.d.corr.files.splice(+i,1);render()};
document.addEventListener('change',async e=>{if(e.target.id!=='corr-up'||!e.target.files[0])return;const f=e.target.files[0];try{toast('Uploading…');const r=await A.assets.upload(f);A.d.corr.files.push({id:r.id,name:f.name,type:f.type,size:f.size});render();toast('File added')}catch(err){toast(err?.message||'Couldn’t upload')}});
async function markReview(a,c){const fb=clone(A.feedback[c.uid]||{items:{}});fb.items=fb.items||{};fb.items[a.id]={rounds:[],...(fb.items[a.id]||{}),reviewAt:Date.now()};try{await put('feedback/'+c.uid,fb);A.feedback[c.uid]=fb}catch(e){}}
ACT.corrSend=async v=>{
  const a=A.assignments[A.sel.aid],sid=A.sel.sid,c=copyOf(a,sid),d=A.d.corr;if(!c.uid){toast('This student’s account isn’t linked');return}
  const corr=d.corr.filter(x=>x.ans||x.fix||x.why).map(x=>({q:x.q||'',ans:x.ans||'',fix:x.fix||'',why:x.why||''}));
  if(!corr.length&&!d.general.trim()&&!d.notes.trim()&&v==='return'){toast('Add at least one correction or some feedback');return}
  const round={at:Date.now(),attempt:(c.s?.attempts?.length||1),corr,notes:d.notes.trim(),general:d.general.trim(),grade:d.grade===''?null:+d.grade,max:+a.max||0,files:d.files,final:v==='final'};
  const fb=clone(A.feedback[c.uid]||{items:{}});fb.items=fb.items||{};const it=fb.items[a.id]||{rounds:[]};it.rounds=[...(it.rounds||[]),round];fb.items[a.id]=it;
  try{await put('feedback/'+c.uid,fb);A.feedback[c.uid]=fb;
    if(round.final&&round.grade!=null){const x=clone(a);x.grades={...(x.grades||{}),[sid]:{score:round.grade,fb:round.general,at:round.at}};await put('assignments/'+x.id,x);A.assignments[x.id]=x;queuePortal(sid)}
    A.d.corr=null;toast(v==='final'?`Marked completed: ${sName(sid)} can see your feedback`:`Returned to ${sName(sid)} for corrections`);go('submissions')}catch(e){toast('Couldn’t send the corrections')}
};
/* one round of corrections, for both portals */
function roundHTML(x,i,a,small){return`<div class="round"><div class="row sp"><b>${x.final?'Final feedback':'Returned for corrections'} ${i>0?'· round '+(i+1):''}</b><span class="muted small">${esc(fmtDT(x.at))}</span></div>${x.grade!=null?`<p class="grade">${esc(x.grade)}${x.max?`<small>/${x.max}</small>`:''}</p>`:''}${(x.corr||[]).length?`<div class="scroll"><table class="stack corrt"><thead><tr><th>Q</th><th>You wrote</th><th>Correct</th><th>Why</th></tr></thead><tbody>${x.corr.map(k=>`<tr><td>${esc(k.q||'—')}</td><td><s>${esc(k.ans)}</s></td><td><b>${esc(k.fix)}</b></td><td>${esc(k.why)}</td></tr>`).join('')}</tbody></table></div>`:''}${x.notes?`<p class="small muted" style="margin-top:8px">Annotations</p><p style="white-space:pre-wrap">${esc(x.notes)}</p>`:''}${x.general?`<p class="small muted" style="margin-top:8px">Feedback</p><p style="white-space:pre-wrap">${esc(x.general)}</p>`:''}<div class="row" style="margin-top:10px">${(x.files||[]).map(f=>`<a class="btn sm" href="${blob(f.id)}" target="_blank" rel="noopener">${ico('open')} ${esc(f.name||'Corrected file')}</a>`).join('')}<button class="sm" data-a="corrPDF" data-v="${esc(a.id)}|${i}${small?'|'+esc(A.sel.sid):''}">${ico('dl')} Corrections PDF</button></div></div>`}

/* ---------- PDF: worksheet and corrections ---------- */
async function jsPDFReady(){if(!window.jspdf)await new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
const pdfQuit=e=>/declin|cancel|abort|denied|refus/i.test(String(e?.code||'')+String(e?.message||''));
async function savePDF(b,fn){if(!A.dl){toast('Downloads aren’t available in this view');return}try{await A.dl.save({filename:fn,data:b})}catch(e){if(pdfQuit(e))return;await A.dl.save({filename:fn,data:new Uint8Array(await b.arrayBuffer())})}}
const fnSafe=s=>String(s||'worksheet').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,50)||'worksheet';
async function imgData(id){try{const b=await (await fetch(blob(id))).blob();const u=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});const im=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=u});const c=document.createElement('canvas');const sc=Math.min(1,1400/im.naturalWidth);c.width=im.naturalWidth*sc;c.height=im.naturalHeight*sc;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return{u:c.toDataURL('image/jpeg',.85),w:c.width,h:c.height}}catch(e){return null}}
function pdfKit(title){
  const{jsPDF}=window.jspdf,d=new jsPDF({unit:'pt',format:'a4'}),W_=595.28,H=841.89,M=50,CW=W_-2*M;const k={d,W_,H,M,CW,y:0};
  k.cl=s=>String(s||'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/\u2192/g,'->').replace(/\u20ac/g,'EUR').replace(/[^\x0A\x20-\xFF]/g,'');
  k.need=h=>{if(k.y+h>H-M-10){d.addPage();k.y=M}};
  k.para=(t,o={})=>{const s=o.s||11,lh=s*1.4;d.setFont('helvetica',o.b?'bold':o.i?'italic':'normal');d.setFontSize(s);d.setTextColor(...(o.c||[31,26,46]));String(k.cl(t)).split('\n').forEach(pl=>d.splitTextToSize(pl||' ',o.w||CW).forEach(l=>{k.need(lh);d.text(l,o.x||M,k.y+s);k.y+=lh}));k.y+=o.after??4};
  k.lines=n=>{d.setDrawColor(205,200,220);for(let i=0;i<n;i++){k.need(26);d.line(M+18,k.y+22,W_-M,k.y+22);k.y+=26}k.y+=6};
  k.table=t=>{const rows=t.split('\n').map(r=>r.split('|').map(x=>x.trim())).filter(r=>r.some(Boolean));if(!rows.length)return;const nc=Math.max(...rows.map(r=>r.length)),cw=(CW-18)/nc;d.setFontSize(10.5);d.setDrawColor(190,184,210);rows.forEach((r,ri)=>{const hs=r.map(c=>d.splitTextToSize(k.cl(c)||' ',cw-10));const rh=Math.max(...hs.map(h=>h.length))*14+10;k.need(rh);for(let ci=0;ci<nc;ci++){const x=M+18+ci*cw;if(ri===0){d.setFillColor(240,237,250);d.rect(x,k.y,cw,rh,'FD')}else d.rect(x,k.y,cw,rh);d.setFont('helvetica',ri===0?'bold':'normal');d.setTextColor(31,26,46);(hs[ci]||[' ']).forEach((l,li)=>d.text(l,x+5,k.y+15+li*14))}k.y+=rh});k.y+=8};
  k.img=im=>{if(!im)return;let w=Math.min(CW-18,im.w*.75),h=im.h*w/im.w;if(h>320){h=320;w=im.w*h/im.h}k.need(h+8);d.addImage(im.u,'JPEG',M+18,k.y,w,h);k.y+=h+10};
  k.band=(kicker,t)=>{d.setFillColor(42,31,77);d.rect(0,0,W_,96,'F');d.setTextColor(255,210,90);d.setFont('helvetica','bold');d.setFontSize(9.5);d.text(k.cl(kicker),M,36);d.setTextColor(255,255,255);d.setFontSize(20);d.text(d.splitTextToSize(k.cl(t),CW)[0],M,66);k.y=118};
  k.foot=label=>{const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);d.setFont('helvetica','normal');d.setFontSize(9);d.setTextColor(140,130,160);d.text(k.cl(label),M,H-24);d.text(`Page ${i} of ${n}`,W_-M,H-24,{align:'right'})}};
  return k;
}
async function makeWorksheet(a,name){
  await jsPDFReady();const k=pdfKit(),d=k.d,pl=a.place||placeOf(a.key)||{};
  k.band('CUADERNO  -  SPANISH WORKSHEET',a.title||'Worksheet');
  k.para(`Name: ${name||'______________________________'}        Date: ________________`,{s:10.5,c:[90,84,110]});
  if(pl.course||pl.module||pl.lesson)k.para([pl.course,pl.module,pl.lesson].filter(Boolean).join('  >  '),{s:10,c:[104,71,214],after:2});
  if(a.due)k.para('Due: '+fmtLong(a.due),{s:10,c:[90,84,110]});
  if(a.instr){k.y+=6;k.para('Instructions',{b:1,s:12.5,c:[104,71,214],after:2});k.para(a.instr)}
  const imgs={};for(const q of a.qs||[])if(q.img)imgs[q.img]=await imgData(q.img);
  (a.qs||[]).forEach((q,i)=>{k.y+=10;k.need(60);d.setFillColor(104,71,214);d.circle(k.M+8,k.y+7,9,'F');d.setTextColor(255,255,255);d.setFont('helvetica','bold');d.setFontSize(10);d.text(String(i+1),k.M+8,k.y+10.5,{align:'center'});
    k.para((QT[q.type]?.[0]||'')+(q.pts!==''&&q.pts!=null?`  (${q.pts} pt${+q.pts===1?'':'s'})`:''),{s:9,c:[120,112,140],x:k.M+24,w:k.CW-24,after:1});
    k.para(q.prompt||'',{s:11.5,b:1,x:k.M+24,w:k.CW-24});
    if(q.ref){k.y+=2;k.para(q.ref,{s:10.5,i:1,x:k.M+24,w:k.CW-30,c:[60,54,80]})}
    if(q.table)k.table(q.table);if(q.img)k.img(imgs[q.img]);k.lines(+q.lines||0)});
  k.foot(`Cuaderno · ${a.title||''}${name?' · '+name:''}`);return d.output('blob');
}
function makeCorrections(a,name,x,n){
  const k=pdfKit(),d=k.d;k.band('CUADERNO  -  CORRECTIONS',a.title||'Assignment');
  k.para(`${name}  ·  ${x.final?'Final feedback':'Returned for corrections'}${n>0?' (round '+(n+1)+')':''}  ·  ${fmtDT(x.at)}`,{s:10.5,c:[90,84,110]});
  if(x.grade!=null)k.para(`Grade: ${x.grade}${x.max?' / '+x.max:''}`,{b:1,s:14,c:[22,140,100]});
  if((x.corr||[]).length){k.y+=6;k.para('Corrections',{b:1,s:12.5,c:[104,71,214],after:4});x.corr.forEach((c,i)=>{k.need(50);k.para(`${i+1}. ${c.q?'Question '+c.q:'General'}`,{b:1,s:10,c:[120,112,140],after:1});if(c.ans)k.para('You wrote: '+c.ans,{s:11,c:[200,70,60],x:k.M+14,w:k.CW-14,after:1});if(c.fix)k.para('Correct: '+c.fix,{s:11,b:1,c:[22,140,100],x:k.M+14,w:k.CW-14,after:1});if(c.why)k.para(c.why,{s:10.5,x:k.M+14,w:k.CW-14,after:8})})}
  if(x.notes){k.y+=4;k.para('Annotations',{b:1,s:12.5,c:[104,71,214],after:2});k.para(x.notes)}
  if(x.general){k.y+=4;k.para('Feedback from your teacher',{b:1,s:12.5,c:[104,71,214],after:2});k.para(x.general)}
  if(!x.final){k.y+=8;k.para('Next step: fix the mistakes above and hand in your corrected work from your Assignments page.',{s:10.5,i:1,c:[90,84,110]})}
  k.foot(`Cuaderno corrections · ${a.title||''} · ${name}`);return d.output('blob');
}
/* teacher: download a (personalised) worksheet */
ACT.asgPDF=async(sid,btn)=>{const a=A.d.asg&&A.d.asg.id===A.sel.aid?A.d.asg:A.assignments[A.sel.aid];if(!a)return;const old=btn.innerHTML;btn.disabled=true;btn.textContent='Making PDF…';
  try{const nm=sid?dispName(A.roster[sid]):'';const b=await makeWorksheet(a,nm);await savePDF(b,fnSafe(a.title)+(nm?'-'+fnSafe(nm):'')+'.pdf')}catch(e){console.error(e);toast('Couldn’t make the PDF this time')}btn.disabled=false;btn.innerHTML=old};
ACT.corrPDF=async(v,btn)=>{const[aid,i,sid]=v.split('|');let a,x,name;
  if(T()&&sid){a=A.assignments[aid];const c=copyOf(a,sid);x=c.f?.rounds?.[+i];name=dispName(A.roster[sid])}else{a=(P()?.assignments||[]).find(z=>z.id===aid);x=MF()?.items?.[aid]?.rounds?.[+i];name=W().profile?.display||P()?.name||''}
  if(!a||!x)return;const old=btn.innerHTML;btn.disabled=true;try{await jsPDFReady();await savePDF(makeCorrections(a,name,x,+i),fnSafe(a.title)+'-corrections.pdf')}catch(e){toast('Couldn’t make the PDF this time')}btn.disabled=false;btn.innerHTML=old};
/* preview: the same layout as the PDF, drawn in the page */
function sheetHTML(a,name){const pl=a.place||placeOf(a.key)||{};return`<div class="sheet"><div class="sb"><small>CUADERNO · SPANISH WORKSHEET</small><b>${esc(a.title||'Worksheet')}</b></div><div class="sbody"><p class="small muted">Name: ${name?`<b>${esc(name)}</b>`:'______________________'} &nbsp; Date: ____________</p>${pl.course||pl.lesson?`<p class="small" style="color:var(--iris)">${esc([pl.course,pl.module,pl.lesson].filter(Boolean).join(' › '))}</p>`:''}${a.due?`<p class="small muted">Due: ${esc(fmtLong(a.due))}</p>`:''}${a.instr?`<h4>Instructions</h4><p style="white-space:pre-wrap">${esc(a.instr)}</p>`:''}
  ${(a.qs||[]).map((q,i)=>`<div class="sq"><span class="qn">${i+1}</span><div><small class="muted">${esc(QT[q.type]?.[0]||'')}${q.pts!==''&&q.pts!=null?` · ${esc(q.pts)} pts`:''}</small><p><b style="white-space:pre-wrap">${esc(q.prompt||'')}</b></p>${q.ref?`<p class="sref">${esc(q.ref)}</p>`:''}${q.table?`<table class="stbl">${q.table.split('\n').filter(x=>x.trim()).map((r,ri)=>`<tr>${r.split('|').map(c=>ri?`<td>${esc(c.trim())}</td>`:`<th>${esc(c.trim())}</th>`).join('')}</tr>`).join('')}</table>`:''}${q.img?`<img src="${blob(q.img)}" alt="" class="simg">`:''}${'<i class="ln"></i>'.repeat(Math.min(+q.lines||0,30))}</div></div>`).join('')}</div></div>`}
ACT.asgPreview=()=>{const a=A.d.asg;modal(`<div class="dh"><h2>Worksheet preview</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd" style="background:var(--soft)">${sheetHTML(a,'')}</div><div class="df"><span class="muted small" style="flex:1">The PDF is A4 with page numbers. Each student’s copy has their name on it.</span><button data-a="close">Close</button><button class="pri" data-a="asgPDF" data-v="">${ico('dl')} Download PDF</button></div>`,'wide')};

/* ======================= STUDENT PORTAL ======================= */
const SV={};
const SNAV=[["home","Home","home",0,"lav"],["courses","Your path","map",0,"blue"],["practice","Practice","bolt",0,"sun"],["vocab","Words","words",0,"green"],["lessons","My lessons","cal",0,"lav"],["assignments","Assignments","check",()=>{const p=P();return p?(p.assignments||[]).filter(a=>!W().subs?.[a.id]).length:0},"coral"],["progress","Progress","trophy",0,"green"],["messages","Messages","chat",()=>{if(A.preview)return 0;const m=A.mymsgs?.items||[],l=m[m.length-1];return l&&!(A.ui.sread>=l.at)?1:0},"blue"]];
const doneKeys=p=>Object.keys(p?.unlocked||{});
const canWrite=()=>!A.preview&&A.role==='student';
function gate(){
  if(A.preview)return null;
  if(!A.L.portal)return`<div class="empty"><p>${A.slow?'Still connecting… check your connection.':'Opening your portal…'}</p></div>`;
  if(A.portal)return null;
  return`<div class="hero" style="grid-template-columns:minmax(0,1fr)"><div><h1>¡Bienvenido!</h1><p>Your teacher hasn’t connected your account to a class yet. Let them know you’re here: they’ll see your name and open your portal.</p><div class="row" style="margin-top:16px">${A.myjoin?`<span class="pill ok">${ico('ok')} Request sent ${ago(A.myjoin.at)}. Your portal opens as soon as your teacher confirms.</span>`:`<button class="pri" data-a="join">Let my teacher know I’m here</button>`}</div></div></div>`;
}
ACT.join=async()=>{try{await put('joins/'+A.uid,{at:Date.now()});toast('Your teacher has been told');render()}catch(e){toast('Couldn’t send it. '+noPerm)}};
const g=fn=>()=>gate()||fn();

/* ---------- dashboard ---------- */
const MOTTO=['Un poco cada día: a little every day adds up.','Mistakes mean you’re trying. ¡Sigue así!','Every word you practise today is yours for good.','Small steps, real progress. ¡Vamos!'];
/* the hero picture: a sunny Spanish hill town at golden hour, light from the upper left */
function heroArt(){return`<svg viewBox="0 0 1200 420" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
<defs><linearGradient id="hsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3ff0"/><stop offset="1" stop-color="#7d62ff"/></linearGradient></defs>
<rect width="1200" height="420" fill="url(#hsky)"/>
<circle cx="905" cy="118" r="120" fill="#ffc22e" opacity=".14"/><circle cx="905" cy="118" r="66" fill="#ffc22e"/><path d="M845 140a66 66 0 0 0 126 0z" fill="#f5a800" opacity=".5"/>
<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M690 92q9-9 18 0q9-9 18 0"/><path d="M742 64q7-7 14 0q7-7 14 0"/></g>
<path d="M480 420V300q120-70 250-40t250-30q110-30 220 10v180z" fill="#8f7bff" opacity=".75"/>
<path d="M560 420V330q140-50 300-24t340-30v144z" fill="#4a2fd6"/>
<g><rect x="706" y="262" width="120" height="158" fill="#fff"/><rect x="796" y="262" width="30" height="158" fill="#e6e0ff"/><path d="M694 266l72-46 72 46z" fill="#ff6b5e"/><path d="M766 220l72 46h-30z" fill="#d9483c"/>
<path d="M728 300a12 12 0 0 1 24 0v26h-24zM772 300a12 12 0 0 1 24 0v26h-24z" fill="#2b8cf0"/><path d="M750 420v-46a16 16 0 0 1 32 0v46z" fill="#3a22b8"/><rect x="724" y="326" width="32" height="6" fill="#16b47f"/></g>
<g><rect x="852" y="172" width="78" height="248" fill="#fff"/><rect x="906" y="172" width="24" height="248" fill="#e6e0ff"/><path d="M846 176q45-62 90 0z" fill="#ff6b5e"/><path d="M891 114v-22M883 102h16" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
<path d="M872 238a19 19 0 0 1 38 0v34h-38z" fill="#3a22b8"/><circle cx="891" cy="258" r="9" fill="#ffc22e"/><rect x="852" y="286" width="78" height="7" fill="#e6e0ff"/><path d="M880 336a11 11 0 0 1 22 0v24h-22z" fill="#2b8cf0"/></g>
<g><rect x="950" y="236" width="150" height="184" fill="#fff"/><rect x="1068" y="236" width="32" height="184" fill="#e6e0ff"/><rect x="942" y="228" width="166" height="12" rx="3" fill="#ff6b5e"/>
<rect x="972" y="268" width="26" height="32" rx="3" fill="#2b8cf0"/><rect x="1020" y="268" width="26" height="32" rx="3" fill="#2b8cf0"/><rect x="964" y="268" width="8" height="32" fill="#16b47f"/><rect x="998" y="268" width="8" height="32" fill="#16b47f"/>
<rect x="972" y="330" width="26" height="32" rx="3" fill="#2b8cf0"/><path d="M1016 420v-52h40v52z" fill="#3a22b8"/><path d="M962 312h52" stroke="#e6e0ff" stroke-width="6"/></g>
<g><rect x="1110" y="290" width="110" height="130" fill="#fff"/><path d="M1100 294l60-38 60 38z" fill="#ff6b5e"/><rect x="1132" y="322" width="24" height="28" rx="3" fill="#2b8cf0"/></g>
<path d="M560 420q160-46 330-26t330-6v32z" fill="#2d1a9a"/>
<g fill="#16b47f"><ellipse cx="650" cy="356" rx="13" ry="46"/><ellipse cx="676" cy="368" rx="10" ry="36"/></g><g fill="#0e8c62"><path d="M650 310a13 46 0 0 1 13 46h-13z"/><path d="M676 332a10 36 0 0 1 10 36h-10z"/></g>
<g><circle cx="1188" cy="380" r="34" fill="#16b47f"/><circle cx="1176" cy="372" r="5" fill="#ffc22e"/><circle cx="1196" cy="390" r="5" fill="#ffc22e"/><circle cx="1188" cy="364" r="4" fill="#ffc22e"/></g>
</svg>`}
SV.home=g(()=>{
  const p=P(),w=W(),words=wordsFor(p),done=doneKeys(p),name=(W()?.profile?.display||(p.name||'').split(' ')[0]);
  const goal=A.ui.goal||50,todayXP=w.days?.[today()]||0,gp=Math.min(100,pct(todayXP,goal));
  const nextL=(p.lessons||[]).find(l=>l.status==='scheduled'&&l.date>=today()),asg=(p.assignments||[]).filter(a=>["new","progress","returned"].includes(stOf(a))),hist=(w.hist||[]).slice(-4).reverse();
  const latest=done.slice().sort((a,b)=>(p.unlocked[b].at||0)-(p.unlocked[a].at||0));
  const weak=Object.values(w.words||{}).filter(v=>v.n>v.ok).length,learnt=words.filter(x=>{const s=w.words?.[x.k];return s&&s.ok>=1}).length;
  const cont=asg[0]?{t:'Finish your assignment',s:asg[0].title,attr:`data-a="go" data-v="assignment" data-s-aid="${esc(asg[0].id)}"`}:latest[0]?{t:'Start today’s workout',s:titleOf(latest[0],p),attr:`data-a="practise" data-v="${esc(latest[0])}"`}:{t:'See your course',s:'Your first lesson is coming up',attr:'data-a="go" data-v="courses"'};
  const lv=p.level||'A0';
  return`<section class="hero"><div class="art">${heroArt()}</div><div class="say"><div class="who">${avatar(p,'lg')}<span class="lvl"><b>${esc(lv)}</b>${lv==="A0"?"Absolute beginner":"Your level"}</span></div><h1>¡Hola, ${esc(name||'amigo')}!</h1><p>${esc(p.welcome||MOTTO[new Date().getDate()%MOTTO.length])}</p><div class="row"><button class="pri" ${cont.attr}>${ico('play')} ${esc(cont.t)}</button></div><p class="small" style="opacity:.85">${esc(cont.s)}</p></div></section>
  <div class="grid g4" style="margin-top:22px">
   <div class="tile c-coral"><span class="k">${ico('flame')} Day streak</span><b>${streakOf(w)}</b><span class="small">${streakOf(w)?'Keep it going today':'Practise today to start one'}</span></div>
   <div class="tile c-sun"><span class="k">${ico('star')} Total XP</span><b>${xpOf(w)}</b><span class="small">${todayXP} earned today</span></div>
   <div class="tile c-green"><span class="k">${ico('ok')} Lessons done</span><b>${done.length}</b><span class="small">${esc(nextL?'Next: '+fmtShort(nextL.date):'Next one not booked yet')}</span></div>
   <div class="tile c-blue"><span class="k">${ico('words')} Words learnt</span><b>${learnt}<span style="font-size:18px;color:var(--mut)"> / ${words.length}</span></b><span class="small">${weak?weak+' to revise':'Nothing to revise'}</span></div></div>
  <div class="grid main2" style="margin-top:22px"><div class="grid" style="align-content:start">
   <div class="card"><div class="goal"><div class="ring" style="--p:${gp}"><b>${todayXP}<small>of ${goal} XP</small></b></div><div style="flex:1"><h2>${gp>=100?'Daily goal reached. ¡Olé!':'Today’s goal'}</h2><p class="muted" style="margin:6px 0 12px">${gp>=100?'Anything more today is a bonus.':`${goal-todayXP} XP to go. A workout takes about five minutes.`}</p><div class="row"><span class="small muted" style="font-weight:600">Goal</span>${[20,50,100].map(v=>`<button class="sm${v===goal?' sec':''}" data-a="goal" data-v="${v}" aria-pressed="${v===goal}">${v} XP</button>`).join('')}</div></div></div></div>
   <div><h2 style="margin:6px 0 14px">Jump back in</h2><div class="grid g2" style="gap:16px">
    ${[[latest[0]?'practise':'go',latest[0]||'courses','bolt','Lesson workout',latest[0]?titleOf(latest[0],p):'After your first lesson','c-lav',!!latest[0]],['practise','game:speed','timer','Speed round','60 seconds, as many as you can','c-coral',words.length>=4],['startVocab','','tiles','Flashcards',`${words.length} words`,'c-green',words.length>0],['practise','game:build','grid','Sentence builder','Put the words in order','c-blue',phrasesFor(p).length>0]].map(([a,v,i,n,s,c,on])=>`<button class="big-btn ${c}" data-a="${a}" data-v="${esc(v)}"${on?'':' disabled'}><span class="ic">${ico(i)}</span><span><b>${n}</b><small>${esc(s)}</small></span><span class="go">${ico('chev')}</span></button>`).join('')}</div></div>
   ${latest.length?`<div class="card"><div class="hd"><h3>Recommended revision</h3><button class="ghost sm" data-a="go" data-v="courses">All lessons</button></div><div class="list">${latest.slice(0,3).map(k=>`<div class="li"><span class="logo" style="background:var(--mintS);width:40px;height:40px;border-radius:12px">${ico('open')}</span><div class="tx"><b>${esc(titleOf(k,p))}</b><span>Learnt ${esc(ago(p.unlocked[k].at))}</span></div><button class="sm" data-a="practise" data-v="${esc(k)}">${ico('play')} Practise</button></div>`).join('')}</div></div>`:''}
  </div><div class="grid" style="align-content:start">
   <div class="card c-blue" style="border:0"><div class="row" style="gap:10px;margin-bottom:8px"><span class="logo" style="background:var(--skyS);width:38px;height:38px;border-radius:12px">${ico('cal')}</span><h3>Next tutoring session</h3></div>${nextL?`<p style="font:600 21px var(--round);color:var(--ink)">${esc(nextL.title)}</p><p class="small" style="color:var(--ink);opacity:.8">${esc(fmtLong(nextL.date))}${nextL.time?' at '+esc(nextL.time):''}</p>`:'<p class="small" style="color:var(--ink);opacity:.8">Nothing booked yet. Your teacher will add it here.</p>'}</div>
   <div class="card"><div class="hd"><h3>Assignments</h3><button class="ghost sm" data-a="go" data-v="assignments">See all</button></div>${asg.length?`<div class="list">${asg.slice(0,3).map(a=>`<div class="li"><div class="tx"><b>${esc(a.title)}</b><span>${a.due?(a.due<today()?'Overdue · ':'Due ')+esc(fmtShort(a.due)):'No due date'}</span></div><button class="sm" data-a="go" data-v="assignment" data-s-aid="${esc(a.id)}">Open</button></div>`).join('')}</div>`:'<p class="muted small">Nothing to hand in. ¡Genial!</p>'}</div>
   <div class="card"><h3>Recent practice</h3>${hist.length?`<div class="list">${hist.map(h=>`<div class="li"><div class="tx"><b>${esc(h.title)}</b><span>${h.ok}/${h.n} correct · ${ago(h.at)}</span></div><span class="xp">+${h.xp}</span></div>`).join('')}</div>`:'<p class="muted small">Your workouts and games show up here.</p>'}</div>
  </div></div>`;
});
ACT.goal=v=>{A.ui.goal=+v;saveUI();render()};

/* ---------- courses: a map of lesson stops ---------- */
const ZIG=[0,64,100,64,0,-64,-100,-64];
SV.courses=g(()=>{
  const p=P(),cs=p.courses||[],w=W(),ts=topicsOf(p),pg=Object.fromEntries(ts.map(t=>[t.key,topicProgress(w,t.key)])),gr=[...new Map(ts.flatMap(t=>t.grammar).map(g=>[g.n,g])).values()],nw=new Set(ts.flatMap(t=>t.words.map(x=>x.k))).size,c4=s=>ts.filter(t=>pg[t.key].st===s).length;
  return`<div class="ph"><div><h1>Your path</h1><p>Green stops are lessons you’ve completed with your teacher: tap one to review and practise it. The purple stop is your next session. Your teacher opens the rest, one session at a time.</p></div></div>
  <div class="card" style="margin-bottom:22px"><h3>What you’ve learnt so far</h3><div class="tstats"><div><b>${ts.length}</b><span>Topics taught</span></div><div><b>${nw}</b><span>Words</span></div><div><b>${gr.length}</b><span>Grammar points</span></div><div><b>${c4('mastered')}</b><span>Understanding shown</span></div><div><b>${c4('revise')}</b><span>Need revision</span></div></div>${gr.length?`<div class="row" style="margin-top:12px;gap:6px">${gr.map(g=>`<span class="pill">${esc(g.n)}</span>`).join('')}</div>`:''}<div class="row" style="margin-top:14px"><button class="sec" data-a="go" data-v="practice">${ico('bolt')} Practise what you’ve learnt</button></div></div>`+cs.map(c=>{const its=c.modules.flatMap(m=>m.items),d=its.filter(i=>i.state==='done').length;
   return`<div class="card" style="margin-bottom:8px"><div class="row sp" style="flex-wrap:nowrap;gap:16px"><div><span class="pill lv">${esc(c.level||'')}</span><h2 style="margin-top:10px">${esc(c.title)}</h2>${c.desc?`<p class="muted" style="margin-top:6px;max-width:64ch">${esc(c.desc)}</p>`:''}</div><div class="ring" style="--p:${pct(d,its.length)};--c:var(--mintS)"><b>${pct(d,its.length)}%</b></div></div><div class="row" style="margin-top:14px;align-items:center"><button class="sec" data-a="workbook" data-v="${esc(c.id)}"${d||its.some(i=>i.state==='current')?'':' disabled'}>${ico('book')} Download workbook</button><span class="muted small">${d||its.some(i=>i.state==='current')?'One chapter for each lesson you’ve reached, with practice and answers. It grows after every session.':'Your workbook starts after your first session.'}</span></div></div>
   <div class="map">${c.modules.map(m=>{const md=m.items.filter(i=>i.state==='done').length;let n=0;
    return`<div class="mban"><div><h3>${esc(m.title)}</h3><span>${md} of ${m.items.length} done</span></div><div class="prog"><span style="width:${pct(md,m.items.length)}%"></span></div></div><div class="stops">${m.items.map(i=>{const f=info(i.key,p),x=ZIG[n++%ZIG.length];
     const act=i.state==='done'?`data-a="go" data-v="unit" data-s-key="${esc(i.key)}"`:`data-a="stopInfo" data-v="${i.state}"`;
     const ps=pg[i.key]?.st;return`<div class="stop ${i.state}" style="--x:${x}">${i.state==='done'&&(ps==='mastered'||ps==='revise')?`<span class="badge ${ps}" title="${STL[ps]}">${ico(ps==='mastered'?'crown':'redo')}</span>`:''}${i.state==='current'?'<span class="tag">Next session</span>':''}<button ${act} aria-label="${esc(f?.title||'Lesson')}: ${i.state==='done'?'completed, open to review':i.state==='current'?'your next session':'locked'}">${ico(i.state==='done'?'ok':i.state==='current'?'star':'lock')}</button><span class="lb">${esc(f?.title||'Lesson')}</span>${i.state==='done'&&ps?`<span class="lb2">${STL[ps]}</span>`:''}</div>`}).join('')}</div>`}).join('')}</div>`}).join('');
});
ACT.stopInfo=v=>toast(v==='current'?'This is your next session. It opens after you’ve had it with your teacher.':'Locked for now. Your teacher opens it when you get there.');
SV.unit=g(()=>{
  const p=P(),k=A.sel.key;if(!p.unlocked?.[k]){return`<div class="empty"><h3>${ico('lock')} This lesson is locked</h3><p>Your teacher unlocks it after your session together.</p><button data-a="go" data-v="courses">My courses</button></div>`}
  const f=info(k,p),u=f.u,files=[...(u?A.files[u.id]?.items||[]:f.files||[])],les=(p.lessons||[]).filter(l=>l.key===k&&l.status==='done');
  return`<div class="crumb"><button class="ghost sm" data-a="go" data-v="courses">${ico('back')} Your path</button></div><div class="hero" style="grid-template-columns:minmax(0,1fr) auto"><div><span class="pill ok">${ico('ok')} Completed</span><h1 style="margin-top:10px">${esc(f.title)}</h1><p>${esc(plain(f.can))}</p></div><div class="row"><button class="pri" data-a="practise" data-v="${esc(k)}">${ico('play')} Practise this lesson</button></div></div>
  ${(()=>{const t=topicsOf(p).find(x=>x.key===k),pr=topicProgress(W(),k);if(!t)return'';return`<div class="card tsel" style="margin-top:18px"><div class="row sp" style="gap:12px"><div><h3>Your progress on this topic</h3><div style="margin-top:8px">${t.held?'<span class="pill">Paused by your teacher</span>':stPill(pr.st)}</div></div>${t.held?'':`<div class="row"><button class="sec" data-a="topicGames" data-v="${esc(k)}">${ico('bolt')} Games for this topic</button></div>`}</div><div class="tstats"><div><b>${pr.acc==null?'–':pr.acc+'%'}</b><span>Accuracy</span></div><div><b>${pr.n}</b><span>Answers</span></div><div><b>${pr.days}</b><span>Days practised</span></div><div><b>${pr.open}</b><span>Open mistakes</span></div></div><p class="small muted" style="margin-top:10px">Covered in your session: ${t.words.length} words${t.grammar.length?' · '+t.grammar.map(x=>esc(x.n)).join(', '):''}</p></div>`})()}
  <div class="grid main2" style="margin-top:18px"><div class="grid" style="align-content:start">
   ${f.ex?.length?`<div class="card"><h2>Key phrases</h2><div class="ex" style="margin-top:12px">${f.ex.map(([es,en])=>`<div><p><b>${esc(es)}</b><span>${esc(en)}</span></p>${A.tts?`<button class="sm icon" data-a="say" data-v="${esc(es)}" aria-label="Listen">${ico('vol')}</button>`:''}</div>`).join('')}</div></div>`:''}
   ${f.notes?.length?`<div class="card"><h2>How it works</h2><ul class="prose" style="margin-top:8px">${f.notes.map(n=>`<li>${u?n:esc(n)}</li>`).join('')}</ul></div>`:''}
   ${f.grammar?`<div class="card"><h2>Grammar</h2><p style="white-space:pre-wrap;margin-top:8px">${esc(f.grammar)}</p></div>`:''}
   ${u?.pit?.length?`<div class="card"><h2>Watch out</h2>${u.pit.map(x=>`<div class="pit">${x}</div>`).join('')}</div>`:''}
  </div><div class="grid" style="align-content:start">
   <div class="card"><h3>Lesson materials</h3><div class="files" style="margin-top:10px">${u?`<div class="fr"><span><b>Lesson handout (PDF)</b><small>Phrases, explanations, words and space for notes</small></span><button class="sm" data-a="pdf" data-v="${esc(k)}">${ico('dl')} Download</button></div>`:''}</div>${filesList(files)}${les.flatMap(l=>l.files||[]).length?filesList(les.flatMap(l=>l.files)):''}</div>
   ${f.vocab?.length?`<div class="card"><h3>Words</h3><div class="list">${f.vocab.slice(0,40).map(w=>`<div class="li"><div class="tx"><b>${esc(w.es)}</b><span>${esc(w.en)}</span></div>${A.tts?`<button class="sm icon ghost" data-a="say" data-v="${esc(w.es)}" aria-label="Listen">${ico('vol')}</button>`:''}</div>`).join('')}</div></div>`:''}
   ${les.map(l=>l.summary?`<div class="card c-sun" style="border:0"><h3>Your teacher’s summary</h3><p style="white-space:pre-wrap;color:var(--ink);margin-top:6px">${esc(l.summary)}</p><p class="small" style="margin-top:6px">${esc(fmtLong(l.date))}</p></div>`:'').join('')}
  </div></div>`;
});

/* ---------- lessons (tutoring history) ---------- */
SV.lessons=g(()=>{
  const p=P(),ls=p.lessons||[],t=today(),up=ls.filter(l=>l.status==='scheduled'&&l.date>=t),past=ls.filter(l=>l.status==='done').reverse();
  const card=l=>`<div class="card"><div class="row sp"><div><span class="pill ${l.status==='done'?'ok':'info'}">${l.status==='done'?'Completed':'Upcoming'}</span><h3 style="margin-top:8px">${esc(l.title)}</h3><p class="muted small">${esc(fmtLong(l.date))}${l.time?' at '+esc(l.time):''}${l.dur?' · '+l.dur+' min':''}</p></div>${l.status==='done'&&l.key&&p.unlocked?.[l.key]?`<button class="sm sec" data-a="go" data-v="unit" data-s-key="${esc(l.key)}">Lesson notes</button>`:''}</div>${l.objectives?`<p style="margin-top:10px"><b>Objectives:</b> ${esc(l.objectives)}</p>`:''}${l.topics?`<p class="small muted" style="margin-top:4px"><b>Topics:</b> ${esc(l.topics)}</p>`:''}${l.summary?`<div class="note" style="margin-top:12px;white-space:pre-wrap"><b>Summary from your teacher</b><br>${esc(l.summary)}</div>`:''}${l.hw?`<p style="margin-top:10px"><b>Homework:</b> ${esc(l.hw)}</p>`:''}${l.vocab?.length?`<p class="small" style="margin-top:10px"><b>New words:</b> ${l.vocab.map(w=>esc(w.es)).join(', ')}</p>`:''}${(l.files||[]).length?`<div style="margin-top:10px">${filesList(l.files)}</div>`:''}</div>`;
  return`<div class="ph"><div><h1>My lessons</h1><p>Your tutoring sessions: what’s coming up, and notes and materials from the ones you’ve had.</p></div></div><h2 style="margin-bottom:12px">Upcoming sessions</h2><div class="grid">${up.map(card).join('')||'<div class="empty"><p>No sessions booked yet.</p></div>'}</div><h2 style="margin:28px 0 12px">Previous sessions</h2><div class="grid">${past.map(card).join('')||'<div class="empty"><p>Your completed lessons appear here, with your teacher’s summary.</p></div>'}</div>`;
});

/* ---------- assignments ---------- */
/* assignments: see 6b-student-lms.js */
ACT.asgPractice=v=>{const a=(P().assignments||[]).find(x=>x.id===A.sel.aid),o=v.startsWith("p:")?{kind:"custom",id:v.slice(2)}:v.startsWith("g:")?{kind:v.slice(2),key:a?.key||""}:{kind:"lesson",key:v.slice(2)};if(o.kind==="talk"){go("talk");return}const q=startQuiz({...o,asg:A.sel.aid});if(!q){toast("This exercise isn’t available yet");return}A.quiz=q;go("quiz")};

/* ---------- vocabulary ---------- */
SV.vocab=g(()=>{
  const p=P(),w=W(),ws=wordsFor(p),topics=[...new Set(ws.map(x=>x.topic||'Other'))],tp=A.sel.vt||'',list=ws.filter(x=>!tp||(x.topic||'Other')===tp),q=(A.d.vq||'').toLowerCase(),shown=list.filter(x=>!q||strip(x.es+' '+x.en).includes(strip(q)));
  return`<div class="ph"><div><h1>Vocabulary</h1><p>Every word your teacher has taught you. ${ws.filter(x=>w.words?.[x.k]).length} of ${ws.length} practised.</p></div><div class="row"><button class="pri" data-a="startVocab">${ico('play')} Flashcards</button><button class="sec" data-a="startMatch">Matching game</button></div></div>`+
  (ws.length?`<div class="row sp" style="margin-bottom:14px"><select id="vt" style="width:auto;min-width:200px" aria-label="Topic"><option value="">All topics</option>${topics.map(t=>`<option${t===tp?' selected':''}>${esc(t)}</option>`).join('')}</select><input id="vq" data-b="vq" data-live placeholder="Search words" value="${esc(A.d.vq||'')}" style="max-width:280px"></div><div class="card" style="padding:8px 12px"><div class="scroll"><table class="stack"><thead><tr><th>Spanish</th><th>English</th><th>Example</th><th>Topic</th><th>Practised</th></tr></thead><tbody>${shown.map(x=>{const s=w.words?.[x.k];return`<tr><td><div class="row" style="flex-wrap:nowrap"><b>${esc(x.es)}</b>${A.tts?`<button class="sm icon ghost" data-a="say" data-v="${esc(x.es)}" aria-label="Listen to ${esc(x.es)}">${ico('vol')}</button>`:''}</div></td><td>${esc(x.en)}</td><td class="small">${esc(x.ex||'')}</td><td><span class="pill">${esc(x.topic||'')}</span></td><td>${s?`<span class="pill ${s.ok/s.n>=.8?'ok':'due'}">${s.ok}/${s.n}</span>`:'<span class="pill">Not yet</span>'}</td></tr>`}).join('')}</tbody></table></div></div>`:'<div class="empty"><h3>No words yet</h3><p>New words appear here after your teacher completes a lesson with you.</p></div>');
});
document.addEventListener('change',e=>{if(e.target.id==='vt'){A.sel.vt=e.target.value;render()}});
ACT.startVocab=()=>{const q=startQuiz({kind:'flash'});if(!q){toast('No words yet: they arrive after your first lesson');return}A.quiz=q;go('quiz')};
ACT.startMatch=()=>{const q=startQuiz({kind:'match'});if(!q){toast('You need at least four words for the matching game');return}A.quiz=q;go('quiz')};

/* ---------- progress ---------- */
SV.progress=g(()=>{
  const p=P(),w=W(),ws=wordsFor(p),days=Array.from({length:14},(_,i)=>addDays(today(),i-13)),mx=Math.max(10,...days.map(d=>w.days?.[d]||0)),gr=(p.assignments||[]).filter(a=>a.grade);
  const all=(p.courses||[]).flatMap(c=>c.modules.flatMap(m=>m.items)),gram=doneKeys(p).map(k=>info(k,p)).filter(Boolean);
  const sk=[['vocab','Vocabulary','c-blue'],['grammar','Grammar','c-lav'],['reading','Reading','c-green'],['listening','Listening','c-sun']];
  return`<div class="ph"><div><h1>My progress</h1><p>Look how far you’ve come. Every bit of practice counts.</p></div></div>
  <div class="grid g4"><div class="tile c-lav"><span class="k">${ico('ok')} Lessons completed</span><b>${doneKeys(p).length}</b></div><div class="tile c-sun"><span class="k">${ico('star')} XP earned</span><b>${xpOf(w)}</b></div><div class="tile c-coral"><span class="k">${ico('flame')} Streak</span><b>${streakOf(w)}</b><span class="small">day${streakOf(w)===1?'':'s'}</span></div><div class="tile c-green"><span class="k">${ico('words')} Words studied</span><b>${ws.filter(x=>w.words?.[x.k]).length}</b><span class="small">of ${ws.length}</span></div></div>
  <div class="grid g2" style="margin-top:18px"><div class="card"><h3>Your practice, last 14 days</h3><div class="cols">${days.map(d=>{const v=w.days?.[d]||0;return`<div class="${v?'':'z'}"><i style="height:${Math.max(2,100*v/mx)}%;background:#46c47b">${v?`<b>${v}</b>`:''}</i>${pd(d).getDate()}</div>`}).join('')}</div></div>
   <div class="card"><h3>Your course</h3>${(p.courses||[]).map(c=>{const its=c.modules.flatMap(m=>m.items),d=its.filter(i=>i.state==='done').length;return`<div style="margin-top:10px"><div class="row sp"><b>${esc(c.title)}</b><span class="muted small">${d}/${its.length}</span></div><div class="prog" style="margin-top:8px;height:14px"><span style="width:${pct(d,its.length)}%;background:#46c47b"></span></div></div>`}).join('')}<div class="grid g2" style="margin-top:16px">${sk.map(([k,n,c])=>{const v=skillPct(w,k);return`<div class="tile ${c}"><span class="k">${n}</span><b>${v==null?'—':v+'%'}</b><span class="small">${w.skills?.[k]?.n||0} answers</span></div>`}).join('')}</div></div>
   <div class="card"><h3>Grammar and topics covered</h3>${gram.length?`<div class="row" style="margin-top:8px">${gram.map(f=>`<span class="pill lv">${esc(f.title)}</span>`).join('')}</div>`:'<p class="muted">Topics appear after your lessons.</p>'}</div>
   <div class="card"><h3>Assignment results</h3>${gr.length?`<div class="list">${gr.map(a=>`<div class="li"><div class="tx"><b>${esc(a.title)}</b><span>${esc(a.grade.fb||'').slice(0,90)}</span></div><span class="pill ok">${a.grade.score!=null&&a.max?esc(a.grade.score)+'/'+a.max:'Reviewed'}</span></div>`).join('')}</div>`:'<p class="muted">Your teacher’s scores and feedback appear here.</p>'}</div></div>
  <div class="card" style="margin-top:18px"><h3>Practice history</h3>${(w.hist||[]).length?`<div class="list">${(w.hist||[]).slice(-12).reverse().map(h=>`<div class="li"><div class="tx"><b>${esc(h.title)}</b><span>${esc(fmtDT(h.at))} · ${h.ok}/${h.n} correct</span></div><span class="xp">+${h.xp} XP</span></div>`).join('')}</div>`:'<p class="muted">Start a practice session and it shows up here.</p>'}</div>`;
});

/* ---------- messages (student) ---------- */
SV.messages=g(()=>{
  const p=P(),th=[...(A.preview?[]:(A.mysmsgs?.items||[])).map(m=>({...m,me:true})),...(A.preview?[]:(A.mymsgs?.items||[])).map(m=>({...m,me:false}))].sort((a,b)=>a.at-b.at);
  if(!A.preview&&A.mymsgs?.items?.length){const l=A.mymsgs.items[A.mymsgs.items.length-1].at;if(A.ui.sread!==l){A.ui.sread=l;saveUI()}}
  afterRender.push(()=>{const c=$('#chat');if(c)c.scrollTop=c.scrollHeight});
  return`<div class="ph"><div><h1>Messages</h1><p>Ask ${esc(p.teacher||'your teacher')} anything about your lessons.</p></div></div><div class="card" style="max-width:820px"><div class="chat" id="chat">${th.map(m=>`<div class="msg${m.me?' me':''}">${esc(m.t)}<small>${esc(fmtDT(m.at))}</small></div>`).join('')||'<p class="muted">No messages yet.</p>'}</div><form id="msg-form" class="row" style="margin-top:12px;flex-wrap:nowrap"><textarea id="msg-in" data-b="msg" rows="2" placeholder="Escribe un mensaje…">${esc(A.d.msg||'')}</textarea><button class="pri" type="submit">${ico('send')} Send</button></form></div>`;
});

/* ---------- practice hub: built only from the topics on Your Path that the teacher has completed ---------- */
function curTopic(p){const k=A.ui.ptopic||'';return k&&topicsOf(p).some(t=>t.key===k&&!t.held)?k:''}
SV.practice=g(()=>{
  const p=P(),w=W(),ts=topicsOf(p),tk=curTopic(p),m=pool(p,tk),all=tk?pool(p):m;
  if(!ts.length&&!(p.practice||[]).length)return`<div class="ph"><div><h1>Practice</h1></div></div><div class="empty"><h3>${ico('lock')} Practice opens after your first lesson</h3><p>Everything here comes from what you’ve learnt with your teacher. When your first session is marked as completed, its practice and games appear here.</p><button data-a="go" data-v="courses">${ico('map')} See your path</button></div>`;
  const prog=Object.fromEntries(ts.map(t=>[t.key,topicProgress(w,t.key)])),cnt=s=>ts.filter(t=>!t.held&&prog[t.key].st===s).length;
  const open=Object.values(w.wrong||{}).filter(x=>!x.fixed&&(!tk||x.key===tk)).length,goal=A.ui.goal||50,tx=w.days?.[today()]||0;
  const cur=tk&&ts.find(t=>t.key===tk),cp=cur&&prog[tk];
  const hist=w.hist||[],recs=(p.recs||[]).map(r=>({...r,done:hist.some(h=>h.rec===r.id)}));
  const lockTxt=(x)=>tk&&x.need(all)?'Not enough in this topic yet: try All topics':x.lock;
  return`<div class="ph"><div><h1>Practice</h1><p>Everything here comes from the lessons you’ve completed with your teacher. Each new lesson adds more to practise and new games.</p></div><span class="xp">${ico('star')} ${tx} / ${goal} XP today</span></div>
  <div class="tchips" role="group" aria-label="Choose what to practise"><button class="tchip" aria-pressed="${!tk}" data-a="ptopic" data-v="">${ico('redo')} All topics</button>${ts.map(t=>`<button class="tchip st-${prog[t.key].st}" aria-pressed="${tk===t.key}" data-a="ptopic" data-v="${esc(t.key)}"${t.held?` disabled aria-label="${esc(t.title)}: paused by your teacher"`:""}><i></i>${esc(t.title)}${t.held?' · paused':''}</button>`).join('')}</div>
  ${cur?`<div class="card tsel"><div class="row sp" style="align-items:flex-start;gap:14px"><div><p class="small muted" style="font-weight:600">Topic from Your Path</p><h2 style="margin:4px 0 8px">${esc(cur.title)}</h2>${stPill(cp.st)}</div><div class="row"><button class="pri" data-a="practise" data-v="${esc(tk)}">${ico('play')} Topic workout</button>${open?`<button class="sec" data-a="practise" data-v="review">${ico('redo')} Fix ${open} mistake${open>1?'s':''}</button>`:''}${cur.lesson?'':`<button class="ghost" data-a="go" data-v="unit" data-s-key="${esc(tk)}">Review the lesson</button>`}</div></div>
   <div class="tstats"><div><b>${cp.acc==null?'–':cp.acc+'%'}</b><span>Accuracy</span></div><div><b>${cp.n}</b><span>Answers</span></div><div><b>${cp.days}</b><span>Days practised</span></div><div><b>${cur.words.length}</b><span>Words</span></div><div><b>${cur.grammar.length}</b><span>Grammar points</span></div></div>
   ${cur.grammar.length?`<p class="small muted" style="margin-top:10px">Grammar: ${cur.grammar.map(g=>esc(g.n)).join(' · ')}</p>`:''}</div>`
  :`<div class="grid g2" style="gap:16px"><button class="big-btn c-lav" data-a="practise" data-v="mix"${all.ws.length||all.ph.length?'':' disabled'}><span class="ic">${ico('redo')}</span><span><b>Mixed revision</b><small>About 15 questions from ${(n=>n===1?"your 1 taught topic":"all "+n+" taught topics")(ts.filter(t=>!t.held).length)}</small></span><span class="go">${ico('chev')}</span></button><button class="big-btn c-coral" data-a="practise" data-v="review"${open?'':' disabled'}><span class="ic">${ico('target')}</span><span><b>Fix your mistakes</b><small>${open?`${open} answer${open>1?'s':''} to get right again`:'No open mistakes. ¡Muy bien!'}</small></span><span class="go">${ico('chev')}</span></button></div>
   <div class="tstats" style="margin-top:16px"><div><b>${ts.length}</b><span>Topics taught</span></div><div><b>${cnt('practised')}</b><span>Practising</span></div><div><b>${cnt('mastered')}</b><span>Understanding shown</span></div><div><b>${cnt('revise')}</b><span>Need revision</span></div></div>`}
  ${recs.some(r=>!r.done)?`<h2 style="margin:30px 0 12px">Recommended by your teacher</h2><div class="path">${recs.filter(r=>!r.done).map(r=>`<button class="unitc current" data-a="practise" data-v="rec:${esc(r.id)}"><span class="st">${ico('spark')}</span><span><b>${esc(gameName(r.kind))}${r.key?' · '+esc(titleOf(r.key,p)):''}</b><span>${esc(r.note||'Your teacher picked this for your revision')}</span></span><span class="pill lv">Start</span></button>`).join('')}</div>`:''}
  <h2 style="margin:30px 0 12px">Practise by skill${tk?` <small class="muted">· ${esc(cur.title)}</small>`:''}</h2><div class="grid g3" style="gap:14px">${CATS.map(c=>{const on=c.need(m),a=skillPct(w,c.sk);return`<button class="big-btn ${c.c}" ${c.id==='talk'?'data-a="go" data-v="talk"':`data-a="practise" data-v="skill:${c.id}"`}${on?'':' disabled'}><span class="ic">${ico(on?c.i:'lock')}</span><span><b>${c.n}</b><small>${on?esc(c.d)+(a!=null?` · ${a}% right`:''):esc(lockTxt(c))}</small></span></button>`}).join('')}</div>
  <h2 style="margin:30px 0 12px">Games${tk?` <small class="muted">· ${esc(cur.title)}</small>`:''}</h2><div class="games">${GAMES.map(gm=>{const on=gm.need(m),pl=hist.filter(h=>h.kind===gm.id),best=pl.length?Math.max(...pl.map(h=>pct(h.ok,h.n))):null;return`<button class="game ${gm.c}${on?'':' locked'}" data-a="practise" data-v="game:${gm.id}"${on?'':' disabled'}><span class="row sp" style="align-items:flex-start"><span class="gi">${ico(on?gm.i:'lock')}</span>${on&&best!=null?`<span class="meta"><span>Best ${best}%</span></span>`:''}</span><span><b>${gm.n}</b><small>${on?esc(gm.d):esc(lockTxt(gm))}</small></span></button>`}).join('')}</div>
  ${(p.practice||[]).length?`<h2 style="margin:30px 0 12px">Sets from your teacher</h2><div class="path">${p.practice.map(x=>`<button class="unitc current" data-a="practise" data-v="custom:${esc(x.id)}"><span class="st">${ico('spark')}</span><span><b>${esc(x.title)}</b><span>${({vocab:'Vocabulary',mcq:'Quiz',reading:'Reading'})[x.type]} · ${(x.items||[]).length} items</span></span><span class="pill lv">Start</span></button>`).join('')}</div>`:''}
  <p class="small muted" style="margin-top:26px">${esc(MASTER_TXT)} Practice and games never unlock new lessons: only your teacher does, after a session.</p>`;
});
ACT.ptopic=v=>{A.ui.ptopic=v;saveUI();render()};
ACT.practise=v=>{const p=P(),tk=curTopic(p);let o;
  if(v.startsWith('rec:')){const r=(p.recs||[]).find(x=>x.id===v.slice(4));if(!r)return;o={kind:r.kind,key:r.key||'',rec:r.id}}
  else if(v.startsWith('skill:')||v.startsWith('game:'))o={kind:v.split(':')[1],key:tk};
  else if(v.startsWith('custom:'))o={kind:'custom',id:v.slice(7)};
  else if(v==='mix')o={kind:'mix'};else if(v==='review')o={kind:'review',key:tk};
  else o={kind:'lesson',key:v};
  if(o.kind==='talk'){go('talk');return}
  const q=startQuiz(o);if(!q){toast('Not enough material for that yet: it grows with every lesson');return}A.quiz=q;go('quiz')};
/* ---------- conversation ---------- */
SV.talk=g(()=>{
  const p=P(),en=!!A.d.talkEn;afterRender.push(()=>{const c=$('#chat');if(c)c.scrollTop=c.scrollHeight});
  return`<div class="crumb"><button class="ghost sm" data-a="go" data-v="practice">${ico('back')} Practice</button></div><div class="ph"><div><h1>Conversation practice</h1><p>Your partner only uses language you’ve learnt and corrects each of your messages.</p></div><div class="row"><label class="ck"><input type="checkbox" data-b="talkEn"${en?' checked':''}> Show English</label><button class="pri" data-a="talkStart"${A.ai&&!A.busy?'':' disabled'}>${A.chat.length?'Start again':'Start a conversation'}</button></div></div>
  <div class="card" style="max-width:860px"><div class="chat" id="chat">${A.chat.map(m=>m.me?`<div class="msg me">${esc(m.text)}</div>${m.corr?m.corr.length?m.corr.map(c=>`<div class="corr"><s>${esc(c.original)}</s> → <b>${esc(c.better)}</b><div class="muted">${esc(c.why)}</div></div>`).join(''):`<div class="corr muted">No mistakes${m.praise?': '+esc(m.praise):''}</div>`:''}`:`<div class="msg">${esc(m.text)}${en&&m.en?`<small>${esc(m.en)}</small>`:''}${A.tts?` <button class="sm icon ghost" data-a="say" data-v="${esc(m.text)}" aria-label="Listen">${ico('vol')}</button>`:''}</div>`).join('')+(A.busy?'<div class="msg muted">…</div>':'')||'<div class="empty"><p>Press “Start a conversation”. Your partner opens in Spanish.</p></div>'}</div>
  <form id="talk-form" class="row" style="margin-top:12px;flex-wrap:nowrap"><textarea id="talk-in" data-b="talk" rows="2" placeholder="Escribe en español…"${A.chat.length&&!A.busy?'':' disabled'}>${esc(A.d.talk||'')}</textarea><button class="pri" type="submit"${A.chat.length&&!A.busy?'':' disabled'}>${ico('send')} Send</button></form></div>`;
});
ACT.talkStart=()=>{A.chat=[];tutorTurn()};
document.addEventListener('submit',e=>{if(e.target.id!=='talk-form')return;e.preventDefault();const t=(A.d.talk||'').trim();if(!t||A.busy)return;A.chat.push({me:true,text:t});A.d.talk='';tutorTurn()});
document.addEventListener('keydown',e=>{if(e.target.id==='talk-in'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.target.form.requestSubmit()}});
async function tutorTurn(){
  if(!A.ai)return;A.busy=true;render();const p=P(),taught=doneKeys(p).map(k=>info(k,p)).filter(Boolean);
  const scope=taught.map(f=>`${f.title}: ${(f.ex||[]).slice(0,3).map(e=>e[0]).join(' / ')}`).join('\n')||'greetings only';
  const hist=A.chat.map(m=>(m.me?'Student: ':'Partner: ')+m.text).join('\n'),last=[...A.chat].reverse().find(m=>m.me);
  try{
    const r=await A.ai.json(`You are a friendly native Spanish speaker chatting with a language student at level ${p.level}. Use ONLY vocabulary and grammar from these lessons the student has completed, and nothing more advanced:\n${scope}\nReply in 1–3 short sentences of natural Spanish and end with a simple question about the student's own life. Never be childish or patronising.\n${last?`Then review ONLY the student's latest message: "${last.text}". List real errors (grammar, agreement, accents, word choice). Quote the smallest wrong fragment exactly in "original", the fix in "better", and one short English sentence in "why". If it's correct return [] and a short English note of praise in "praise".`:'This is the opening line; corrections must be [].'}\nConversation so far:\n${hist||'(none)'}\nReturn JSON only: {"reply":"","english":"","corrections":[{"original":"","better":"","why":""}],"praise":""}`,{modelTier:'default',cache:false});
    if(last&&!last.corr){last.corr=(Array.isArray(r?.corrections)?r.corrections:[]).filter(c=>c&&c.original).map(c=>({original:String(c.original),better:String(c.better||''),why:String(c.why||'')}));last.praise=String(r?.praise||'')}
    A.chat.push({text:String(r?.reply||'…'),en:String(r?.english||'')});
    if(last&&canWrite()&&A.L.mywork){const w=clone(A.mywork||{});const ok=last.corr?.length?0:1;w.skills={...(w.skills||{})};const s={...(w.skills.speaking||{ok:0,n:0})};s.n++;s.ok+=ok;w.skills.speaking=s;w.xp=(+w.xp||0)+5;w.days={...(w.days||{}),[today()]:(w.days?.[today()]||0)+5};put('work/'+A.uid,w).then(()=>A.mywork=w).catch(()=>{})}
  }catch(e){toast(e?.code==='rate_limited'?'Your partner is busy: wait a moment and send again.':'No reply this time: try sending again.')}
  A.busy=false;render();$('#talk-in')?.focus();
}

/* ---------- PDF handout ---------- */
ACT.pdf=async(key,btn)=>{
  const u=unitOf(key);if(!u)return;if(!A.dl){toast('Downloads aren’t available in this view');return}
  const old=btn.innerHTML;btn.disabled=true;btn.textContent='Making PDF…';const quit=e=>/declin|cancel|abort|denied|refus/i.test(String(e?.code||'')+String(e?.message||''));
  try{
    if(!window.jspdf)await new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)});
    const b=makePDF(u),fn=u.id+'-handout.pdf';try{await A.dl.save({filename:fn,data:b})}catch(e){if(quit(e))throw e;await A.dl.save({filename:fn,data:new Uint8Array(await b.arrayBuffer())})}
  }catch(e){if(!quit(e))toast('Couldn’t make the PDF this time')}
  btn.disabled=false;btn.innerHTML=old;
};
function makePDF(u){
  const{jsPDF}=window.jspdf,d=new jsPDF({unit:'pt',format:'a4'}),W_=595.28,H=841.89,M=48,CW=W_-2*M;let y=0;
  const cl=s=>plain(s).replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/\u2192/g,'->').replace(/\u20ac/g,'EUR').replace(/&nbsp;/g,' ').replace(/[^\x0A\x20-\xFF]/g,'');
  const need=h=>{if(y+h>H-M){d.addPage();y=M}};
  const para=(t,o={})=>{const s=o.s||11,lh=s*1.35;d.setFont('helvetica',o.b?'bold':'normal');d.setFontSize(s);d.setTextColor(...(o.c||[31,26,46]));d.splitTextToSize(cl(t),o.w||CW).forEach(l=>{need(lh);d.text(l,o.x||M,y+s);y+=lh});y+=o.after??4};
  const hd=t=>{y+=12;need(44);para(t,{b:1,s:14,c:[104,71,214],after:6})};
  const bl=t=>{need(16);d.setFont('helvetica','normal');d.setFontSize(11);d.setTextColor(104,71,214);d.text('-',M+2,y+11);para(t,{x:M+14,w:CW-14,after:5})};
  d.setFillColor(42,31,77);d.rect(0,0,W_,100,'F');d.setTextColor(255,210,90);d.setFont('helvetica','bold');d.setFontSize(10);d.text('CUADERNO  -  '+cl(lvName(u.lvl)),M,38);d.setTextColor(255,255,255);d.setFontSize(22);d.text(d.splitTextToSize(cl(u.t),CW)[0],M,70);y=124;
  para('Name: ______________________________     Date: ________________',{s:10,c:[107,100,128]});
  hd('By the end of this lesson you can');para(u.can,{s:12});
  hd('Key phrases');u.ex.forEach(([es,en])=>{para(es,{b:1,s:12,after:0});para(en,{s:10,c:[107,100,128],after:7})});
  hd('How it works');u.notes.forEach(bl);hd('Watch out');u.pit.forEach(bl);
  const dk=deckOf(u);if(dk){hd('Words for this lesson');dk.cards.forEach(c=>{need(17);d.setFont('helvetica','bold');d.setFontSize(11);d.setTextColor(31,26,46);d.text(d.splitTextToSize(cl(c.es.join(' / ')),CW/2-12)[0],M,y+11);d.setFont('helvetica','normal');d.setTextColor(107,100,128);d.text(d.splitTextToSize(cl(c.en),CW/2)[0],M+CW/2,y+11);y+=17})}
  if(u.hw){hd('Practice at home');para(u.hw,{s:12})}
  hd('Notes');d.setDrawColor(220,214,232);while(y+26<H-M){d.line(M,y+22,W_-M,y+22);y+=26}
  const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);d.setFont('helvetica','normal');d.setFontSize(9);d.setTextColor(140,130,160);d.text(cl('Cuaderno handout - '+u.t+' - page '+i+' of '+n),M,H-24)}
  return d.output('blob');
}
ACT.topicGames=k=>{A.ui.ptopic=k;saveUI();go('practice')};

/* ======================= STUDENT: assignments, profile, tour, help ======================= */
const MS=()=>{if(A.preview){const u=A.roster[A.preview]?.uid;return(u&&A.subs[u])||{}}return A.mysubs||{}};
const MF=()=>{if(A.preview){const u=A.roster[A.preview]?.uid;return(u&&A.feedback[u])||{}}return A.myfb||{}};
const stOf=a=>subState(MS().items?.[a.id],MF().items?.[a.id],{text:W().subs?.[a.id]?.text,grade:a.grade});
{const x=SNAV.find(x=>x[0]==='assignments');if(x)x[3]=()=>{const p=P();return p?(p.assignments||[]).filter(a=>['new','returned'].includes(stOf(a))).length:0}}
SNAV.push(['profile','Profile','user',0,'coral'],['help','Help','help',0,'blue']);

/* ---------- assignments ---------- */
SV.assignments=g(()=>{
  const p=P(),as=p.assignments||[],grp={todo:[],wait:[],done:[]};as.forEach(a=>{const s=stOf(a);grp[['new','progress','returned'].includes(s)?'todo':s==='graded'?'done':'wait'].push({a,s})});
  const row=({a,s})=>`<button class="unitc ${s==='graded'?'done':s==='returned'||s==='new'?'current':''}" data-a="go" data-v="assignment" data-s-aid="${esc(a.id)}"><span class="st">${s==='graded'?ico('star'):s==='returned'?ico('redo'):TODO.includes(s)?ico('ok'):ico('edit')}</span><span><b>${esc(a.title)}</b><span>${esc(a.desc||'')}${a.desc?' · ':''}${a.due?(a.due<today()&&['new','progress'].includes(s)?'Overdue · was due ':'Due ')+esc(fmtShort(a.due)):'No due date'}</span></span>${astPill(s)}</button>`;
  return`<div class="ph"><div><h1>Assignments</h1><p>Open an assignment to read it, download the worksheet, and hand in your completed work.</p></div></div>
  <h2 style="margin-bottom:12px">To do</h2><div class="path">${grp.todo.map(row).join('')||'<div class="empty"><p>Nothing to do right now. ¡Bien hecho!</p></div>'}</div>
  ${grp.wait.length?`<h2 style="margin:28px 0 12px">With your teacher</h2><div class="path">${grp.wait.map(row).join('')}</div>`:''}
  <h2 style="margin:28px 0 12px">Completed</h2><div class="path">${grp.done.map(row).join('')||'<p class="muted">Nothing completed yet.</p>'}</div>`;
});
async function saveSubs(fn){if(!canWrite())throw new Error('preview');const d=clone(A.mysubs||{items:{}});d.items=d.items||{};fn(d);await put('subs/'+A.uid,d);A.mysubs=d}
SV.assignment=g(()=>{
  const p=P(),a=(p.assignments||[]).find(x=>x.id===A.sel.aid);if(!a)return`<div class="empty"><h3>Assignment not found</h3><button data-a="go" data-v="assignments">Assignments</button></div>`;
  const it=MS().items?.[a.id]||{},fb=MF().items?.[a.id]||{},at=it.attempts||[],rd=fb.rounds||[],st=stOf(a),old=W().subs?.[a.id];
  if(canWrite()&&A.L.mysubs&&!it.started&&!at.length&&!A.d.startMark?.[a.id]){A.d.startMark={...(A.d.startMark||{}),[a.id]:1};saveSubs(d=>{d.items[a.id]={...(d.items[a.id]||{}),started:Date.now()}}).then(soon).catch(()=>{})}
  if(A.d.up?.id!==a.id)A.d.up={id:a.id,files:[],text:''};
  const can=st==='new'||st==='progress'||st==='returned',me=W().profile?.display||p.name,pl=a.place||{};
  const last=rd[rd.length-1];
  return`<div class="crumb"><button class="ghost sm" data-a="go" data-v="assignments">${ico('back')} Assignments</button></div><div class="ph"><div><h1>${esc(a.title)}</h1><p>${astPill(st)} ${a.due?'· Due '+esc(fmtLong(a.due)):''}${pl.course||pl.lesson?' · '+esc([pl.course,pl.module,pl.lesson].filter(Boolean).join(' › ')):''}</p></div><div class="row"><button data-a="stuSheet">${ico('eye')} Preview worksheet</button><button class="pri" data-a="stuPDF">${ico('dl')} Download PDF</button></div></div>
  ${st==='returned'&&last?`<div class="card c-coral" style="border:0;margin-bottom:18px"><h3>Your teacher returned this for corrections</h3><p style="color:var(--ink)">Read the corrections below, fix your work, then hand in the corrected version.</p></div>`:''}
  <div class="grid main2"><div class="grid" style="align-content:start">
   <div class="card"><h3>Instructions</h3>${a.desc?`<p class="muted" style="margin-top:6px">${esc(a.desc)}</p>`:''}<p style="white-space:pre-wrap;margin-top:8px">${esc(a.instr||'Download the worksheet, complete it, then upload it here.')}</p>${(a.qs||[]).length?`<p class="small muted" style="margin-top:10px">${a.qs.length} question${a.qs.length>1?'s':''} on the worksheet</p>`:''}${(a.files||[]).length?`<h4 style="margin:14px 0 6px">Reference material</h4>${filesList(a.files)}`:''}${a.practice?`<div class="row" style="margin-top:14px"><button class="sec" data-a="asgPractice" data-v="${esc(a.practice)}">${ico('play')} Do the linked practice</button></div>`:''}</div>
   ${can?`<div class="card"><h3>${st==='returned'?'Hand in your corrected work':'Hand in your work'}</h3><p class="muted small" style="margin:6px 0 12px">Upload your completed worksheet as a PDF, or photos of your written pages. Word files (.docx) can’t be uploaded: save them as PDF first (File › Save as › PDF).</p>
    ${A.d.up.files.length?`<div class="files" style="margin-bottom:10px">${A.d.up.files.map((f,i)=>`<div class="fr"><span><b>${esc(f.name)}</b> <small class="muted">${Math.max(1,Math.round((f.size||0)/1024))} KB</small></span><button class="sm ghost" data-a="upRm" data-v="${i}" aria-label="Remove ${esc(f.name)}">${ico('x')}</button></div>`).join('')}</div>`:''}
    ${A.assets?`<label class="btn drop">${ico('upl')} <span>Choose files <small>PDF, JPG or PNG · up to 32 MB each</small></span><input type="file" class="sr" id="sub-up" multiple accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,text/plain"></label>`:'<p class="pill bad">Uploading isn’t available. '+noPerm+'</p>'}
    <label class="f" style="margin-top:12px">Message for your teacher <small>(optional)</small><textarea id="up-text" data-b="up.text" rows="3" placeholder="Anything they should know?">${esc(A.d.up.text)}</textarea></label>
    <div class="row end" style="margin-top:12px"><button class="pri" data-a="subSend"${A.d.up.files.length?'':' disabled'}>${ico('send')} ${at.length?'Resubmit':'Submit'}</button></div></div>`:`<div class="card c-lav" style="border:0"><h3>${st==='graded'?'Completed':'Handed in'}</h3><p style="color:var(--ink);margin-top:6px">${st==='graded'?'Your teacher has marked this as complete.':st==='review'?'Your teacher is reviewing your work now.':'Your teacher will review it and send corrections here.'}</p></div>`}
   ${rd.length?`<div class="card"><h3>Corrections & feedback</h3>${rd.map((x,i)=>roundHTML(x,i,a,false)).reverse().join('')}</div>`:''}
  </div><div class="grid" style="align-content:start">
   <div class="card"><h3>Submission history</h3>${at.length||old?.text?`<div class="list">${at.map((x,i)=>`<div class="li"><div class="tx"><b>${i?'Resubmission '+i:'First submission'}</b><span>${esc(fmtDT(x.at))}</span>${(x.files||[]).map(f=>`<a class="small" href="${blob(f.id)}" target="_blank" rel="noopener">${esc(f.name||'File')}</a>`).join(' · ')}</div></div>`).reverse().join('')}${old?.text?`<div class="li"><div class="tx"><b>Typed answer</b><span>${esc(fmtDT(old.at))}</span></div></div>`:''}</div>`:'<p class="muted">Nothing handed in yet.</p>'}</div>
  </div></div>`;
});
document.addEventListener('change',async e=>{if(e.target.id!=='sub-up'||!e.target.files.length)return;const fs=[...e.target.files];e.target.value='';
  if(!canWrite()){toast('Preview: nothing is uploaded');return}
  for(const f of fs){if(/\.docx?$/i.test(f.name)){toast('Word files can’t be uploaded. Save it as a PDF first.');continue}if(f.size>32*1024*1024){toast(f.name+' is larger than 32 MB');continue}
    try{toast('Uploading '+f.name+'…');const r=await A.assets.upload(f);A.d.up.files.push({id:r.id,name:f.name,type:f.type||'',size:f.size});render()}catch(err){toast(err?.message||'Couldn’t upload '+f.name);break}}
  if(A.d.up.files.length)toast('Ready to submit')});
ACT.upRm=i=>{A.d.up.files.splice(+i,1);render()};
ACT.subSend=()=>{const a=(P().assignments||[]).find(x=>x.id===A.sel.aid),u=A.d.up;if(!a||!u.files.length){toast('Add your file first');return}
  modal(`<div class="dh"><h2>Submit “${esc(a.title)}”?</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd"><p>You’re handing in ${u.files.length} file${u.files.length>1?'s':''}:</p><ul>${u.files.map(f=>`<li>${esc(f.name)}</li>`).join('')}</ul><p class="muted small">Your teacher is notified. You can’t change this version, but if they return it you can hand in a corrected one.</p></div><div class="df"><button data-a="close">Not yet</button><button class="pri" data-a="subGo">${ico('send')} Submit</button></div>`)};
ACT.subGo=async()=>{const aid=A.sel.aid,u=A.d.up;try{await saveSubs(d=>{const it=d.items[aid]||{};const at=it.attempts||[];at.push({n:at.length+1,at:Date.now(),files:u.files,text:(u.text||'').trim()});it.attempts=at;it.started=it.started||Date.now();d.items[aid]=it});A.d.up=null;
  modal(`<div class="dbd" style="text-align:center;padding:34px 24px"><span class="okbig">${ico('ok')}</span><h2 style="margin-top:12px">Submitted</h2><p class="muted" style="margin-top:6px">Your teacher has your work. Corrections will appear on this assignment, and you’ll see a badge on Assignments.</p><button class="pri" style="margin-top:18px" data-a="close">Done</button></div>`);render()}catch(e){closeModal();toast(e?.message==='preview'?'Preview: nothing is saved':'Couldn’t submit. '+noPerm)}};
ACT.stuPDF=async(v,btn)=>{const a=(P().assignments||[]).find(x=>x.id===A.sel.aid);if(!a)return;const old=btn.innerHTML;btn.disabled=true;btn.textContent='Making PDF…';const nm=W().profile?.display||P().name||'';try{await savePDF(await makeWorksheet(a,nm),fnSafe(a.title)+'.pdf')}catch(e){toast('Couldn’t make the PDF this time')}btn.disabled=false;btn.innerHTML=old};
ACT.stuSheet=()=>{const a=(P().assignments||[]).find(x=>x.id===A.sel.aid);if(!a)return;modal(`<div class="dh"><h2>Worksheet</h2><button class="icon ghost" data-a="close" aria-label="Close">${ico('x')}</button></div><div class="dbd" style="background:var(--soft)">${sheetHTML(a,W().profile?.display||P().name)}</div><div class="df"><button data-a="close">Close</button><button class="pri" data-a="stuPDF">${ico('dl')} Download PDF</button></div>`,'wide')};

/* ---------- profile ---------- */
SV.profile=g(()=>{
  const p=P(),w=W(),pr=w.profile||{};if(!A.d.prof)A.d.prof={display:pr.display||'',av:pr.av||'',place:pr.place||'',lang:pr.lang||'',goals:pr.goals||'',intro:pr.intro||''};const d=A.d.prof,cur=d.av||AV_DEFAULT(p.sid);
  return`<div class="ph"><div><h1>Your profile</h1><p>Choose how you appear to your teacher and class. Your level, courses and lessons are set by your teacher.</p></div></div>
  <div class="grid main2"><div class="grid" style="align-content:start">
   <div class="card"><h3>Avatar</h3><div class="row" style="gap:18px;margin:12px 0 16px">${avatar({av:cur},'xl')}<div><b>${esc(AVS[cur]?.[0]||'')}</b><p class="muted small">Pick a monster. It shows on your dashboard, your profile and in your teacher’s class lists.</p></div></div>
    <div class="avgrid" role="radiogroup" aria-label="Choose an avatar">${Object.keys(AVS).map(k=>`<button class="avpick" role="radio" aria-checked="${k===cur}" aria-label="${esc(AVS[k][0])}" data-a="pickAv" data-v="${k}"><span class="av avs lg" style="background:${AVS[k][1]}">${avSVG(k)}</span></button>`).join('')}</div></div>
   <div class="card"><h3>About you</h3><div class="fg">${fld('Display name',inp('prof.display',{ph:p.name,id:'prof-display'}))}${fld('Where you live',inp('prof.place',{ph:'e.g. Manchester'}))}${fld('Your first language',inp('prof.lang',{ph:'e.g. English'}))}${fld('Your learning goals',area('prof.goals',{rows:3,ph:'e.g. Chat with my partner’s family in Spanish'}),'full')}${p.intros!==false?fld('A short introduction <small>(your teacher sees this)</small>',area('prof.intro',{rows:3,ph:'A few lines about you'}),'full'):''}</div><div class="row end" style="margin-top:14px"><button class="pri" data-a="profSave">Save profile</button></div></div>
  </div><div class="grid" style="align-content:start">
   <div class="card"><h3>Set by your teacher</h3><div class="list">${[['Name on file',p.name],['Level',lvName(p.level)],['Courses',(p.courses||[]).map(c=>c.title).join(', ')],['Classes',(p.classes||[]).map(c=>c.name).join(', ')||'None']].map(([k,v])=>`<div class="li"><div class="tx"><span>${k}</span><b>${esc(v||'—')}</b></div></div>`).join('')}</div></div>
   <div class="card"><h3>Account & password</h3><p class="small" style="margin-top:6px">${onWeb?'You sign in with a link sent to your email, so there is no password to remember. If your email address changes, tell your teacher.':'You sign in with your Claude account, so Cuaderno never stores a password. To change your password or email, use your Claude account settings.'}</p></div>
   <div class="card"><h3>Getting-started tour</h3><p class="muted small" style="margin:6px 0 12px">A quick walk through each part of your portal.</p><button data-a="tourStart">${ico('play')} Restart the tour</button></div>
  </div></div>`;
});
ACT.pickAv=v=>{A.d.prof.av=v;render()};
ACT.profSave=async()=>{if(!canWrite()){toast('Preview: nothing is saved');return}if(!A.L.mywork){toast('Still connecting: try again in a moment');return}
  const d=A.d.prof,clean={display:(d.display||'').trim().slice(0,40),av:AVS[d.av]?d.av:'',place:(d.place||'').trim().slice(0,60),lang:(d.lang||'').trim().slice(0,40),goals:(d.goals||'').trim().slice(0,600),intro:(d.intro||'').trim().slice(0,600)};
  const w=clone(A.mywork||{});w.profile=clean;try{await put('work/'+A.uid,w);A.mywork=w;A.d.prof=null;toast('Profile saved');render()}catch(e){toast('Couldn’t save. '+noPerm)}};

/* ---------- help ---------- */
const FAQ=[['How do I find my lessons?','Open <b>My lessons</b> for upcoming and past sessions, with your teacher’s summary, files and homework. The content of each lesson you’ve had is on <b>Your path</b>.'],
 ['How does Your path work?','Your path shows the course in order. A stop opens after you’ve had that lesson with your teacher and they confirm it. Then its words, grammar, practice and games open for you.'],
 ['Why is some material locked?','Content opens only after your teacher teaches it in a lesson you attend. Practising or earning XP doesn’t unlock new lessons, so you never practise something you haven’t learnt.'],
 ['Where is my workbook?','Open <b>Your path</b> and press <b>Download workbook</b> under your course. It has one chapter for each lesson you’ve reached, following your teacher’s plan step by step, with words, practice, answers and space for notes. Your next session is included so you can follow along in class. Download it again after each session to get the new chapter.'],
 ['How do I download an assignment?','Open <b>Assignments</b>, choose one, then press <b>Download PDF</b>. The worksheet has your name on it and space to write.'],
 ['How do I submit homework?','On the assignment, press <b>Choose files</b> and pick your completed PDF or photos of your pages, then press <b>Submit</b>. Word files need saving as PDF first.'],
 ['Where are my corrections?','When your teacher returns work, a badge appears on Assignments. Open the assignment to see each correction, the explanation and any corrected file. You can download the corrections as a PDF and hand in a corrected version.'],
 ['What do the progress labels mean?','<b>Available to practise</b>: taught, not practised yet. <b>Practised</b>: you’ve started. <b>Needs revision</b>: recent answers had mistakes. <b>Demonstrated understanding</b>: steady accuracy over several days, not after one exercise.'],
 ['How do I restart the tour?','Press the button below, or go to <b>Profile</b> › Restart the tour.']];
SV.help=g(()=>`<div class="ph"><div><h1>Help</h1><p>Quick answers about using your Spanish portal.</p></div><div class="row"><button class="pri" data-a="tourStart">${ico('play')} Take the tour</button></div></div><div class="card faq">${FAQ.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div><p class="muted small" style="margin-top:14px">Still stuck? Send your teacher a message from <a href="#messages">Messages</a>.</p>`);

/* ---------- first-login tour: highlights the real menu ---------- */
const TOUR=[[null,'Welcome to your Spanish learning space!','This quick tour shows you around. It takes about a minute.'],
 ['home','Dashboard','Your starting point: your next lesson, today’s goal, your streak and what to do next.'],
 ['courses','Your path','Your course, stop by stop. Each stop opens after you have that lesson with your teacher.'],
 ['lessons','My lessons','Upcoming sessions, plus summaries, files and homework from past ones.'],
 ['practice','Practice','Exercises built only from what you’ve been taught: vocabulary, grammar, listening, reading and more.'],
 ['practice','Mini games','Also in Practice: quick games like matching, spelling and speed rounds. A game opens once you’ve learnt enough to play it.'],
 ['assignments','Assignments','Download worksheets as PDFs, hand in your work and read your teacher’s corrections.'],
 ['vocab','Words','Every word from your lessons, with audio and flashcards.'],
 ['progress','Progress','How each topic is going: practised, needs revision, or understanding demonstrated.'],
 ['profile','Profile & Help','Pick your avatar and update your details. Help answers common questions and can restart this tour.']];
let TR=null;
async function tourSave(status,step){if(!canWrite()||!A.L.mywork)return;const w=clone(A.mywork||{});w.tour={status,step:step||0,at:Date.now()};try{await put('work/'+A.uid,w);A.mywork=w}catch(e){}}
ACT.tourStart=()=>{closeModal();TR={i:0};tourDraw()};
function tourCheck(){if(TR||A.role!=='student'||A.preview||!A.portal||!A.L.mywork||A.quiz)return;const t=W().tour||{},p=P();if(A.d.tourShown)return;
  const reset=p.tourReset&&p.tourReset>(t.at||0);if(!reset&&(t.status==='done'||t.status==='skipped'))return;A.d.tourShown=1;TR={i:reset?0:t.status==='later'?Math.min(t.step||0,TOUR.length-1):0};setTimeout(tourDraw,400)}
function tourDraw(){
  let o=$('#tour');if(!TR){o&&o.remove();return}
  const[h,t,x]=TOUR[TR.i],narrow=innerWidth<900;if(h&&narrow&&!A.menu){A.menu=true;render();return}
  if(!o){document.body.insertAdjacentHTML('beforeend','<div id="tour" role="dialog" aria-modal="true" aria-labelledby="tour-t"><div class="tspot"></div><div class="tcard"></div></div>');o=$('#tour')}
  const el=h&&document.querySelector(`.side .nav a[href="#${h}"]`),r=el?.getBoundingClientRect(),sp=o.querySelector('.tspot'),cd=o.querySelector('.tcard');
  if(r&&r.width){Object.assign(sp.style,{display:'block',left:r.left-6+'px',top:r.top-6+'px',width:r.width+12+'px',height:r.height+12+'px'})}else sp.style.display='none';
  const n=TOUR.length,last=TR.i===n-1;
  cd.innerHTML=`<div class="row sp"><span class="small muted">${TR.i+1} of ${n}</span><button class="icon ghost sm" data-a="tourLater" aria-label="Exit the tour (continue later)">${ico('x')}</button></div><h2 id="tour-t">${esc(t)}</h2><p>${x}</p><div class="tdots" aria-hidden="true">${TOUR.map((_,i)=>`<i class="${i===TR.i?'on':i<TR.i?'past':''}"></i>`).join('')}</div><div class="row sp" style="margin-top:14px"><div class="row"><button class="ghost sm" data-a="tourSkip">Skip tour</button><button class="ghost sm" data-a="tourLater">Continue later</button></div><div class="row">${TR.i?'<button data-a="tourGo" data-v="-1">Back</button>':''}<button class="pri" data-a="tourGo" data-v="1">${last?'Finish':'Next'}</button></div></div>`;
  if(r&&r.width&&!narrow){cd.style.left=Math.min(r.right+18,innerWidth-cd.offsetWidth-12)+'px';cd.style.top=Math.max(12,Math.min(r.top-20,innerHeight-cd.offsetHeight-12))+'px';cd.classList.remove('mid')}
  else if(r&&r.width){cd.style.left='';cd.style.top=(r.bottom+cd.offsetHeight+24<innerHeight?r.bottom+14:Math.max(12,r.top-cd.offsetHeight-14))+'px';cd.classList.add('mid')}
  else{cd.style.left='';cd.style.top='';cd.classList.add('mid','ctr')}
  if(!(r&&r.width))cd.classList.add('ctr');else cd.classList.remove('ctr');
  setTimeout(()=>cd.querySelector('.pri')?.focus(),30);
}
function tourEnd(status){const i=TR?.i||0;TR=null;tourDraw();if(innerWidth<900&&A.menu){A.menu=false;render()}tourSave(status,i);toast(status==='done'?'Tour finished. ¡Vamos!':status==='later'?'The tour will carry on next time you sign in':'Tour skipped. Restart it any time from Profile or Help')}
ACT.tourGo=v=>{const i=TR.i+(+v);if(i>=TOUR.length){tourEnd('done');return}TR.i=Math.max(0,i);tourDraw()};
ACT.tourSkip=()=>tourEnd('skipped');ACT.tourLater=()=>tourEnd('later');
addEventListener('resize',()=>TR&&tourDraw());
document.addEventListener('keydown',e=>{if(!TR)return;if(e.key==='Escape')tourEnd('later');else if(e.key==='ArrowRight')ACT.tourGo(1);else if(e.key==='ArrowLeft'&&TR.i)ACT.tourGo(-1)});

/* small hooks into the existing student home and render cycle */
{const h=SV.home;SV.home=()=>{const out=h(),p=P();if(!p||gate())return out;const ret=(p.assignments||[]).filter(a=>stOf(a)==='returned'),nw=(p.assignments||[]).filter(a=>stOf(a)==='new');
  const band=ret.length||nw.length?`<div class="card ${ret.length?'c-coral':'c-blue'}" style="border:0;margin-bottom:18px"><div class="row sp"><div><b>${ret.length?`${ret.length} assignment${ret.length>1?'s':''} returned with corrections`:`${nw.length} new assignment${nw.length>1?'s':''}`}</b><p class="small" style="color:var(--ink)">${esc((ret[0]||nw[0]).title)}${(ret.length||nw.length)>1?' and more':''}</p></div><button class="pri sm" data-a="go" data-v="assignment" data-s-aid="${esc((ret[0]||nw[0]).id)}">Open</button></div></div>`:'';return band+out}}
afterRenderHooks.push(()=>{if(A.role==='student')tourCheck();if(TR)tourDraw()});

/* ---------- course workbook (PDF) ----------
   One printable book per course, one chapter per lesson, in course order. Each chapter follows the teacher's
   session plan step by step, with the Spanish said at each step, then explanations, words, practice with an
   answer key, a self-check and space for notes.
   The teacher's copy has every lesson. A student's copy has only the lessons their teacher has completed with
   them plus the next session the teacher has set, so it grows after each session and never shows what's beyond. */
const wbLoad=()=>window.jspdf?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)});
const wbCl=s=>plain(s).replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/\u2192/g,'->').replace(/\u20ac/g,'EUR').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/[^\x0A\x20-\xFF]/g,'');
const wbKey=s=>strip(plain(s)).replace(/[¿?¡!.,;:"“”«»]/g,'').replace(/\s+/g,' ').trim();
let wbTR=null;
function wbTrans(s){
  if(!wbTR){wbTR=new Map();const add=(es,en)=>{const k=wbKey(es);if(k&&en&&!wbTR.has(k))wbTR.set(k,plain(en))};
    UNITS.forEach(u=>(u.ex||[]).forEach(([a,b])=>add(a,b)));DECKS.forEach(dk=>(dk.cards||[]).forEach(c=>(c.es||[]).forEach(e=>add(e,c.en))))}
  return wbTR.get(wbKey(s))||'';
}
/* which chapters go in the book: p is the student's portal, or null for the teacher's full copy */
function wbBook(cid,p){
  const src=p?(p.courses||[]).find(c=>c.id===cid):courseById(cid);if(!src)return null;
  const pos={};let n=0;(src.modules||[]).forEach(m=>(m.items||[]).forEach(it=>{if(!pos[it.key])pos[it.key]=++n}));
  const tps=p?Object.fromEntries(topicsOf(p).map(t=>[t.key,t])):{},ch=[];
  (src.modules||[]).forEach(m=>(m.items||[]).forEach(it=>{
    const st=!p?'all':p.unlocked?.[it.key]?'done':it.state==='current'?'next':'';if(!st)return;
    const f=info(it.key,p);if(!f||!f.title)return;
    ch.push({key:it.key,n:pos[it.key],mod:m.title,st,f,t:tps[it.key]});
  }));
  return{title:src.title,level:src.level||'',objectives:src.objectives||[],total:n,ch};
}
/* the session plan's steps, as the student follows them */
function wbSteps(f,words){
  const st=f.u?(f.u.ses||genStages(f.u)).map(s=>({n:s.n,m:s.m,say:[...(s.say||[])]})):
    [['Conversational warm-up',5,[]],['Previous lesson revision',10,[]],['New grammar concept',15,(f.ex||[]).map(e=>e[0])],['Vocabulary development',10,[]],['Guided exercises',15,[]],['Recap',5,[]]].map(([n,m,say])=>({n,m,say}));
  st.forEach(s=>{if(!s.say.length&&/vocab|words/i.test(s.n))s.say=words.slice(0,12).map(w=>w.es)});
  return st;
}
function wbStepNote(n){
  const t=n.toLowerCase();
  if(/warm/.test(t))return'An easy chat to get you talking, using Spanish you already know.';
  if(/revision|review/.test(t))return'A quick look back at last session, then the goal for today.';
  if(/grammar|new language|concept/.test(t))return'New language: listen, repeat, and work out the pattern with your teacher.';
  if(/vocab|words/.test(t))return'New words: listen, repeat, then use each one to talk about your own life.';
  if(/guided|role|game|practice|conversation/.test(t))return'Practice: use the new language in a real conversation. Mistakes are fine here.';
  if(/recap|wrap/.test(t))return'Fix a few mistakes together, sum up what you can now do, and get your homework.';
  if(/read/.test(t))return'Read aloud with your teacher.';
  return'';
}
const wbCore=w=>w.replace(/^[¿¡"“'(«]+|[.,!?;:"”')»…]+$/g,'');
function wbGap(es){
  const ws=String(es).split(/\s+/);let bi=-1,bl=0;
  ws.forEach((w,i)=>{const c=wbCore(w);if(c.length>bl&&!/[—–\-\/]/.test(c)){bl=c.length;bi=i}});
  if(bi<0||bl<3)return null;const c=wbCore(ws[bi]);ws[bi]=ws[bi].replace(c,'____________');return{q:ws.join(' '),a:c};
}

async function makeWorkbook(cid,p){
  const B=wbBook(cid,p);if(!B||!B.ch.length)return null;
  const{jsPDF}=window.jspdf,d=new jsPDF({unit:'pt',format:'a4'}),PW=595.28,PH=841.89,M=54,CW=PW-2*M,BOT=PH-64;
  const INK=[31,26,46],MUT=[107,100,128],ACC=[104,71,214],DARK=[42,31,77],LINE=[214,208,228],SOFT=[245,242,251],GOLD=[255,210,90];
  const cl=wbCl,foot={};let y=M,lab='';
  const page=()=>{d.addPage();y=M;foot[d.getNumberOfPages()]=lab};
  const need=h=>{if(y+h>BOT)page()};
  const font=(st,s,c)=>{d.setFont('helvetica',st);d.setFontSize(s);d.setTextColor(...c)};
  /* wrapped text that keeps <b> and <i> from the course content */
  const rich=(html,o={})=>{
    const s=o.s||11,lh=s*1.42,x0=o.x??M,w=o.w??CW,col=o.c||INK,toks=[];let b=false,it=!!o.i;
    String(html??'').split(/(<\/?(?:b|i|strong|em)>)/i).forEach(part=>{const m=part.match(/^<(\/?)(b|i|strong|em)>$/i);
      if(m){const on=!m[1],t=m[2].toLowerCase();if(t==='b'||t==='strong')b=on;else it=on||!!o.i;return}
      cl(part).split(/(\s+)/).forEach(wd=>{if(wd)toks.push({wd,b:b||!!o.b,it})})});
    const sty=t=>t.b&&t.it?'bolditalic':t.b?'bold':t.it?'italic':'normal';let line=[],lw=0;
    const flush=()=>{while(line.length&&line[line.length-1].sp)line.pop();need(lh);let x=x0;line.forEach(t=>{font(sty(t),s,col);d.text(t.wd,x,y+s);x+=d.getTextWidth(t.wd)});y+=lh;line=[];lw=0};
    toks.forEach(t=>{font(sty(t),s,col);if(/^\s+$/.test(t.wd)){if(/\n/.test(t.wd)&&line.length){flush();return}if(line.length){line.push({...t,wd:' ',sp:1});lw+=d.getTextWidth(' ')}return}
      let tw=d.getTextWidth(t.wd);if(lw+tw>w&&line.length)flush();
      while(tw>w){let k=t.wd.length;while(k>1&&d.getTextWidth(t.wd.slice(0,k))>w)k--;line.push({...t,wd:t.wd.slice(0,k)});flush();t={...t,wd:t.wd.slice(k)};font(sty(t),s,col);tw=d.getTextWidth(t.wd)}
      line.push(t);lw+=tw});
    if(line.length)flush();y+=o.after??4;
  };
  const H2=t=>{y+=16;need(70);font('bold',15,ACC);d.text(cl(t),M,y+15);y+=20;d.setDrawColor(...LINE);d.setLineWidth(.8);d.line(M,y,PW-M,y);y+=10};
  const H3=t=>{y+=6;need(44);font('bold',12,INK);d.text(cl(t),M,y+12);y+=19};
  const bullet=(html,o={})=>{need(18);d.setFillColor(...ACC);d.circle(M+4,y+7.5,1.8,'F');rich(html,{x:M+16,w:CW-16,after:5,...o})};
  const rules=(n,x=M)=>{d.setDrawColor(...LINE);d.setLineWidth(.6);for(let i=0;i<n;i++){need(26);d.line(x,y+22,PW-M,y+22);y+=26}};
  const box=(x,yy)=>{d.setDrawColor(...MUT);d.setLineWidth(.8);d.rect(x,yy,10,10)};
  const fmtD=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
  const words=c=>{const out=[],seen=new Set();(c.t?c.t.words:(c.f.vocab||[])).forEach(w=>{const k=strip(w.es||'');if(k&&!seen.has(k)){seen.add(k);out.push(w)}});return out};
  const stu=!!p,who=p?(W()?.profile?.display||p.name||''):'',teacher=(p?p.teacher:A.settings?.teacherName)||'';
  const BR=CX.BRIEFS||{},answers=[],allWords=new Map(),tenses=[];

  /* ---- cover ---- */
  d.setFillColor(...DARK);d.rect(0,0,PW,PH*.56,'F');
  font('bold',11,GOLD);d.text('CUADERNO',M,M+20);
  font('bold',46,[255,255,255]);d.text('Workbook',M,250);
  font('normal',20,[255,255,255]);d.splitTextToSize(cl(B.title),CW).slice(0,3).forEach((l,i)=>d.text(l,M,292+i*26));
  if(B.level){font('bold',11,GOLD);d.text(cl('LEVEL  '+B.level),M,PH*.56-40)}
  y=PH*.56+46;
  const field=(k,v)=>{font('bold',10,MUT);d.text(k.toUpperCase(),M,y);font('normal',15,INK);if(v)d.text(cl(v),M,y+22);else{d.setDrawColor(...LINE);d.line(M,y+24,M+300,y+24)}y+=54};
  field('Name',who);if(teacher)field('Teacher',teacher);
  font('normal',10.5,MUT);
  d.splitTextToSize(cl(stu?`This copy has the ${B.ch.length} lesson${B.ch.length===1?'':'s'} you have reached so far, out of ${B.total} in the course. Download it again after each session to add the new chapters. Edition of ${fmtD(Date.now())}.`:`Complete course: ${B.ch.length} lessons, with answers at the back. Edition of ${fmtD(Date.now())}.`),CW).forEach(l=>{d.text(l,M,y);y+=15});

  /* ---- how to use it ---- */
  lab='How to use this workbook';page();
  H2('How to use this workbook');
  [ '<b>One chapter for each lesson</b>, in the same order as your course.',
    '<b>In class, keep the chapter open.</b> "In class, step by step" follows the plan your teacher teaches from, so you can see each step and the Spanish you will hear and say.',
    '<b>After the lesson</b>, read "How it works" and "Watch out" again, learn the words, then do the practice. The answers are at the back of the book.',
    '<b>Use "Check yourself"</b> to see whether you are ready to move on. If something is not there yet, practise that topic in the app or ask your teacher.',
    '<b>Write in it.</b> Every chapter ends with space for your own notes.',
    stu?'<b>Your workbook grows with you.</b> After each session your teacher confirms, download it again to get the new chapter.':'<b>Students get the same chapters</b>, but only for the lessons you have completed with them, plus the next session you have set for them.'
  ].forEach(x=>bullet(x,{s:11.5}));
  if(B.objectives.length){H2('What this course will help you do');B.objectives.forEach(o=>bullet(o,{s:11.5}))}

  /* ---- contents: pages kept now, filled in at the end ---- */
  const rows=B.ch.length+new Set(B.ch.map(c=>c.mod)).size+3,per=Math.floor((BOT-M-50)/19),tocFirst=d.getNumberOfPages()+1,tocN=Math.max(1,Math.ceil(rows/per));
  lab='Contents';for(let i=0;i<tocN;i++)page();
  const starts=[];

  /* ---- chapters ---- */
  B.ch.forEach(c=>{
    const f=c.f,u=f.u,br=u?BR[u.id]:null,ws=words(c).filter(w=>!allWords.has(strip(w.es)));
    lab=`Unit ${c.n}: ${plain(f.title)}`;page();starts.push(['ch',c,d.getNumberOfPages()]);
    ws.forEach(w=>{const k=strip(w.es);if(!allWords.has(k))allWords.set(k,{es:w.es,en:w.en,n:c.n})});
    (u?.drill?.t||[]).forEach(t=>{if(!tenses.includes(t))tenses.push(t)});
    d.setFillColor(...DARK);d.rect(0,0,PW,136,'F');
    font('bold',9.5,GOLD);d.text(cl(`UNIT ${c.n}  ·  ${lvName(f.level)||''}  ·  ${c.mod}`).toUpperCase().slice(0,90),M,46);
    font('bold',22,[255,255,255]);d.splitTextToSize(cl(f.title),CW).slice(0,2).forEach((l,i)=>d.text(l,M,80+i*27));
    y=160;
    if(c.st==='next'){const h=44;d.setFillColor(...SOFT);d.roundedRect(M,y,CW,h,6,6,'F');font('bold',10.5,ACC);d.text('YOUR NEXT SESSION',M+14,y+18);font('normal',10.5,INK);d.text(cl('Read it before class and keep it open while you learn. It opens in the app after the session.'),M+14,y+33);y+=h+10}

    if(f.can){H2('By the end of this lesson you can');rich(f.can,{s:12.5})}
    if(br?.why)rich('<b>Why it matters.</b> '+br.why,{s:10.5,c:MUT});

    if(f.ex?.length){H2('Key phrases');f.ex.forEach(([es,en])=>{need(36);rich(es,{b:1,s:12,after:0});if(en)rich(en,{s:10,c:MUT,after:8})})}

    H2('In class, step by step');
    rich('Follow along. These are the steps your teacher takes, in order, with the Spanish you will hear and say.',{s:10.5,c:MUT,after:8});
    wbSteps(f,ws).forEach((s,i)=>{
      need(50);d.setFillColor(...ACC);d.circle(M+9,y+9,9,'F');font('bold',10,[255,255,255]);d.text(String(i+1),M+9,y+12.5,{align:'center'});
      font('bold',12,INK);const nm=cl(s.n),nw=d.getTextWidth(nm);d.text(nm,M+26,y+13);font('normal',10,MUT);d.text(`${s.m} min`,M+34+nw,y+13);
      y+=22;const nt=wbStepNote(s.n);if(nt)rich(nt,{x:M+26,w:CW-26,s:10,c:MUT,i:1,after:3});
      s.say.forEach(l=>{const en=wbTrans(l);need(18);rich(`<b>${l}</b>${en?'   '+en.replace(/</g,''):''}`,{x:M+26,w:CW-26,s:10.5,after:2})});
      y+=8;
    });

    const notes=(f.notes||[]).filter(Boolean),gram=lines(f.grammar||'');
    if(notes.length||gram.length){H2('How it works');notes.forEach(n=>bullet(u?n:esc(n)));gram.forEach(n=>bullet(esc(n)))}
    if(f.pit?.length){H2('Watch out');f.pit.forEach(x=>bullet(x))}
    if(br?.qs?.length){H2('Questions people often ask');br.qs.forEach(([q,a])=>{need(40);rich(q,{b:1,s:11,after:1});rich(a,{s:10.5,c:MUT,after:8})})}

    if(ws.length){H2('Words for this lesson');const cw=CW*.46;
      ws.forEach(w=>{need(22);font('bold',11,INK);const a=d.splitTextToSize(cl(w.es),cw-10);font('normal',10.5,MUT);const b=d.splitTextToSize(cl(w.en),CW-cw);const n=Math.max(a.length,b.length);need(n*14+6);
        font('bold',11,INK);a.forEach((l,i)=>d.text(l,M,y+12+i*14));font('normal',10.5,MUT);b.forEach((l,i)=>d.text(l,M+cw,y+12+i*14));y+=n*14+4;d.setDrawColor(...LINE);d.setLineWidth(.4);d.line(M,y,PW-M,y);y+=4})}

    const les=stu?(p.lessons||[]).filter(l=>l.key===c.key&&l.status==='done'&&(l.summary||l.hw)):[];
    if(les.length){H2('Your teacher’s notes');les.forEach(l=>{if(l.date)rich(fmtLong(l.date),{s:10,c:MUT,after:2});if(l.summary)rich(esc(l.summary),{s:11});if(l.hw)rich('<b>Homework:</b> '+esc(l.hw),{s:11,after:8})})}

    /* practice, with answers collected for the key */
    const ex=[];
    const gaps=(f.ex||[]).map(([es,en])=>({g:wbGap(es),en})).filter(x=>x.g);
    if(gaps.length)ex.push({t:'Fill the gap',hint:'Write the missing word. The English is there to help.',items:gaps.map(x=>({q:x.g.q,sub:x.en,a:x.g.a}))});
    const wq=ws.filter(w=>w.en).slice(0,12);
    if(wq.length>=3)ex.push({t:'Say it in Spanish',hint:'Write the Spanish word.',items:wq.map(w=>({q:w.en,a:w.es,line:1}))});
    const fix=(f.pit||[]).map(x=>plain(x).match(/^\s*[“"]([^”"]+)[”"]\s*(?:->|→)\s*(.+)$/)).filter(Boolean);
    if(fix.length)ex.push({t:'Spot the mistake',hint:'Each sentence has a common mistake. Write it correctly.',items:fix.map(m=>({q:m[1],a:m[2],line:1}))});
    const qs=[...new Set([...(f.ex||[]).map(e=>e[0]),...wbSteps(f,ws).flatMap(s=>s.say)].map(s=>String(s).split(/\s+[—–]\s+/)[0].trim()).filter(s=>/\?\s*$/.test(s)&&s.length>6))].slice(0,5);
    ex.push({t:'Your turn',hint:qs.length?'Answer these questions about yourself, in full sentences. Then write a few sentences of your own.':'Write a few sentences of your own using what you learnt in this lesson.',items:qs.map(q=>({q,line:1})),write:f.can?`Show that you can ${plain(f.can).replace(/\.\s*$/,'').replace(/^./,ch=>ch.toLowerCase())}`:''});
    H2('Practice');
    ex.forEach((e,ei)=>{H3(`Exercise ${ei+1}. ${e.t}`);rich(e.hint,{s:10,c:MUT,i:1,after:6});
      e.items.forEach((it,ii)=>{need(it.line?40:34);font('bold',10.5,ACC);d.text(`${ii+1}`,M,y+11);rich(it.q,{x:M+18,w:CW-18,s:11,after:it.sub?0:2});if(it.sub)rich(it.sub,{x:M+18,w:CW-18,s:9.5,c:MUT,after:2});if(it.line)rules(1,M+18);y+=4});
      if(e.write){rich(e.write+'.',{s:10.5,after:2});rules(6)}
      const a=e.items.filter(it=>it.a);if(a.length)answers.push({c,ex:ei+1,t:e.t,a:a.map((it,ii)=>[e.items.indexOf(it)+1,it.a])})});

    if(u?.hw){H2('Homework');rich(u.hw,{s:11.5})}

    H2('Check yourself');rich('Tick each one when you can do it without looking.',{s:10,c:MUT,i:1,after:6});
    const ticks=[...(f.can?[`I can ${plain(f.can).replace(/^./,ch=>ch.toLowerCase())}`]:[]),...(f.ex||[]).slice(0,6).map(e=>`I can say and understand: <b>${e[0]}</b>`),...(ws.length?[`I know the ${ws.length} words for this lesson.`]:[])];
    ticks.forEach(t=>{need(20);box(M,y+2);rich(t,{x:M+20,w:CW-20,s:11,after:6})});

    if(y+26*6>BOT)page();H2('My notes');d.setDrawColor(...LINE);d.setLineWidth(.6);while(y+26<=BOT){d.line(M,y+22,PW-M,y+22);y+=26}
  });

  /* ---- words A to Z ---- */
  if(allWords.size){lab='Words A to Z';page();starts.push(['Words A to Z',null,d.getNumberOfPages()]);H2('Words A to Z');
    rich('Every word in this workbook. The number is the unit where it first appears.',{s:10,c:MUT,after:8});
    const cw=CW*.44;[...allWords.values()].sort((a,b)=>wbKey(a.es.replace(/^(el|la|los|las|un|una) /i,'')).localeCompare(wbKey(b.es.replace(/^(el|la|los|las|un|una) /i,'')),'es')).forEach(w=>{
      font('bold',10.5,INK);const a=d.splitTextToSize(cl(w.es),cw-10);font('normal',10,MUT);const b=d.splitTextToSize(cl(w.en),CW-cw-40);const n=Math.max(a.length,b.length);need(n*13+4);
      font('bold',10.5,INK);a.forEach((l,i)=>d.text(l,M,y+11+i*13));font('normal',10,MUT);b.forEach((l,i)=>d.text(l,M+cw,y+11+i*13));d.text(String(w.n),PW-M,y+11,{align:'right'});y+=n*13+4})}

  /* ---- verb tables for the tenses this book teaches ---- */
  const vb=['hablar','comer','vivir','ser','estar','tener','ir','hacer'].map(i=>VERBS.find(v=>v.inf===i)).filter(Boolean);
  if(tenses.length&&vb.length){lab='Verb tables';page();starts.push(['Verb tables',null,d.getNumberOfPages()]);H2('Verb tables');
    rich('The tenses taught in this workbook, for three regular verbs (-ar, -er, -ir) and five common irregular ones.',{s:10,c:MUT,after:8});
    const lw=96,cols=4,cw=(CW-lw)/cols;
    tenses.forEach(t=>{const tn=(TENSES.find(x=>x.id===t)?.n||t)+(t==='subj'?'':' tense');need(170);H3(tn);
      for(let s=0;s<vb.length;s+=cols){const set=vb.slice(s,s+cols).map(v=>({v,f:conj(v,t)})).filter(x=>x.f?.length===6);if(!set.length)continue;need(7*15+14);
        font('bold',10,ACC);set.forEach((x,i)=>d.text(cl(x.v.inf),M+lw+i*cw,y+10));y+=16;
        PERS.forEach((pr,pi)=>{font('normal',9,MUT);d.text(cl(pr),M,y+10);font('normal',10,INK);set.forEach((x,i)=>d.text(cl(x.f[pi]||''),M+lw+i*cw,y+10));y+=15});y+=12}});
  }

  /* ---- answer key ---- */
  if(answers.length){lab='Answers';page();starts.push(['Answers',null,d.getNumberOfPages()]);H2('Answers');
    let last=null;answers.forEach(a=>{if(a.c!==last){last=a.c;H3(`Unit ${a.c.n}: ${plain(a.c.f.title)}`)}
      rich(`<b>Exercise ${a.ex}. ${a.t}</b>`,{s:10.5,c:ACC,after:2});rich(a.a.map(([n,x])=>`<b>${n}</b> ${esc(plain(x))}`).join('     '),{s:10.5,after:8})})}

  /* ---- contents ---- */
  {let pg=tocFirst,yy=M;d.setPage(pg);const nl=()=>{if(yy+19>BOT){pg++;d.setPage(pg);yy=M}};
    font('bold',15,ACC);d.text('Contents',M,yy+15);yy+=30;let mod=null;
    starts.forEach(([k,c,n])=>{if(k==='ch'&&c.mod!==mod){mod=c.mod;nl();yy+=4;font('bold',9.5,MUT);d.text(cl(mod).toUpperCase().slice(0,80),M,yy+12);yy+=19}
      nl();const t=k==='ch'?cl(`${c.n}.  ${c.f.title}`):cl(k);font(k==='ch'?'normal':'bold',11,INK);const tt=d.splitTextToSize(t,CW-60)[0],tw=d.getTextWidth(tt);d.text(tt,M,yy+12);
      if(k==='ch'&&c.st==='next'){font('bold',8.5,ACC);d.text('NEXT SESSION',M+tw+10,yy+12)}
      font('normal',11,MUT);d.text(String(n),PW-M,yy+12,{align:'right'});yy+=19})}

  /* ---- running footer ---- */
  const N=d.getNumberOfPages();for(let i=2;i<=N;i++){d.setPage(i);d.setDrawColor(...LINE);d.setLineWidth(.5);d.line(M,PH-44,PW-M,PH-44);font('normal',8.5,MUT);d.text(cl(`${B.title}  ·  ${foot[i]||''}`).slice(0,95),M,PH-30);d.text(String(i),PW-M,PH-30,{align:'right'})}
  return d.output('blob');
}
ACT.workbook=async(cid,btn)=>{
  if(!A.dl){toast('Downloads aren’t available in this view');return}
  const p=A.role==='teacher'&&!A.preview?null:P(),B=wbBook(cid,p);
  if(!B){toast('Course not found');return}
  if(!B.ch.length){toast(p?'Your workbook starts after your first session with your teacher.':'This course has no lessons yet.');return}
  const old=btn?.innerHTML;if(btn){btn.disabled=true;btn.textContent='Making workbook…'}
  const quit=e=>/declin|cancel|abort|denied|refus/i.test(String(e?.code||'')+String(e?.message||''));
  try{
    await wbLoad();const b=await makeWorkbook(cid,p);if(!b)throw new Error('empty');
    const fn=(B.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase()||'course')+'-workbook.pdf';
    try{await A.dl.save({filename:fn,data:b})}catch(e){if(quit(e))throw e;await A.dl.save({filename:fn,data:new Uint8Array(await b.arrayBuffer())})}
  }catch(e){if(!quit(e))toast('Couldn’t make the workbook this time')}
  if(btn){btn.disabled=false;btn.innerHTML=old}
};

/* ======================= PRACTICE ENGINE =======================
   Every question is built from material the student has unlocked (or, for a teacher try-out, the chosen lesson).
   Workouts mix question types; games are timed or tactile. Mistakes come back at the end of a workout. */

/* ---------- sound (synthesised, no files) ---------- */
let AC=null;
function sfx(kind){
  if(A.ui.mute)return;
  try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){return}
  const seq={ok:[[660,0,.09],[990,.08,.14]],no:[[220,0,.16],[180,.12,.2]],tap:[[520,0,.04]],done:[[523,0,.12],[659,.11,.12],[784,.22,.12],[1047,.33,.3]],flip:[[440,0,.05]]}[kind]||[];
  seq.forEach(([f,t,d])=>{const o=AC.createOscillator(),g=AC.createGain();o.type=kind==='no'?'triangle':'sine';o.frequency.value=f;const s=AC.currentTime+t;g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(kind==='tap'||kind==='flip'?.06:.16,s+.015);g.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(g).connect(AC.destination);o.start(s);o.stop(s+d+.02)});
}
ACT.mute=()=>{A.ui.mute=!A.ui.mute;saveUI();render()};
const confetti=()=>`<div class="confetti" aria-hidden="true">${Array.from({length:44},(_,i)=>`<i style="left:${(i*37)%100}%;background:${['#5b3ff0','#ffc22e','#ff6b5e','#16b47f','#2b8cf0'][i%5]};animation-delay:${(i%11)*.06}s;transform:rotate(${i*29}deg)"></i>`).join('')}</div>`;

/* ---------- material: always the student's own taught topics (see pool() in the model) ---------- */
const PUNC=/[¿¡?!.,;:«»"“”()…]/g;
const toks=s=>String(s).replace(PUNC,' ').split(/\s+/).filter(Boolean);
const tnorm=s=>toks(s).join(' ').toLowerCase();
const ART=/^(el|la|los|las|un|una|unos|unas)\s+/i;
const bareWord=w=>String(w.es).replace(ART,'').trim();
function mcq(prompt,right,wrongs,skill,o={}){const opts=shuffle([right,...shuffle([...new Set(wrongs.filter(x=>x&&x!==right))]).slice(0,3)]);return{t:'mc',prompt,opts,ans:opts.indexOf(right),skill,...o}}

/* ---------- question builders: each question keeps the topic (path lesson) it came from ---------- */
function vocabQs(ws,n){
  const out=[];shuffle(ws).slice(0,n).forEach((w,i)=>{const others=ws.filter(x=>x!==w);const r=i%3,o={k:w.k,key:w.key,say:w.es};
    if(r===0||others.length<2)out.push(mcq(w.en,w.es,others.map(x=>x.es),'vocab',{sub:'Choose the Spanish',...o}));
    else if(r===1)out.push(mcq(w.es,w.en,others.map(x=>x.en),'vocab',{sub:'What does this mean?',speakIt:true,...o}));
    else out.push({t:'type',prompt:w.en,sub:'Write it in Spanish',answers:[w.es,bareWord(w)],skill:'vocab',...o})});
  return out;
}
function buildQs(ph,n,listen){
  const ok=buildable(ph);if(!ok.length)return[];
  const pool=[...new Set(ph.flatMap(x=>toks(x.es)))];
  return shuffle(ok).slice(0,n).map(x=>{const words=toks(x.es),extra=shuffle(pool.filter(t=>!words.some(w=>w.toLowerCase()===t.toLowerCase()))).slice(0,Math.min(3,Math.max(1,7-words.length)));
    return{t:'build',prompt:listen?'':x.en,sub:listen?'Tap what you hear':'Build the sentence in Spanish',bank:shuffle([...words,...extra]),answer:tnorm(x.es),full:x.es,skill:listen?'listening':'building',say:x.es,audio:listen?x.es:'',key:x.key}});
}
function gapQs(ph,ws,n){
  const out=[];const pool=[...new Set([...ph.flatMap(x=>toks(x.es)),...ws.map(bareWord).filter(w=>!/\s/.test(w))])];
  shuffle(ph).forEach(x=>{if(out.length>=n)return;const all=toks(x.es),ts=all.filter(t=>t.length>=3);if(!ts.length||all.length<3)return;
    const srt=[...ts].sort((a,b)=>b.length-a.length),target=srt[Math.random()<.5?0:Math.min(1,srt.length-1)];
    const i=x.es.indexOf(target);if(i<0)return;
    const wrong=pool.filter(t=>t.toLowerCase()!==target.toLowerCase()).sort((a,b)=>Math.abs(a.length-target.length)-Math.abs(b.length-target.length)).slice(0,6);
    if(wrong.length<2)return;
    const q=mcq('',target,shuffle(wrong).slice(0,3),'reading',{sub:'Complete the sentence',say:x.es,en:x.en,key:x.key,full:x.es});q.t='gap';q.before=x.es.slice(0,i);q.after=x.es.slice(i+target.length);out.push(q)});
  return out;
}
function spellQs(ws,n){
  return shuffle(spellable(ws)).slice(0,n).map(w=>{const b=bareWord(w).toLowerCase(),extra=shuffle('aeiourslntcd'.split('').filter(c=>!b.includes(c))).slice(0,2);
    return{t:'spell',prompt:w.en,sub:'Unscramble the letters',bank:shuffle([...b.split(''),...extra]),answer:b,skill:'vocab',k:w.k,key:w.key,say:w.es}});
}
function readQs(ph,n){return ph.length<2?[]:shuffle(ph).slice(0,n).map(x=>mcq(x.es,x.en,ph.filter(y=>y!==x).map(y=>y.en),'reading',{sub:'Read it. What does it mean?',say:x.es,key:x.key}))}
function listenQs(ph,n){if(!A.tts||ph.length<2)return[];return shuffle(ph).slice(0,n).map(x=>mcq('',x.es,ph.filter(y=>y!==x).map(y=>y.es),'listening',{sub:'Listen. Which sentence did you hear?',audio:x.es,key:x.key}))}
/* verbs: only regular ones for a tense, plus irregular verbs the student has been taught as words */
function verbsFor(m,t){const taught=new Set(m.ws.map(w=>strip(bareWord(w))));return VERBS.filter(v=>conj(v,t)&&(!isIrr(v,t)||taught.has(strip(v.inf))))}
function conjQs(m,n){
  const out=[];const ts=m.ts.filter(t=>t.tenses.length);if(!ts.length)return out;
  for(let i=0;out.length<n&&i<n*3;i++){const tp=pick(ts),t=pick(tp.tenses),vs=verbsFor(m,t);if(!vs.length)break;const v=pick(vs),f=conj(v,t),pi=pick([0,1,2,3,5]);if(!f?.[pi])continue;
    const tn=TENSES.find(x=>x.id===t)?.n||t,o={key:tp.key,say:`${PERS[pi]} ${f[pi]}`,why:`${v.inf} (${v.en}), ${tn.toLowerCase()}: ${PERS.map((p,j)=>f[j]?p+' '+f[j]:'').filter(Boolean).join(', ')}`};
    if(i%2)out.push({t:'type',prompt:`${PERS[pi]} · ${v.inf}`,sub:`${tn} of “${v.en}”`,answers:[f[pi]],skill:'grammar',...o});
    else out.push(mcq(`${PERS[pi]} ___ (${v.inf})`,f[pi],f.filter((x,j)=>j!==pi&&x),'grammar',{sub:`${tn}: choose the right form`,...o}))}
  return out;
}
function grammarQs(m,n){
  const out=[];
  m.ts.forEach(tp=>tp.contrasts.forEach(cid=>{const c=CONTRASTS.find(x=>x.id===cid);if(c)shuffle(c.q).slice(0,5).forEach(([s,opts,a,why])=>out.push({t:'mc',prompt:s.replace('___','_____'),opts,ans:a,skill:'grammar',sub:c.n,why,say:s.replace('___',opts[a]),key:tp.key}))}));
  out.push(...conjQs(m,Math.max(4,n-out.length)));
  m.sets.filter(x=>x.type==='mcq').forEach(x=>x.items.forEach(q=>out.push(mcq(q.q,q.a,q.w,'grammar',{sub:x.title,key:x.key||''}))));
  return shuffle(out).slice(0,n);
}
function translateQs(m,n){
  const short=shuffle(m.ph.filter(x=>toks(x.es).length<=5)),long=shuffle(m.ph.filter(x=>toks(x.es).length>5)),out=[];
  short.slice(0,Math.ceil(n/2)).forEach(x=>out.push({t:'type',prompt:x.en,sub:'Translate into Spanish',answers:[x.es],sent:true,skill:'building',say:x.es,key:x.key}));
  [...long,...short.slice(Math.ceil(n/2))].slice(0,n-out.length).forEach(x=>out.push(mcq(x.es,x.en,m.ph.filter(y=>y!==x).map(y=>y.en),'building',{sub:'Translate into English',say:x.es,key:x.key})));
  return shuffle(out);
}
function dialogueQs(m,n){
  const rs=m.dlg.map(d=>d[1].es);
  return shuffle(m.dlg).slice(0,n).map(([a,b])=>mcq(a.es,b.es,[...rs,...m.ph.filter(x=>!isQ(x.es)).map(x=>x.es)],'conversation',{sub:'Someone says this. Choose the best reply.',en:a.en,say:a.es,speakIt:true,why:`${b.es} = ${b.en}`,key:a.key}));
}
/* mistakes the student hasn't fixed yet, asked again; two right answers clear one */
function mistakeQs(w,m,n){
  const open=Object.entries(w.wrong||{}).filter(([,x])=>!x.fixed&&(!m.key||x.key===m.key)).sort((a,b)=>(b[1].n-a[1].n)||(b[1].last-a[1].last)).slice(0,n);
  const es=[...m.ws.map(x=>x.es),...m.ph.map(x=>x.es)],en=[...m.ws.map(x=>x.en),...m.ph.map(x=>x.en)];
  return open.map(([sig,x])=>{const isEn=en.includes(x.a)&&!es.includes(x.a),others=[...new Set([...(isEn?en:es),...open.map(o=>o[1].a)])];
    return mcq(x.q||'Which one is right?',x.a,others.filter(y=>y!==x.a),x.sk||'vocab',{sub:`You missed this ${x.n>1?x.n+' times':'before'}${x.g?`: you answered “${x.g}”`:''}`,key:x.key,sig,say:isEn?'':x.a})});
}
function matchQ(ws){const s=shuffle(ws).slice(0,5);return{t:'match',prompt:'Tap the matching pairs',skill:'vocab',pairs:s.map(w=>[w.es,w.en,w.k,w.key]),L:shuffle(s.map((_,i)=>i)),R:shuffle(s.map((_,i)=>i)),done:[],pickL:null,miss:[]}}
const fill=(qs,n,...more)=>{for(const f of more){if(qs.length>=n)break;qs.push(...f(n-qs.length))}return qs};

/* ---------- start a session. o.kind: a category, a game, 'lesson' (one topic), 'mix', 'review' or 'custom'. o.key narrows to one topic ---------- */
function startQuiz(o){
  const teacher=!!o.teacher;
  const p=teacher?{unlocked:o.key?{[o.key]:{at:0}}:{},practice:Object.values(A.library).filter(x=>x.kind==='practice'),lessons:[]}:P();
  if(!p)return null;
  const kind=o.kind,key=o.key||'',m=pool(p,key),ws=m.ws,ph=m.ph;m.key=key;
  const tname=key?(m.ts[0]?.title||titleOf(key,p.content?p:null)):'';
  const T=(s)=>tname?`${s}: ${tname}`:s;
  let qs=[],title=T(gameName(kind));
  if(o.kind!=='custom'&&o.kind!=='review'&&!m.ts.length&&!ws.length)return null;
  if(kind==='lesson'||kind==='mix'){
    if(kind==='lesson'&&!key)return null;title=kind==='mix'?'Mixed revision':tname;
    qs=[...vocabQs(ws,4),...buildQs(ph,3),...gapQs(ph,ws,2),...spellQs(ws,1),...grammarQs(m,3),...readQs(ph,1),...(A.tts?buildQs(ph,1,true):[])];
    qs=shuffle(qs);fill(qs,14,n=>vocabQs(ws,n),n=>readQs(ph,n),n=>gapQs(ph,ws,n),n=>translateQs(m,n));if(ws.length>=4)qs.push(matchQ(ws));}
  else if(kind==='custom'){const x=(teacher?Object.values(A.library):p.practice||[]).find(y=>y.id===o.id);if(!x)return null;title=x.title;
    if(x.type==='vocab'){const w2=x.items.map(w=>({...w,k:strip(w.es),key:x.key||''}));qs=shuffle([...vocabQs(w2,Math.min(10,w2.length)),...spellQs(w2,3)]);if(w2.length>=4)qs.push(matchQ(w2))}
    else qs=shuffle(x.items).map(q=>mcq(q.q,q.a,q.w,x.type==='reading'?'reading':'grammar',{sub:x.type==='reading'?'Answer from the text':x.title,passage:x.type==='reading'?x.passage:'',key:x.key||''}))}
  else if(kind==='vocab'){qs=shuffle([...vocabQs(ws,8),...spellQs(ws,3)]);if(ws.length>=4)qs.push(matchQ(ws),matchQ(ws))}
  else if(kind==='grammar'){qs=grammarQs(m,10);fill(qs,12,n=>buildQs(ph,n))}
  else if(kind==='building'){qs=shuffle([...buildQs(ph,6),...translateQs(m,5)])}
  else if(kind==='reading'){qs=shuffle([...readQs(ph,5),...gapQs(ph,ws,5),...m.sets.filter(x=>x.type==='reading').flatMap(x=>x.items.slice(0,3).map(q=>mcq(q.q,q.a,q.w,'reading',{sub:'Answer from the text',passage:x.passage,key:x.key||''})))])}
  else if(kind==='listening'){qs=shuffle([...listenQs(ph,6),...buildQs(ph,5,true)])}
  else if(kind==='review'){title=T('Fix your mistakes');const w=W();qs=mistakeQs(w,m,12);if(qs.length<6){const ww=w.words||{};const weak=ws.filter(x=>ww[x.k]&&ww[x.k].n>ww[x.k].ok);qs.push(...vocabQs(weak,8-qs.length))}if(!qs.length)return null}
  else if(kind==='build'){qs=buildQs(ph,10)}
  else if(kind==='spell'){qs=spellQs(ws,10)}
  else if(kind==='gap'){qs=gapQs(ph,ws,10)}
  else if(kind==='conj'){qs=conjQs(m,12)}
  else if(kind==='translate'){qs=translateQs(m,10)}
  else if(kind==='dialogue'){qs=dialogueQs(m,8)}
  else if(kind==='match'){if(ws.length<4)return null;qs=[matchQ(ws),matchQ(ws),matchQ(ws),matchQ(ws)]}
  else if(kind==='flash'){if(!ws.length)return null;return base(o,{mode:'flash',title:T('Flashcards'),cards:shuffle(ws).slice(0,20),i:0,flip:false})}
  else if(kind==='speed'){const src=[...ws.map(w=>({es:w.es,en:w.en,k:w.k,key:w.key})),...ph.filter(x=>toks(x.es).length<=5)];if(src.length<4)return null;return base(o,{mode:'speed',title,src,score:0,end:0,cur:null,flash:''})}
  else if(kind==='memory'){if(ws.length<4)return null;const s=shuffle(ws).slice(0,ws.length>=8?8:ws.length>=6?6:4);return base(o,{mode:'memory',title,cards:shuffle(s.flatMap((w,i)=>[{p:i,t:w.es,k:w.k,key:w.key},{p:i,t:w.en,k:w.k,key:w.key}])),up:[],got:[],moves:0,lock:false})}
  qs=qs.filter(Boolean);if(!qs.length)return null;
  return base(o,{mode:'quiz',title,qs:qs.slice(0,16),i:0,state:'ask',choice:null,picked:[]});
}
function base(o,x){return{opt:o,kind:o.kind,key:o.key||'',teacher:!!o.teacher,asg:o.asg,rec:o.rec||'',game:GAMES.some(g=>g.id===o.kind),ok:0,n:0,combo:0,best:0,xp:0,tally:{},words:{},tp:{},wrong:{},retries:0,missed:[],start:Date.now(),...x}}
SV.quiz=()=>gate()||quizHTML();

/* ---------- scoring: skill, word, topic and mistake records ---------- */
function given(q,x){if(!q.qs)return'';if(x.t==='type')return A.d.qtyped||'';if(x.opts)return q.choice!=null?x.opts[q.choice]:'';if(x.bank)return q.picked.map(i=>x.bank[i]).join(x.t==='spell'?'':' ');return''}
function mark(q,x,ok,g){
  q.tally=q.tally||{};q.words=q.words||{};q.tp=q.tp||{};q.n=q.n||0;q.n++;const s=q.tally[x.skill]||(q.tally[x.skill]={ok:0,n:0});s.n++;
  if(x.k){const w=q.words[x.k]||(q.words[x.k]={ok:0,n:0});w.n++;if(ok)w.ok++}
  if(x.key!=null&&x.key!==''){const t=q.tp[x.key]||(q.tp[x.key]={ok:0,n:0,bits:''});t.n++;if(ok)t.ok++;t.bits+=ok?'1':'0'}
  const ans=x.full||(x.t==='type'?x.answers?.[0]:x.t==='spell'?x.say:x.opts?.[x.ans])||x.a;
  const sig=x.sig||(ans?strip((x.prompt||x.en||x.audio||'')+'|'+ans).slice(0,90):'');
  if(sig){const r=q.wrong[sig]||(q.wrong[sig]={q:x.prompt||(x.audio?'(listening) '+x.audio:x.en)||'',a:ans,key:x.key||'',sk:x.skill,bad:0,good:0});if(ok)r.good++;else{r.bad++;r.g=g!=null?g:given(q,x)}}
  if(ok){q.ok++;s.ok++;q.combo++;q.best=Math.max(q.best,q.combo);q.xp+=10+Math.min(q.combo-1,5)*2;sfx('ok')}
  else{q.combo=0;sfx('no');const lbl=x.full||x.say||(x.t==='type'?x.answers?.[0]:x.opts?.[x.ans]);if(lbl&&!q.missed.includes(lbl))q.missed.push(lbl)}
}

/* ---------- render ---------- */
function topBar(q,frac){
  return`<div class="qtop"><button class="icon ghost" data-a="quizExit" aria-label="Stop practising">${ico('x')}</button><div class="prog" role="progressbar" aria-label="Progress" aria-valuenow="${Math.round(frac*100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.round(frac*100)}%"></span></div><span class="combo${q.combo>=2?' hot':''}" title="Answers in a row">${q.combo>=2?ico('flame')+q.combo:''}</span><span class="xp">${ico('star')}${q.xp}</span><button class="icon ghost" data-a="mute" aria-label="${A.ui.mute?'Turn sound on':'Turn sound off'}">${ico(A.ui.mute?'mute':'vol')}</button></div>`;
}
const speakers=t=>`<div class="row" style="justify-content:center;gap:14px"><button class="speak" data-a="say" data-v="${esc(t)}" aria-label="Play the sentence">${ico('vol')}</button><button class="speak slow" data-a="saySlow" data-v="${esc(t)}" aria-label="Play slowly">${ico('snail')}</button></div>`;
function quizHTML(){
  const q=A.quiz;if(!q)return`<div class="empty"><h3>No practice running</h3><button class="pri" data-a="go" data-v="${T()?'library':'practice'}">Back to practice</button></div>`;
  if(q.mode==='flash')return flashHTML(q);
  if(q.mode==='speed')return speedHTML(q);
  if(q.mode==='memory')return memoryHTML(q);
  const x=q.qs[q.i];if(!x)return endHTML(q);
  const locked=q.state!=='ask';let body='';
  if(x.t==='mc'||x.t==='gap'){
    const sent=x.t==='gap'?`<div><p class="qp">${esc(x.before)}<span class="gap">${q.choice!=null?esc(x.opts[q.choice]):'&nbsp;'}</span>${esc(x.after)}</p>${x.en?`<p class="muted" style="margin-top:6px">${esc(x.en)}</p>`:''}</div>`:'';
    body=`${x.passage?`<div class="card" style="box-shadow:none;white-space:pre-wrap;font-size:17px">${esc(x.passage)}</div>`:''}${x.audio?speakers(x.audio):''}${sent}<div class="opts${x.opts.every(o=>o.length<28)?' two':''}">${x.opts.map((o,i)=>`<button class="opt${locked?(i===x.ans?' right':i===q.choice?' wrong':''):''}" aria-pressed="${q.choice===i}" data-a="qPick" data-v="${i}"${locked?' disabled':''}><kbd>${i+1}</kbd>${esc(o)}</button>`).join('')}</div>`;
  }else if(x.t==='type'){
    body=`<form id="q-form"><input class="qin" id="q-in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Escribe en español…" data-b="qtyped" value="${esc(A.d.qtyped||'')}"${locked?' disabled':''}></form><div class="row" style="justify-content:center">${['á','é','í','ó','ú','ñ','ü','¿','¡'].map(c=>`<button class="tl" style="min-height:44px;min-width:44px;padding:0 10px" data-a="qChar" data-v="${c}"${locked?' disabled':''}>${c}</button>`).join('')}</div>`;
  }else if(x.t==='build'||x.t==='spell'){
    const letter=x.t==='spell',st=locked?(q.state==='ok'?' ok':' no'):'';
    body=`${x.audio?speakers(x.audio):''}<div class="tray${st}${letter?'':' line2'}" aria-label="Your answer">${q.picked.map((bi,j)=>`<button class="tl${letter?' letter':''}" data-a="tRm" data-v="${j}"${locked?' disabled':''} aria-label="Remove ${esc(x.bank[bi])}">${esc(x.bank[bi])}</button>`).join('')||`<span class="hint" style="align-self:center;width:100%">${letter?'Tap the letters in order':'Tap the words below in order'}</span>`}</div>
     <div class="bank">${x.bank.map((t,bi)=>`<button class="tl${letter?' letter':''}${q.picked.includes(bi)?' used':''}" data-a="tAdd" data-v="${bi}"${locked||q.picked.includes(bi)?' disabled':''}>${esc(t)}</button>`).join('')}</div>`;
  }else if(x.t==='match'){
    body=`<div class="grid g2" style="gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))"><div class="opts">${x.L.map(i=>`<button class="opt${x.done.includes(i)?' right':''}" aria-pressed="${x.pickL===i}" data-a="mL" data-v="${i}"${x.done.includes(i)?' disabled':''}>${esc(x.pairs[i][0])}</button>`).join('')}</div><div class="opts">${x.R.map(i=>`<button class="opt${x.done.includes(i)?' right':''}${x.bad===i?' wrong':''}" data-a="mR" data-v="${i}"${x.done.includes(i)?' disabled':''}>${esc(x.pairs[i][1])}</button>`).join('')}</div></div>`;
  }
  const ans=x.t==='type'?x.answers[0]:x.t==='build'?x.full:x.t==='spell'?x.answer:x.opts?.[x.ans];
  const listen=x.say&&A.tts?`<button class="icon sm" data-a="say" data-v="${esc(x.say)}" aria-label="Listen">${ico('vol')}</button>`:'';
  const fb=q.state==='ok'?`<div class="qfb ok"><span>${ico('ok')}<span>${pick(['¡Muy bien!','¡Perfecto!','¡Eso es!','¡Genial!','¡Bravo!'])}${q.combo>=3?` · ${q.combo} in a row`:''}${x.why?`<p>${esc(x.why)}</p>`:''}</span></span><div class="row">${listen}<button class="pri qcheck" data-a="qNext" id="q-next">Continue</button></div></div>`
   :q.state==='no'?`<div class="qfb no"><span>${ico('x')}<span>Correct answer<p style="font:600 19px var(--round);color:inherit;margin-top:2px">${esc(ans||'')}</p>${x.why?`<p>${esc(x.why)}</p>`:''}${x.again?'':'<p class="small">This one comes back at the end.</p>'}</span></span><div class="row">${listen}<button class="qcheck no" data-a="qNext" id="q-next">Got it</button></div></div>`
   :x.t==='match'?'':`<div class="row" style="gap:10px;flex-wrap:nowrap"><button class="ghost" data-a="qSkip" style="flex:none">Skip</button><button class="pri qcheck" data-a="qCheck"${canCheck(q,x)?'':' disabled'}>Check</button></div>`;
  if(q.state==='ask'&&x.t==='type')afterRender.push(()=>$('#q-in')?.focus());else if(q.state!=='ask')afterRender.push(()=>$('#q-next')?.focus());
  const keys=x.t==='mc'||x.t==='gap'?'<kbd class="k">1</kbd>–<kbd class="k">4</kbd> choose · ':x.t==='build'||x.t==='spell'?'<kbd class="k">1</kbd>–<kbd class="k">9</kbd> pick · <kbd class="k">Backspace</kbd> undo · ':'';
  return`<div class="quiz">${topBar(q,q.i/q.qs.length)}<div><p class="qsub">${esc(x.sub||q.title)}${x.again?'<span class="tag">Try again</span>':''}</p>${x.prompt?`<p class="qp" style="margin-top:8px">${esc(x.prompt)}${x.speakIt&&A.tts?` <button class="icon sm ghost" data-a="say" data-v="${esc(x.say)}" aria-label="Listen">${ico('vol')}</button>`:''}</p>`:''}</div>${body}${fb}${x.t==='match'?'':`<p class="hint">${keys}<kbd class="k">Enter</kbd> ${q.state==='ask'?'check':'continue'}</p>`}</div>`;
}
function canCheck(q,x){if(x.t==='mc'||x.t==='gap')return q.choice!=null;if(x.t==='build'||x.t==='spell')return q.picked.length>0;return true}

/* ---------- workout actions ---------- */
ACT.qPick=v=>{const q=A.quiz;if(q.state!=='ask')return;q.choice=+v;sfx('tap');render()};
ACT.qChar=c=>{A.d.qtyped=(A.d.qtyped||'')+c;render()};
ACT.tAdd=v=>{const q=A.quiz;if(q.state!=='ask'||q.picked.includes(+v))return;q.picked.push(+v);sfx('tap');render()};
ACT.tRm=v=>{const q=A.quiz;if(q.state!=='ask')return;q.picked.splice(+v,1);render()};
ACT.qSkip=()=>{const q=A.quiz,x=q.qs[q.i];if(q.state!=='ask')return;mark(q,x,false);q.state='no';requeue(q,x);render()};
function requeue(q,x){
  if(x.t==='match'||x.again||q.retries>=5)return;q.retries++;
  const y={...x,again:true};if(x.opts){y.opts=shuffle(x.opts);y.ans=y.opts.indexOf(x.opts[x.ans])}if(x.bank)y.bank=shuffle(x.bank);q.qs.push(y);
}
ACT.qCheck=()=>{
  const q=A.quiz,x=q.qs[q.i];if(q.state!=='ask'||!canCheck(q,x))return;let ok;
  if(x.t==='mc'||x.t==='gap')ok=q.choice===x.ans;
  else if(x.t==='build')ok=tnorm(q.picked.map(i=>x.bank[i]).join(' '))===x.answer;
  else if(x.t==='spell')ok=q.picked.map(i=>x.bank[i]).join('')===x.answer;
  else{const g=norm(A.d.qtyped||'');if(!g){toast('Write your answer first');return}
    ok=x.answers.some(a=>{const f=norm(a),f2=f.replace(ART,'');return g===f||g===f2||strip(g)===strip(f)||strip(g)===strip(f2)});
    if(ok&&!x.answers.some(a=>norm(a)===g||norm(a).replace(ART,'')===g))x.why='Right! Watch the accents: '+x.answers[0]}
  mark(q,x,ok);q.state=ok?'ok':'no';if(!ok)requeue(q,x);
  if(ok&&x.say&&A.tts&&x.t!=='mc')setTimeout(()=>ACT.say(x.say),250);
  render();
};
document.addEventListener('submit',e=>{if(e.target.id==='q-form'){e.preventDefault();if(A.quiz?.state==='ask')ACT.qCheck()}});
ACT.qNext=()=>{const q=A.quiz;q.i++;q.state='ask';q.choice=null;q.picked=[];A.d.qtyped='';const x=q.qs[q.i];if(x?.audio)setTimeout(()=>ACT.say(x.audio),300);if(!x)sfx('done');render()};
ACT.mL=v=>{const x=A.quiz.qs[A.quiz.i];x.pickL=+v;x.bad=null;sfx('tap');render()};
ACT.mR=v=>{const q=A.quiz,x=q.qs[q.i];if(x.pickL==null){toast('Pick a Spanish word first');return}const L=x.pickL,ok=+v===L;
  if(ok){mark(q,{skill:"vocab",k:x.pairs[L][2],key:x.pairs[L][3],prompt:x.pairs[L][0],a:x.pairs[L][1]},!x.miss.includes(L),"");if(x.miss.includes(L))sfx('ok');x.done.push(L);x.pickL=null;x.bad=null;
    if(x.done.length===x.pairs.length)setTimeout(()=>{if(A.quiz!==q||q.qs[q.i]!==x)return;q.i++;q.state='ask';if(!q.qs[q.i])sfx('done');render()},450)}
  else{if(!x.miss.includes(L))x.miss.push(L);x.bad=+v;sfx('no')}
  render()};
ACT.saySlow=t=>{if(!A.tts)return;try{A.tts.speak(t,{language:'es',rate:.6})}catch(e){ACT.say(t)}};

/* ---------- flashcards ---------- */
function flashHTML(q){
  const c=q.cards[q.i];if(!c)return endHTML(q);
  return`<div class="quiz">${topBar(q,q.i/q.cards.length)}<p class="qsub">Card ${q.i+1} of ${q.cards.length} · say it out loud before you turn it over</p>
  <button class="fc${q.flip?' back':''}" data-a="flip">${q.flip?`${esc(c.es)}<small>${esc(c.ex||c.en)}</small>`:`${esc(c.en)}<small>Tap or press space to turn over</small>`}</button>
  ${q.flip?`<div class="grid g2" style="gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))">${A.tts?`<button class="sec full" data-a="say" data-v="${esc(c.es)}">${ico('vol')} Listen again</button>`:''}<button class="qcheck no" data-a="fcGrade" data-v="0">Still learning</button><button class="pri qcheck" data-a="fcGrade" data-v="1">I knew it</button></div>`:''}<p class="hint"><kbd class="k">Space</kbd> turn over · <kbd class="k">1</kbd> still learning · <kbd class="k">2</kbd> I knew it</p></div>`;
}
ACT.flip=()=>{const q=A.quiz;q.flip=!q.flip;sfx('flip');if(q.flip)ACT.say(q.cards[q.i].es);render()};
ACT.fcGrade=v=>{const q=A.quiz,c=q.cards[q.i];if(!q.flip)return;mark(q,{skill:"vocab",k:c.k,key:c.key,prompt:c.en,a:c.es},v==="1","");if(v!=='1'&&!c.again&&q.retries<6){q.retries++;q.cards.push({...c,again:true})}q.i++;q.flip=false;if(!q.cards[q.i])sfx('done');render()};

/* ---------- speed round: 60 seconds, does it match? ---------- */
let speedT=null;
function nextPair(q){const a=pick(q.src),same=Math.random()<.5,others=q.src.filter(x=>x.en!==a.en),b=same||!others.length?a:pick(others);q.cur={es:a.es,en:b.en,match:a.en===b.en,k:a.k,key:a.key,real:a.en}}
function speedHTML(q){
  if(q.end&&Date.now()>=q.end)return endHTML(q);
  if(!q.end)return`<div class="quiz"><div class="qtop"><button class="icon ghost" data-a="quizExit" aria-label="Stop">${ico('x')}</button><div style="flex:1"></div><button class="icon ghost" data-a="mute" aria-label="${A.ui.mute?'Turn sound on':'Turn sound off'}">${ico(A.ui.mute?'mute':'vol')}</button></div><div class="card done-card"><div class="medal" style="background:var(--coralS);box-shadow:0 7px 0 var(--coralE),0 0 0 10px var(--coralT);color:#fff">${ico('timer')}</div><h2>Speed round</h2><p class="muted" style="max-width:44ch">A Spanish word or phrase appears with a meaning. Does it match? Answer as many as you can in 60 seconds. Answers in a row earn bonus XP.</p><p class="hint"><kbd class="k">←</kbd> no · <kbd class="k">→</kbd> yes</p><button class="pri qcheck" style="max-width:320px" data-a="speedGo">${ico('play')} Start</button></div></div>`;
  const left=Math.max(0,Math.ceil((q.end-Date.now())/1000));
  return`<div class="quiz speed">${topBar(q,1-left/60)}<div class="clock" id="clock" style="--p:${left/60*100}"><b id="clock-n">${left}</b></div><div class="pair${q.flash?' flash-'+q.flash:''}"><span class="es">${esc(q.cur.es)}</span><span class="en">= ${esc(q.cur.en)} ?</span></div><div class="yn"><button class="no" data-a="speedAns" data-v="0">${ico('x')} No</button><button class="yes" data-a="speedAns" data-v="1">${ico('ok')} Yes</button></div><p class="hint"><kbd class="k">←</kbd> no · <kbd class="k">→</kbd> yes · ${q.score} right so far</p></div>`;
}
ACT.speedGo=()=>{const q=A.quiz;q.end=Date.now()+60000;q.start=Date.now();nextPair(q);sfx('tap');clearInterval(speedT);
  speedT=setInterval(()=>{const z=A.quiz;if(!z||z.mode!=='speed'||(A.view!=='quiz'&&A.view!=='trial')){clearInterval(speedT);return}const left=Math.max(0,Math.ceil((z.end-Date.now())/1000));if(left<=0){clearInterval(speedT);sfx('done');render();return}const c=$('#clock'),n=$('#clock-n');if(c){c.style.setProperty('--p',left/60*100);n.textContent=left}},250);render()};
ACT.speedAns=v=>{const q=A.quiz;if(!q.end||Date.now()>=q.end)return;const ok=(v==='1')===q.cur.match;mark(q,{skill:"vocab",k:q.cur.k,key:q.cur.key,prompt:q.cur.es,a:q.cur.real},ok,"");if(ok)q.score++;q.flash=ok?'ok':'no';nextPair(q);render();setTimeout(()=>{if(A.quiz===q){q.flash='';$('.pair')?.classList.remove('flash-ok','flash-no')}},180)};

/* ---------- memory match ---------- */
function memoryHTML(q){
  if(q.got.length===q.cards.length)return endHTML(q);
  return`<div class="quiz">${topBar(q,q.got.length/q.cards.length)}<div class="row sp"><p class="qsub">Find each Spanish word and its meaning</p><span class="pill">${q.moves} moves</span></div><div class="mem">${q.cards.map((c,i)=>{const up=q.up.includes(i),got=q.got.includes(i);return`<button class="mc${up?' up':''}${got?' got':''}${q.missI?.includes(i)?' miss':''}" data-a="memFlip" data-v="${i}"${got||up?' disabled':''} aria-label="${up||got?esc(c.t):'Hidden card '+(i+1)}">${up||got?esc(c.t):''}</button>`}).join('')}</div></div>`;
}
ACT.memFlip=v=>{const q=A.quiz,i=+v;if(q.lock||q.up.includes(i)||q.got.includes(i))return;q.up.push(i);sfx('flip');q.missI=null;
  if(q.up.length===2){q.moves++;const[a,b]=q.up.map(j=>q.cards[j]);
    if(a.p===b.p){q.got.push(...q.up);q.up=[];mark(q,{skill:"vocab",k:a.k,key:a.key},true);if(q.got.length===q.cards.length)sfx('done')}
    else{q.lock=true;q.combo=0;sfx('no');q.n++;q.missI=[...q.up];setTimeout(()=>{q.up=[];q.lock=false;q.missI=null;if(A.quiz===q)render()},900)}}
  render()};

/* ---------- results ---------- */
function endHTML(q){
  const n=q.n,ok=q.ok;
  if(!q.saved){q.saved=true;q.xp+=n?20+(ok===n&&n>=5?10:0):0;q.secs=Math.round((Date.now()-q.start)/1000);saveQuiz(q)}
  const acc=pct(ok,n),mins=q.secs>=60?Math.floor(q.secs/60)+'m '+(q.secs%60)+'s':q.secs+'s';
  const head=q.mode==='speed'?`${q.score} right in 60 seconds`:acc===100?'¡Perfecto!':acc>=80?'¡Excelente!':acc>=50?'¡Buen trabajo!':'¡Sigue practicando!';
  return`<div class="quiz"><div class="card done-card">${acc>=50?confetti():''}<div class="medal">${ico(acc>=80?'crown':'star')}</div><h2>${head}</h2><p class="muted">${esc(q.title)}${q.teacher?' · a try-out, so nothing was saved':A.preview?' · preview, nothing saved':''}</p>
  <div class="res"><div><b>+${q.xp}</b><span>XP earned</span></div><div><b>${acc}%</b><span>Accuracy</span></div><div><b>${q.best}</b><span>Best streak</span></div><div><b>${mins}</b><span>Time</span></div></div>
  ${q.missed.length?`<div class="review"><h3 style="margin-bottom:8px">Worth another look</h3><div class="ex">${q.missed.slice(0,6).map(m=>`<div><p><b>${esc(m)}</b></p>${A.tts?`<button class="icon sm ghost" data-a="say" data-v="${esc(m)}" aria-label="Listen">${ico('vol')}</button>`:''}</div>`).join('')}</div></div>`:''}
  <div class="row" style="justify-content:center;margin-top:6px"><button class="pri" data-a="quizAgain">${ico('redo')} Play again</button><button data-a="quizExit">Done</button></div></div></div>`;
}
async function saveQuiz(q){
  if(q.teacher||!canWrite()||!A.L.mywork)return;
  const n=q.n,w=clone(A.mywork||{}),t=today();
  w.xp=(+w.xp||0)+q.xp;w.days={...(w.days||{}),[t]:(w.days?.[t]||0)+q.xp};
  w.hist=[...(w.hist||[]),{at:Date.now(),kind:q.kind,title:q.title,key:q.key||'',keys:Object.keys(q.tp),game:q.game||undefined,rec:q.rec||undefined,asg:q.asg||undefined,ok:q.ok,n,xp:q.xp,secs:q.secs}].slice(-200);
  w.skills={...(w.skills||{})};Object.entries(q.tally).forEach(([k,v])=>{const s={...(w.skills[k]||{ok:0,n:0})};s.ok+=v.ok;s.n+=v.n;w.skills[k]=s});
  w.words={...(w.words||{})};Object.entries(q.words).forEach(([k,v])=>{const s={...(w.words[k]||{ok:0,n:0})};s.ok+=v.ok;s.n+=v.n;s.last=Date.now();w.words[k]=s});
  w.topics={...(w.topics||{})};Object.entries(q.tp).forEach(([k,v])=>{const s={...(w.topics[k]||{ok:0,n:0})};s.ok+=v.ok;s.n+=v.n;s.rec=((s.rec||'')+v.bits).slice(-30);s.days={...(s.days||{}),[t]:1};s.last=Date.now();w.topics[k]=s});
  w.wrong={...(w.wrong||{})};Object.entries(q.wrong).forEach(([sig,r])=>{const o=w.wrong[sig];if(!o&&!r.bad)return;const x={...(o||{q:r.q,a:r.a,key:r.key,sk:r.sk,n:0,ok:0})};if(r.bad){x.n+=r.bad;x.g=r.g;x.last=Date.now();x.ok=0;x.fixed=false}else{x.ok=(x.ok||0)+r.good;if(x.ok>=2)x.fixed=true}w.wrong[sig]=x});
  {const es=Object.entries(w.wrong);if(es.length>120)w.wrong=Object.fromEntries(es.sort((a,b)=>(a[1].fixed-b[1].fixed)||((b[1].last||0)-(a[1].last||0))).slice(0,120))}
  if(q.asg){w.subs={...(w.subs||{})};const s=w.subs[q.asg]||{};w.subs[q.asg]={...s,text:s.text||'',score:pct(q.ok,n),at:Date.now()}}
  try{await put('work/'+A.uid,w);A.mywork=w;render()}catch(e){toast('Couldn’t save your practice')}
}
ACT.quizAgain=()=>{const q=startQuiz(A.quiz.opt);if(q){A.quiz=q;render()}};
ACT.quizExit=()=>{const q=A.quiz;clearInterval(speedT);A.quiz=null;go(q?.teacher?'library':q?.asg?'assignment':'practice')};

/* ---------- keyboard ---------- */
document.addEventListener('keydown',e=>{
  const q=A.quiz;if(!q||(A.view!=='quiz'&&A.view!=='trial')||e.metaKey||e.ctrlKey||e.altKey||$('#dlg[open]'))return;
  const inField=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'');
  if(q.mode==='speed'){if(!q.end&&e.key==='Enter'){e.preventDefault();ACT.speedGo()}else if(e.key==='ArrowLeft'){e.preventDefault();ACT.speedAns('0')}else if(e.key==='ArrowRight'){e.preventDefault();ACT.speedAns('1')}return}
  if(q.mode==='flash'){if(!q.cards[q.i])return;if(e.key===' '){e.preventDefault();ACT.flip()}else if(q.flip&&(e.key==='1'||e.key==='2'))ACT.fcGrade(e.key==='2'?'1':'0');return}
  if(q.mode!=='quiz')return;const x=q.qs[q.i];if(!x)return;
  if(e.key==="Enter"&&(!inField||q.state!=="ask")&&!["qNext","qCheck","quizExit","mute","say","saySlow","qSkip"].includes(document.activeElement?.dataset?.a)){e.preventDefault();q.state==='ask'?ACT.qCheck():ACT.qNext();return}
  if(inField||q.state!=='ask')return;
  const d=+e.key;
  if(d>=1&&d<=9){if((x.t==='mc'||x.t==='gap')&&x.opts[d-1]!=null)ACT.qPick(String(d-1));else if((x.t==='build'||x.t==='spell')&&x.bank[d-1]!=null&&!q.picked.includes(d-1))ACT.tAdd(String(d-1))}
  else if(e.key==='Backspace'&&(x.t==='build'||x.t==='spell')&&q.picked.length){e.preventDefault();q.picked.pop();render()}
});

/* ---------- start ---------- */
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({sel:A.sel,d:{les:A.d.les,lesNew:A.d.lesNew,asg:A.d.asg,course:A.d.course,msg:A.d.msg,ans:A.d.ans,set:A.d.set,stu:A.d.stu,notes:A.d.notes}}));
function start(s){if(s&&s.sel){Object.assign(A.sel,s.sel);Object.assign(A.d,s.d||{})}boot()}
render();
hot?.ready?hot.ready(start):start(hot?.data);
}
