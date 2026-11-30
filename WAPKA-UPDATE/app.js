import {firebaseConfig} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getFirestore,collection,getDocs,query,orderBy,addDoc,serverTimestamp,doc,getDoc} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {getDatabase,ref,set,onDisconnect,onValue,remove} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,updateProfile} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const titles={results:['রেজাল্ট','পরীক্ষার ফলাফল ও রেজাল্ট সংক্রান্ত তথ্য।'],scholarships:['বৃত্তি','বৃত্তির খবর, যোগ্যতা ও আবেদনের নির্দেশনা।'],admissions:['ভর্তি','ভর্তি বিজ্ঞপ্তি, আবেদন ও গুরুত্বপূর্ণ তারিখ।'],preparation:['প্রস্তুতি','পরীক্ষার প্রস্তুতি, গাইড ও প্রয়োজনীয় রিসোর্স।'],challenges:['চ্যালেঞ্জ','নিজেকে যাচাই করার অনুশীলন ও চ্যালেঞ্জ।']};
let db=null, auth=null, currentUser=null, firebaseApp=null, presenceStarted=false, data={results:[],scholarships:[],admissions:[],preparation:[],challenges:[],notices:[],posts:[]},current='home',countTarget=null,allSearch='';
const configured=!!(firebaseConfig.apiKey&&!firebaseConfig.apiKey.startsWith('YOUR_')&&firebaseConfig.projectId&&!firebaseConfig.projectId.startsWith('YOUR_'));
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2600)}
function escapeHTML(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function dateText(v){try{return new Date(v?.toDate?v.toDate():v||Date.now()).toLocaleDateString('bn-BD',{day:'numeric',month:'long',year:'numeric'})}catch{return ''}}
function nav(page){if(!['home','community','notices',...Object.keys(titles)].includes(page))return;current=page;$$('.page').forEach(x=>x.classList.remove('active'));$$('.nav-item,.mobile-nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===page));if(page==='home')$('#homePage').classList.add('active');else if(page==='community')$('#communityPage').classList.add('active');else if(page==='notices')$('#noticesPage').classList.add('active');else{ $('#listingPage').classList.add('active');$('#listingTitle').textContent=titles[page]?.[0]||page;$('#listingDesc').textContent=titles[page]?.[1]||'';renderListing()}window.scrollTo({top:0,behavior:'smooth'})}
// All navigation controls (sidebar, mobile bar, quick cards) use one delegated handler.
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-page]');
 if(!trigger) return;
 const page=trigger.dataset.page;
 if(!page) return;
 e.preventDefault();
 nav(page);
});
$('#homeBtn').onclick=()=>nav('home');$('#year').textContent=new Date().getFullYear();$('#todayDate').textContent=new Date().toLocaleDateString('bn-BD',{day:'numeric',month:'long',year:'numeric'});
$('#searchToggle').onclick=()=>$('#searchWrap').classList.toggle('hidden');$('#searchClear').onclick=()=>{$('#searchInput').value='';$('#searchWrap').classList.add('hidden');renderHome()};
$('#searchInput').addEventListener('input',e=>{allSearch=e.target.value.toLowerCase();if(current==='home')renderHome();else renderListing()});
$('#listSearch').addEventListener('input',renderListing);$('#sortSelect').addEventListener('change',renderListing);
function cardHTML(x,kind){return `<article class="content-card"><div class="card-top"><span class="pill">${escapeHTML(x.category||titles[kind]?.[0]||'আপডেট')}</span><span class="meta">${dateText(x.createdAt||x.date)}</span></div><h3>${escapeHTML(x.title)}</h3><p>${escapeHTML(x.description||x.body||'')}</p>${x.deadline?`<div class="meta">শেষ তারিখ: ${escapeHTML(x.deadline)}</div>`:''}${x.url?`<a class="card-action" href="${escapeHTML(x.url)}" target="_blank" rel="noopener">বিস্তারিত দেখুন ↗</a>`:''}</article>`}
function noticeHTML(x){return `<article class="notice-card">${x.image?`<img src="${escapeHTML(x.image)}" alt="">`:`<div class="quick-icon mint">▤</div>`}<div><h3>${escapeHTML(x.title)}</h3><p>${escapeHTML(x.description||x.body||'')}</p><div class="meta">${dateText(x.createdAt||x.date)}</div>${x.url?`<a class="card-action" href="${escapeHTML(x.url)}" target="_blank">বিস্তারিত →</a>`:''}</div></article>`}
function postHTML(x){return `<article class="post-card"><div class="post-head"><span class="avatar">${escapeHTML((x.name||'অ').slice(0,1))}</span><div><b>${escapeHTML(x.name||'শিক্ষার্থী')}</b><div class="meta">${dateText(x.createdAt)}</div></div></div><p>${escapeHTML(x.text||'')}</p></article>`}
function filtered(arr){return arr.filter(x=>!allSearch||`${x.title||''} ${x.description||''} ${x.body||''}`.toLowerCase().includes(allSearch))}
function renderHome(){let ns=filtered(data.notices).slice(0,4),ps=filtered(data.posts).slice(0,3);$('#homeNotices').innerHTML=ns.length?ns.map(noticeHTML).join(''):'<div class="empty">এখনো কোনো বিজ্ঞপ্তি প্রকাশ করা হয়নি।</div>';$('#homePosts').innerHTML=ps.length?ps.map(postHTML).join(''):'<div class="empty">এখনো কোনো আলোচনা নেই।</div>'}
function renderListing(){const isResult=current==='results';$('#resultLookup')?.classList.toggle('hidden',!isResult);$('#listingFilter')?.classList.toggle('hidden',isResult);$('#listingItems')?.classList.toggle('hidden',isResult);if(isResult)return;let arr=filtered(data[current]||[]).filter(x=>{let q=($('#listSearch')?.value||'').toLowerCase();return !q||`${x.title} ${x.description}`.toLowerCase().includes(q)});if($('#sortSelect')?.value==='old')arr.reverse();$('#listingItems').innerHTML=arr.length?arr.map(x=>cardHTML(x,current)).join(''):'<div class="empty">এই বিভাগে এখনো কোনো তথ্য যোগ করা হয়নি।</div>'}
function renderAll(){renderHome();renderListing();$('#allNotices').innerHTML=data.notices.length?filtered(data.notices).map(noticeHTML).join(''):'<div class="empty">কোনো বিজ্ঞপ্তি নেই।</div>';$('#communityPosts').innerHTML=data.posts.length?data.posts.map(postHTML).join(''):'<div class="empty">এখনো কোনো পোস্ট নেই।</div>'}

// Public user authentication: browsing remains open; registration/login is optional.
function authErrorMessage(code){
 const messages={
  'auth/email-already-in-use':'এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।',
  'auth/invalid-email':'সঠিক ইমেইল ঠিকানা লিখুন।',
  'auth/weak-password':'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
  'auth/invalid-credential':'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।',
  'auth/user-not-found':'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।',
  'auth/wrong-password':'পাসওয়ার্ড সঠিক নয়।',
  'auth/too-many-requests':'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
  'auth/unauthorized-domain':'Firebase Authentication-এর Authorized domains-এ আপনার Wapka ডোমেইন যোগ করুন।',
  'auth/network-request-failed':'ইন্টারনেট বা Firebase সংযোগে সমস্যা হয়েছে।'
 };
 return messages[code]||'অনুরোধ সম্পন্ন হয়নি। '+(code||'Firebase সেটিংস যাচাই করুন।');
}
function updateUserHeader(user){
 const btn=$('#userAuthBtn');
 if(!btn)return;
 if(user){
  const label=user.displayName||user.email?.split('@')[0]||'আমার অ্যাকাউন্ট';
  btn.textContent=label+' · Logout';
  btn.classList.add('logged-in');
  btn.title='লগআউট করতে ক্লিক করুন';
 }else{
  btn.textContent='Login / Register';
  btn.classList.remove('logged-in');
  btn.title='ইউজার লগইন অথবা রেজিস্ট্রেশন';
 }
}
function openAuth(mode='login'){
 if(!auth){toast('ইউজার অ্যাকাউন্ট চালু করতে Firebase Configuration প্রয়োজন।');return}
 $('#authModal').classList.remove('hidden');
 setAuthMode(mode);
}
function closeAuth(){$('#authModal').classList.add('hidden')}
function setAuthMode(mode){
 const register=mode==='register';
 $('#authTitle').textContent=register?'নতুন অ্যাকাউন্ট তৈরি করুন':'ইউজার লগইন';
 $('#authNameWrap').classList.toggle('hidden',!register);
 $('#authSubmit').textContent=register?'রেজিস্ট্রেশন করুন':'লগইন করুন';
 $('#authSwitchText').textContent=register?'আগে থেকেই অ্যাকাউন্ট আছে?':'নতুন ইউজার?';
 $('#authSwitch').textContent=register?'লগইন করুন':'রেজিস্ট্রেশন করুন';
 $('#authMode').value=mode;
 $('#authMessage').textContent='';
}
$('#userAuthBtn')?.addEventListener('click',async()=>{
 if(currentUser){
  try{await signOut(auth);toast('আপনি লগআউট করেছেন।')}
  catch(e){toast(authErrorMessage(e.code))}
 }else openAuth('login');
});
$('#authClose')?.addEventListener('click',closeAuth);
$('#authModal')?.addEventListener('click',e=>{if(e.target===$('#authModal'))closeAuth()});
$('#authSwitch')?.addEventListener('click',()=>setAuthMode($('#authMode').value==='login'?'register':'login'));
$('#authForm')?.addEventListener('submit',async e=>{
 e.preventDefault();
 const mode=$('#authMode').value,email=$('#authEmail').value.trim(),password=$('#authPassword').value;
 const name=$('#authName').value.trim(),btn=$('#authSubmit');
 if(mode==='register'&&!name){$('#authMessage').textContent='আপনার নাম লিখুন।';return}
 btn.disabled=true;btn.textContent=mode==='register'?'অ্যাকাউন্ট তৈরি হচ্ছে…':'লগইন হচ্ছে…';
 $('#authMessage').textContent='Firebase-এর সঙ্গে সংযোগ করা হচ্ছে…';
 try{
  if(mode==='register'){
   const credential=await createUserWithEmailAndPassword(auth,email,password);
   await updateProfile(credential.user,{displayName:name});
   currentUser=credential.user;updateUserHeader(currentUser);
   toast('রেজিস্ট্রেশন সফল হয়েছে।');closeAuth();
  }else{
   const credential=await signInWithEmailAndPassword(auth,email,password);
   currentUser=credential.user;updateUserHeader(currentUser);
   toast('লগইন সফল হয়েছে।');closeAuth();
  }
 }catch(err){
  console.error('User authentication error:',err);
  $('#authMessage').textContent=authErrorMessage(err.code);
 }finally{
  btn.disabled=false;btn.textContent=$('#authMode').value==='register'?'রেজিস্ট্রেশন করুন':'লগইন করুন';
 }
});

async function load(){
 if(!configured){toast('Firebase Config বসালে অনলাইন তথ্য চালু হবে।');renderAll();return}
 try{
  if(!firebaseApp){
   firebaseApp=initializeApp(firebaseConfig);
   auth=getAuth(firebaseApp);
   onAuthStateChanged(auth,user=>{
    currentUser=user;
    updateUserHeader(user);
    if(user&&$('#postName'))$('#postName').value=user.displayName||'';
   });
  }
  const app=firebaseApp;
  // Start live presence independently; a Firestore read error must not stop the online counter.
  startPresence(app);
  db=getFirestore(app);
  for(const c of [...Object.keys(titles),'notices','posts']){
   const snap=await getDocs(query(collection(db,c),orderBy('createdAt','desc'))).catch(()=>getDocs(collection(db,c)));
   data[c]=snap.docs.map(d=>({id:d.id,...d.data()}));
  }
  const settingsSnap=await getDoc(doc(db,'settings','site'));
  if(settingsSnap.exists())applySettings(settingsSnap.data());
  renderAll();
 }catch(e){
  console.error('Firestore data load error:',e);
  toast('কিছু তথ্য লোড হয়নি। Firebase Firestore Rules ও সংযোগ যাচাই করুন।');
  renderAll();
 }
}
function applySettings(s){if(s.siteTitle){$('#siteTitle').textContent=s.siteTitle;document.title=s.siteTitle}if(s.heroTitle)$('#heroTitle').innerHTML=escapeHTML(s.heroTitle).replace(/\n/g,'<br>');if(s.heroText)$('#heroText').textContent=s.heroText;if(s.footerText)$('#footerText').textContent=s.footerText;if(s.countTitle){$('#countTitle').textContent=s.countTitle;countTarget=s.countDate?new Date(s.countDate):null}}
function startPresence(app){
 if(presenceStarted)return;
 presenceStarted=true;
 const countEl=$('#onlineCount');
 if(countEl)countEl.textContent='…';
 try{
  const rtdb=getDatabase(app);
  const presenceRoot=ref(rtdb,'presence');
  const connectedRef=ref(rtdb,'.info/connected');
  const connectionId=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+'_'+Math.random().toString(36).slice(2));
  const myPresence=ref(rtdb,'presence/'+connectionId);

  // Listen for live count updates and count only records marked online.
  onValue(presenceRoot,snapshot=>{
   const records=snapshot.val()||{};
   const total=Object.values(records).filter(item=>item&&item.online===true).length;
   if(countEl)countEl.textContent=total.toLocaleString('bn-BD');
  },error=>{
   console.error('Realtime Database presence read error:',error);
   if(countEl)countEl.textContent='—';
  });

  // Register cleanup before writing presence; recreate it after every reconnect.
  onValue(connectedRef,async snapshot=>{
   if(snapshot.val()===true){
    try{
     await onDisconnect(myPresence).remove();
     await set(myPresence,{online:true,at:Date.now()});
    }catch(error){
     console.error('Realtime Database presence write error:',error);
     if(countEl)countEl.textContent='—';
    }
   }else{
    try{await remove(myPresence)}catch(error){/* connection may already be offline */}
   }
  },error=>{
   console.error('Realtime Database connection monitor error:',error);
   if(countEl)countEl.textContent='—';
  });
 }catch(error){
  presenceStarted=false;
  console.error('Presence initialization error:',error);
  if(countEl)countEl.textContent='—';
 }
}
setInterval(()=>{if(!countTarget)return;let ms=Math.max(0,countTarget-Date.now()),d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000);$('#cdDays').textContent=String(d).padStart(2,'0');$('#cdHours').textContent=String(h).padStart(2,'0');$('#cdMins').textContent=String(m).padStart(2,'0');$('#cdSecs').textContent=String(s).padStart(2,'0')},1000);
$('#postForm').addEventListener('submit',async e=>{e.preventDefault();if(!db)return toast('কমিউনিটি পোস্টের জন্য Firebase সেটআপ করুন।');const name=$('#postName').value.trim(),txt=$('#postText').value.trim();if(!name||!txt)return;try{await addDoc(collection(db,'posts'),{name,text:txt,createdAt:serverTimestamp()});$('#postForm').reset();toast('আপনার পোস্ট জমা হয়েছে।');await load()}catch(err){toast('পোস্ট করা যায়নি।')}});

// Result API is hosted separately on your Vercel project.
// After deploying, replace this placeholder with your real Vercel URL.
const RESULT_API_URL = 'https://ismaile-education-api.vercel.app/api/result';
// The upstream data provider is third-party, not an official government API.
const yearSelect=$('#resultYear');
if(yearSelect){const y=new Date().getFullYear();for(let n=y;n>=2005;n--){const o=document.createElement('option');o.value=String(n);o.textContent=String(n).replace(/[0-9]/g,d=>'০১২৩৪৫৬৭৮৯'[+d]);yearSelect.appendChild(o)}}
const bnDigits=v=>String(v).replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
function prettyKey(k){return ({name:'শিক্ষার্থীর নাম',father_name:'পিতার নাম',mother_name:'মাতার নাম',roll:'রোল',reg:'রেজিস্ট্রেশন',board:'বোর্ড',group:'বিভাগ',dob:'জন্মতারিখ',type:'পরীক্ষার ধরন',institute:'প্রতিষ্ঠান',result:'ফলাফল',gpa:'GPA',year:'পরীক্ষার বছর',status:'অবস্থা',exam:'পরীক্ষা'})[k]||k.replace(/_/g,' ')}
function showResult(data){const host=$('#resultMessage');let obj=data?.data||data?.result||data;if(Array.isArray(obj))obj=obj[0]||{};if(!obj||typeof obj!=='object'){host.textContent='ফলাফলের তথ্য পাওয়া যায়নি।';return}
 const ignore=new Set(['subject_grades','subjects','marksheet','StatusCode','statusCode']);let html='<div class="result-output"><h3>ফলাফলের তথ্য</h3><div class="result-fields">';for(const [k,v] of Object.entries(obj)){if(ignore.has(k)||v==null||typeof v==='object')continue;html+=`<div><small>${escapeHTML(prettyKey(k))}</small><b>${escapeHTML(v)}</b></div>`}html+='</div>';const subjects=obj.subject_grades||obj.subjects||obj.marksheet;if(Array.isArray(subjects)&&subjects.length){html+='<h4>বিষয়ভিত্তিক ফলাফল</h4><div class="subject-table"><div class="subject-row subject-head"><b>বিষয়</b><b>কোড</b><b>গ্রেড / GPA</b></div>';for(const a of subjects){html+=`<div class="subject-row"><span>${escapeHTML(a.subjectName||a.subject||a.name||'—')}</span><span>${escapeHTML(a.subjectCode||a.code||'—')}</span><span>${escapeHTML(a.subjectGPA||a.grade||a.gpa||'—')}</span></div>`}html+='</div>'}html+='<p class="result-disclaimer">এটি তৃতীয় পক্ষের API থেকে পাওয়া তথ্য। চূড়ান্ত যাচাইয়ের জন্য শিক্ষা বোর্ডের সরকারি ওয়েবসাইট ব্যবহার করুন।</p></div>';host.innerHTML=html}
$('#resultForm')?.addEventListener('submit',async e=>{e.preventDefault();const msg=$('#resultMessage'),btn=$('#resultSubmit');const exam=$('#resultExam').value,year=bnDigits($('#resultYear').value),board=$('#resultBoard').value,roll=bnDigits($('#resultRoll').value.trim()),reg=bnDigits($('#resultReg').value.trim());if(!/^\d+$/.test(roll)||!/^\d+$/.test(reg)){msg.textContent='রোল ও রেজিস্ট্রেশন নম্বর শুধু সংখ্যা দিয়ে লিখুন।';return}btn.disabled=true;btn.textContent='ফলাফল খোঁজা হচ্ছে…';msg.textContent='অনুগ্রহ করে অপেক্ষা করুন।';try{
 if(RESULT_API_URL.includes('YOUR-VERCEL-PROJECT')) throw new Error('প্রথমে Vercel API Deploy করে RESULT_API_URL-এ আপনার Vercel URL বসান।');
 const res=await fetch(RESULT_API_URL,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({exam,year,board,roll,reg})});
 const payload=await res.json().catch(()=>({message:'সার্ভার থেকে সঠিক JSON পাওয়া যায়নি।'}));
 if(!res.ok)throw new Error(payload.message||('API_HTTP_'+res.status));
 if(payload?.StatusCode===404||payload?.status==='Error'||payload?.error)throw new Error(payload.message||'তথ্য মেলেনি। রোল, রেজিস্ট্রেশন ও বোর্ড যাচাই করুন।');
 showResult(payload);
}catch(err){
 console.error('Result API:',err);
 msg.innerHTML=`<div class="result-error">${escapeHTML(err.message||'স্বয়ংক্রিয় ফলাফল আনা যায়নি।')}<br><a href="https://eboardresults.gov.bd/" target="_blank" rel="noopener">সরকারি ফলাফল ওয়েবসাইটে চেষ্টা করুন</a></div>`;
}finally{btn.disabled=false;btn.textContent='ফলাফল দেখুন'}});

load();
