/* Tesla Shares Tracker build 12 — UI. Holdings live only in the encrypted vault and an encrypted local store (AES-GCM). */
'use strict';
const Q$=s=>document.querySelector(s),QA=s=>[...document.querySelectorAll(s)];
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),tob64=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fin=n=>n!=null&&isFinite(n);
const gbp=(n,d=0)=>fin(n)?(n<0?'−':'')+'£'+Math.abs(n).toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const sgbp=(n,d=0)=>fin(n)?(n>=0?'+':'−')+'£'+Math.abs(n).toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const usd=(n,d=2)=>fin(n)?(n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const susd=(n,d=2)=>fin(n)?(n>=0?'+':'−')+'$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const pct=(n,d=2)=>fin(n)?(n>=0?'+':'−')+Math.abs(n*100).toFixed(d)+'%':'—';
const kg=n=>{if(!fin(n))return'';const a=Math.abs(n),s=n>=0?'+':'−';return s+'£'+(a>=99500?Math.round(a/1000)+'k':a>=1000?(a/1000).toFixed(1)+'k':Math.round(a))};
const cls=n=>n>=0?'up':'dn';
const A=(s,c='')=>`<span class="amt ${c}">${s}</span>`;
const UK={timeZone:'Europe/London'};
const ukT=t=>new Date(t).toLocaleTimeString('en-GB',{...UK,hour:'2-digit',minute:'2-digit'});
const ukD=t=>new Date(t).toLocaleDateString('en-GB',{...UK,weekday:'short',day:'numeric',month:'short'});
const dsDate=ds=>new Date(ds+'T12:00:00Z');
const dL=(ds,o={weekday:'short',day:'numeric',month:'short'})=>dsDate(ds).toLocaleDateString('en-GB',{timeZone:'UTC',...o});
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const toast=m=>{let t=Q$('#toastx');if(!t){t=document.createElement('div');t.id='toastx';t.style.cssText='position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#141c38;border:1px solid #33447f;border-radius:12px;padding:9px 14px;font-size:14px;z-index:50;max-width:90%';document.body.appendChild(t)}t.textContent=m;t.hidden=false;clearTimeout(t._h);t._h=setTimeout(()=>t.hidden=true,2600)};

const SRC={
 cnbc:{t:'CNBC real-time quote (price, previous close, pre-market and after-hours)',u:'https://www.cnbc.com/quotes/TSLA'},
 yahoo:{t:'Yahoo Finance: TSLA daily open/high/low/close since 2016 (split-adjusted) and intraday',u:'https://finance.yahoo.com/quote/TSLA/history/'},
 yfx:{t:'Yahoo Finance GBP=X: daily USD→GBP rates (for past days and the calendar)',u:'https://finance.yahoo.com/quote/GBPUSD%3DX/'},
 tv:{t:'TradingView USD/GBP (ICE data), live rate',u:'https://www.tradingview.com/symbols/USDGBP/'},
 ecb:{t:'European Central Bank reference rate via Frankfurter (fallback)',u:'https://frankfurter.dev/'},
 nyse:{t:'NYSE holidays & trading hours 2026–2028 (incl. 1 p.m. early closes)',u:'https://www.nyse.com/markets/hours-calendars'},
 splits:{t:'Tesla investor FAQ: 5-for-1 split (31 Aug 2020) and 3-for-1 split (25 Aug 2022)',u:'https://ir.tesla.com/#quarterly-disclosure'},
 isa:{t:'GOV.UK: ISAs — £20,000 a year, no tax on gains',u:'https://www.gov.uk/individual-savings-accounts'},
 isa27:{t:'GOV.UK (19 Nov 2026): cash ISA limit stays £20,000 from April 2027',u:'https://www.gov.uk/government/publications/changes-to-individual-savings-account-reporting/individual-savings-account-changes-to-reporting'},
 cgt:{t:'GOV.UK: Capital Gains Tax allowance £3,000',u:'https://www.gov.uk/capital-gains-tax/allowances'},
 agm:{t:'Tesla 2026 proxy statement (SEC): annual meeting 3 Dec 2026',u:'https://www.sec.gov/Archives/edgar/data/1318605/000110465926116700/tm267596-1_def14a.htm'},
 an:{t:'Yahoo Finance analyst price targets',u:'https://finance.yahoo.com/quote/TSLA/analysis/'}};
const L$=k=>`<a href="${SRC[k].u}" target="_blank" rel="noopener">${esc(SRC[k].t)}</a>`;

let V0=null,KEY=null,ST={people:null,alerts:{above:[450,500],below:[350,300],move:5},isaPaid:{},imported:null},PASS=null;
let H=null,F=null,N=null,E=null,LQ=null,FX=null,S=null,ses=null,R=null,WHO='all',SEC='today',loadedAt=0,loadErr='';
let CAL={view:'month',ym:null,sel:null,year:null},CH={rng:'1M',mode:'usd'},WI={px:null,fx:null};

/* ---------- crypto & storage ---------- */
async function pbk(pass,salt,iter){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function openVault(pass){const V=window.TSLA_VAULT;const k=await pbk(pass,b64(V.salt),V.iter);
 const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(V.iv)},k,b64(V.ct));return JSON.parse(new TextDecoder().decode(pt))}
async function openLocal(pass){const raw=localStorage.getItem('tsla12');const o=raw?JSON.parse(raw):null;
 const salt=o?b64(o.salt):crypto.getRandomValues(new Uint8Array(16));KEY=await pbk(pass,salt,200000);KEY.salt=tob64(salt);
 if(o){try{ST=Object.assign(ST,JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(o.iv)},KEY,b64(o.ct)))))}catch(e){console.warn('local store could not be read')}}}
let saveT=0;function save(){clearTimeout(saveT);saveT=setTimeout(async()=>{if(!KEY)return;const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},KEY,new TextEncoder().encode(JSON.stringify(ST)));
 localStorage.setItem('tsla12',JSON.stringify({v:1,salt:KEY.salt,iv:tob64(iv),ct:tob64(ct)}))},250)}
/* Face ID lock (WebAuthn platform passkey). The code itself never leaves this device.
   After a code unlock, the code is wrapped (AES-GCM) and stored with the passkey id.
   Preferred: the wrap key comes from the passkey's PRF output, so only a real Face ID check can produce it.
   Fallback (no PRF support): the wrap key is a non-extractable device key in IndexedDB, released only after
   a Face ID assertion with user verification - a device-local gate. */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('tsla12',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function idbGet(k){const db=await idb();return new Promise(r=>{const q=db.transaction('k').objectStore('k').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)})}
async function idbPut(k,v){const db=await idb();return new Promise(r=>{const t=db.transaction('k','readwrite');t.objectStore('k').put(v,k);t.oncomplete=()=>r(true);t.onerror=()=>r(false)})}
function forget(){localStorage.removeItem('tsla12.dev')}
const FIDK='tsla12.fid',rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const fidGet=()=>{try{return JSON.parse(localStorage.getItem(FIDK)||'null')}catch(e){return null}};
async function fidOK(){try{return !!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}}
async function prfKey(out){const km=await crypto.subtle.importKey('raw',out,'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new TextEncoder().encode('tsla12-faceid'),info:new Uint8Array(0)},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function devKey(){let k=await idbGet('dev');if(!k){k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await idbPut('dev',k)}return k}
async function fidWrap(o,pass,prfOut){const k=prfOut?await prfKey(prfOut):await devKey();const iv=rnd(12);
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(pass));
 Object.assign(o,{mode:prfOut?'prf':'dev',iv:tob64(iv),ct:tob64(ct)});localStorage.setItem(FIDK,JSON.stringify(o))}
function uvOK(cred){try{const f=new Uint8Array(cred.response.authenticatorData)[32];return (f&1)&&(f&4)}catch(e){return false}}
async function fidAssert(o){const cred=await navigator.credentials.get({publicKey:{challenge:rnd(32),rpId:location.hostname,timeout:60000,userVerification:'required',
  allowCredentials:[{type:'public-key',id:b64(o.id),transports:['internal','hybrid']}],extensions:{prf:{eval:{first:b64(o.salt)}}}}});
 if(!cred||!uvOK(cred))throw new Error('Face ID not verified');const r=cred.getClientExtensionResults&&cred.getClientExtensionResults();
 return r&&r.prf&&r.prf.results&&r.prf.results.first||null}
async function fidSetup(pass){const salt=rnd(32);
 const cred=await navigator.credentials.create({publicKey:{rp:{name:'Tesla Shares',id:location.hostname},user:{id:rnd(16),name:'Tesla Shares',displayName:'Tesla Shares tracker'},
  challenge:rnd(32),pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],timeout:60000,attestation:'none',
  authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},extensions:{prf:{eval:{first:salt}}}}});
 if(!cred)throw new Error('No passkey');const r=cred.getClientExtensionResults&&cred.getClientExtensionResults();
 const out=r&&r.prf&&r.prf.results&&r.prf.results.first||null;
 await fidWrap({id:tob64(cred.rawId),salt:tob64(salt)},pass,out)}
async function fidUnlock(){const o=fidGet();if(!o)throw new Error('no face id');const out=await fidAssert(o);
 let pass;if(o.mode==='prf'){if(!out)throw new Error('PRF missing');pass=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(o.iv)},await prfKey(out),b64(o.ct)))}
 else{pass=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(o.iv)},await devKey(),b64(o.ct)));if(out)await fidWrap(o,pass,out)}
 return pass}
function fidOff(){localStorage.removeItem(FIDK)}

/* ---------- holdings ---------- */
const uid=()=>Math.random().toString(36).slice(2,9);
function vaultPeople(){return V0.people.map(p=>({name:p.name,accounts:p.accounts.map(a=>({id:uid(),platform:a.platform,type:a.type==='?'?'Unknown':a.type.replace(/ Shares$/,''),gbpPaid:null,lots:[{id:uid(),date:'',shares:a.shares,usd:a.avgUsd,gbp:null,pre:false,note:'From your spreadsheet (no buy date)'}]}))}))}
function import11(){try{const s=JSON.parse(localStorage.getItem('tslaTracker.s2')||'null');if(!s||!s.people)return null;
 const ppl=s.people.map(p=>({name:p.name,accounts:(p.accounts||[]).map(a=>({id:uid(),platform:a.platform,type:/isa/i.test(a.type||'')?'ISA':(!a.type||a.type==='?')?'Unknown':a.type,gbpPaid:a.isaPaid?null:null,
  lots:(a.lots&&a.lots.length?a.lots:[{date:'',shares:a.shares,usd:a.avgUsd}]).map(l=>({id:uid(),date:l.date||'',shares:+l.shares,usd:+(l.usd??a.avgUsd),gbp:l.fx&&l.date?+(l.shares*l.usd*l.fx).toFixed(2):null,pre:false,note:l.opening?'From your spreadsheet (no buy date)':''}))}))}));
 const sig=x=>JSON.stringify(x.map(p=>p.accounts.map(a=>[a.platform,a.lots.map(l=>[l.date,+(+l.shares).toFixed(4),+(+l.usd).toFixed(2)])])));
 if(sig(ppl)===sig(vaultPeople()))return null;return ppl}catch(e){return null}}
const PEOPLE=()=>ST.people||vaultPeople();
const scope=()=>TM.scopes(PEOPLE(),WHO);
const whoName=()=>WHO==='all'?'Colin & Caroline':WHO;

/* ---------- market data ---------- */
const jget=async(u,o)=>{const r=await fetch(u,Object.assign({cache:'no-store'},o||{}));if(!r.ok)throw new Error(u+' '+r.status);return r.json()};
const nn=s=>parseFloat(String(s).replace(/[,+%]/g,''));
const isoT=s=>{if(!s||s.length<19)return null;const t=Date.parse(s.replace(/([+-]\d\d)(\d\d)$/,'$1:$2'));return isNaN(t)?null:t};
async function cnbc(){const j=await jget('https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=TSLA&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1');
 const c=j.FormattedQuoteResult.FormattedQuote[0];if(!c||!c.last)throw new Error('no quote');
 const q={src:'CNBC (real-time)',srcK:'cnbc',regLast:nn(c.last),regDate:(c.last_time||'').slice(0,10),regTime:isoT(c.last_time),prevClose:nn(c.previous_day_closing),open:c.open?nn(c.open):null,high:c.high?nn(c.high):null,low:c.low?nn(c.low):null,volume:c.volume?Math.round(nn(c.volume)):null,at:Date.now(),earn:(c.EventData||{}).next_earnings_date||''};
 const x=c.ExtendedMktQuote;if(x&&x.last)q.ext={type:/PRE/.test(x.type)?'PRE':'POST',price:nn(x.last),date:(x.last_time||'').slice(0,10),time:isoT(x.last_time)};return q}
function feedQuote(){const q=F&&F.quote;if(!q)return null;return{src:`${q.source} via GitHub feed`,srcK:'feed',regLast:q.regLast,regDate:q.regDate,regTime:q.regTime?q.regTime*1000:null,prevClose:q.prevClose,open:q.open,high:q.high,low:q.low,volume:q.volume,ext:q.ext?Object.assign({},q.ext,{time:q.ext.time?q.ext.time*1000:null}):null,at:q.fetched*1000,earn:q.nextEarnings||''}}
async function fxRaw(){try{const r=await fetch('https://scanner.tradingview.com/forex/scan',{method:'POST',headers:{'Content-Type':'text/plain'},cache:'no-store',body:JSON.stringify({symbols:{tickers:['FX_IDC:USDGBP']},columns:['close']})});
  const v=(await r.json()).data[0].d[0];if(v>0.4&&v<1.2)return{rate:v,time:Date.now(),src:'TradingView (ICE), live',k:'tv'}}catch(e){}
 if(F&&F.fx&&F.fx.rate)return{rate:F.fx.rate,time:(F.fx.time||F.updated)*1000,src:'Yahoo Finance GBP=X via GitHub feed',k:'yfx'};
 try{const j=await jget('https://api.frankfurter.dev/v1/latest?base=USD&symbols=GBP');return{rate:j.rates.GBP,time:Date.parse(j.date+'T15:00:00Z'),src:'ECB reference rate ('+dL(j.date)+')',k:'ecb',daily:true}}catch(e){}
 try{const j=await jget('https://open.er-api.com/v6/latest/USD');if(j.rates&&j.rates.GBP)return{rate:j.rates.GBP,time:j.time_last_update_unix*1000,src:'open.er-api.com daily rate',k:'er',daily:true}}catch(e){}
 const c=fxCache();if(c)return Object.assign(c,{src:'saved rate from '+ukD(c.time)+' '+ukT(c.time)+' UK (offline)',k:'cache'});
 const l=S&&S.fx[S.fx.length-1];return l?{rate:l[1],time:Date.parse(l[0]+'T22:00:00Z'),src:'Yahoo daily close '+dL(l[0]),k:'yfx',daily:true}:{rate:0.76,time:0,src:'fallback',k:'none'}}
async function loadAll(first){const t=Date.now();loadErr='';
 const [h,f,n,e]=await Promise.allSettled([first||!H?jget('data/history.json?t='+t):Promise.resolve(H),jget('data/tsla.json?t='+t),jget('data/news.json?t='+t),first||!E?jget('data/events.json?t='+t):Promise.resolve(E)]);
 if(h.status==='fulfilled')H=h.value;if(f.status==='fulfilled')F=f.value;if(n.status==='fulfilled')N=n.value;if(e.status==='fulfilled')E=e.value;
 if(!H){loadErr='Price history could not be loaded.';}
 let q=null;try{q=await cnbc()}catch(err){q=feedQuote()}LQ=q;
 S=TM.buildSeries(H);FX=await liveFx();compute();loadedAt=Date.now()}
function compute(){ses=TM.session(Date.now());if(!S||!S.rows.length)return;TM.overlay(S,LQ,ses);R=TM.resolve(S,LQ,ses)}
const fxOn=ds=>TM.lookup(S.fx,ds)||FX.rate;
const val=(people,px=R.px,fx=FX.rate)=>TM.value(people,px,fx,fxOn);

const fxCache=()=>{try{const c=JSON.parse(localStorage.getItem('tsla12.fx')||'null');return c&&c.rate>0.4&&c.rate<1.2?c:null}catch(e){return null}};
async function liveFx(){const f=await fxRaw();if(['tv','ecb','er','yfx'].includes(f.k)&&f.time)try{localStorage.setItem('tsla12.fx',JSON.stringify({rate:f.rate,time:f.time,src:f.src}))}catch(e){}return f}
/* £/$ display choice for money figures on Today (per device) */
let CUR=localStorage.getItem('tsla12.cur')==='usd'?'usd':'gbp';
const curSeg=()=>`<div class="seg sm curseg" role="group" aria-label="Currency"><button data-cur="gbp" class="${CUR==='gbp'?'on':''}">£</button><button data-cur="usd" class="${CUR==='usd'?'on':''}">$</button></div>`;
const fxAsOf=()=>`£1 = $${(1/FX.rate).toFixed(4)} · ${esc(FX.src)}${FX.daily||!FX.time?'':', '+ukT(FX.time)+' UK'}`;

/* ---------- Today ---------- */
function sessionText(){const s=ses;const st=s.state;let lab,dot;
 if(st==='REGULAR'){lab='Market open';dot='live'}else if(st==='PRE'){lab='Pre-market';dot='ext'}else if(st==='POST'){lab='After-hours';dot='ext'}else{lab='Market closed'+(s.holiday&&s.holiday!=='Weekend'?' · '+s.holiday:s.holiday==='Weekend'?' · weekend':'');dot='closed'}
 if(s.early&&st!=='CLOSED')lab+=' · early close '+ukT(s.hours.close)+' UK';
 return{lab,dot}}
function priceWhen(){if(R.state==='REGULAR')return`Live${R.pxTime?' · '+ukT(R.pxTime)+' UK':''}`;
 if(R.ext)return R.noTrades?`No ${R.ext.toLowerCase()} trades yet`:`${R.ext}${R.pxTime?' · '+ukT(R.pxTime)+' UK':''}`;
 const h=TM.hours(R.regDate);return`Close ${dL(R.regDate)}${h?' · '+ukT(h.close)+' UK'+(h.early?' (early close)':''):''}`}
function nextText(){const n=ses.next;if(!n)return'';if(ses.state==='CLOSED')return`Opens ${ukD(n.t)} ${ukT(n.t)} UK · pre-market from ${ukT(n.pre)}`;return`${n.what[0].toUpperCase()+n.what.slice(1)} ${ukT(n.t)} UK`}
function staleNote(){if(!LQ)return'<div class="note">Live price unavailable — showing the latest daily close from history.</div>';
 const age=(Date.now()-LQ.at)/60000;if(LQ.srcK==='feed'&&ses.state!=='CLOSED'&&age>20)return`<div class="note">The live quote didn’t load, so this is the GitHub feed from ${ukT(LQ.at)} UK (${Math.round(age)} min old). Tap ⟳ to retry.</div>`;
 if(R.warn)return`<div class="note small">${esc(R.warn)} — check before relying on today’s change.</div>`;return''}
function alertHits(){const a=ST.alerts,px=R.px,out=[];(a.above||[]).forEach(x=>{if(x&&px>=x)out.push(`is above your ${usd(x,0)} level`)});(a.below||[]).forEach(x=>{if(x&&px<=x)out.push(`is below your ${usd(x,0)} level`)});if(a.move&&Math.abs(R.pct)*100>=a.move)out.push(`has moved ${pct(R.pct,1)} (your alert is ${a.move}%)`);return out}
const PER=[['1D','Today'],['1W','1 week'],['1M','1 month'],['3M','3 months'],['YTD','This year'],['1Y','1 year'],['5Y','5 years']];
function renderToday(){const el=Q$('#s-today');if(!R){el.innerHTML=`<div class="card"><p>${esc(loadErr||'Loading prices…')}</p></div>`;return}
 const sc=scope(),V=val(sc),all=val(PEOPLE()),T=V.tot,fx=FX.rate;const st=sessionText();
 const dayG=T.shares*R.chg*fx;const baseLab=R.state==='PRE'?`${dL(R.baseDate)} close`:`${dL(R.baseDate)} close`;
 const hits=alertHits();
 const U=CUR==='usd',M=(g,d)=>U?usd(g/fx,d??0):gbp(g,d),SM=(g,d)=>U?susd(g/fx,d??0):sgbp(g,d);
 let h=`<div class="card hero"><div class="mhd"><div class="eyebrow">${esc(whoName())} · worth now</div>${curSeg()}</div>
 <div class="big">${A(M(T.value))}</div>
 <div class="answer">${R.state==='CLOSED'?'Last session':'Today'}: <b class="${cls(dayG)}">${A(SM(dayG))}</b> <span class="${cls(R.pct)}">(${pct(R.pct)})</span> <span class="muted small">vs ${baseLab}</span></div>
 <div class="status"><span class="dot ${st.dot}"></span><span>${esc(st.lab)}</span></div>
 <div class="pxline" style="margin-top:4px"><span class="px">${usd(R.px)}</span><span class="${cls(R.chg)}"><b>${susd(R.chg)}</b> (${pct(R.pct)})</span></div>
 <div class="muted small">${esc(priceWhen())} · previous close ${usd(R.base)} (${dL(R.baseDate)}) · ${esc(R.src)}</div>`;
 if(R.state==='POST'&&R.regClose)h+=`<div class="small" style="margin-top:4px">Regular session closed at ${usd(R.regClose)} (${pct(R.regClose/R.base-1)}); after-hours since then ${pct(R.px/R.regClose-1)}.</div>`;
 if(R.afterLine)h+=`<div class="small muted" style="margin-top:4px">After-hours last ${usd(R.afterLine.px)} (${pct(R.afterLine.chg)}) — not counted until the next session.</div>`;
 h+=`<div class="small muted" style="margin-top:4px">${esc(nextText())}</div>`;
 if(ses.gap!==5)h+=`<div class="note small">Clock-change week: the US and UK are ${ses.gap} hours apart, so the US market opens at ${ukT(TM.zoned(ses.today,9,30,'America/New_York'))} UK this week.</div>`;
 if(WHO==='all')h+=`<div class="ppl">${all.people.map(p=>{const g=p.shares*R.chg*fx;return`<button data-who="${esc(p.name)}"><span>${esc(p.name)} · ${+p.shares.toFixed(2)} shares</span><b>${A(M(p.value))}</b><i class="${cls(g)}">${A(SM(g))} ${R.state==='CLOSED'?'last session':'today'}</i></button>`}).join('')}</div>`;
 h+=`<div class="small muted" style="margin-top:10px">$1 = £${fx.toFixed(4)} (£1 = $${(1/fx).toFixed(4)}) · ${esc(FX.src)}${FX.daily?'':' · '+ukT(FX.time)+' UK'}</div></div>`;
 h+=staleNote();
 if(hits.length)h+=`<div class="banner">🔔 Alert: TSLA at ${usd(R.px)} ${hits.join(' and ')}.</div>`;
 // gain since bought (choice of £ or $)
 const gu=T.gainUsd/T.costUsd;
 h+=`<div class="card"><div class="mhd"><h2>Gain since you bought</h2>${curSeg()}</div>`;
 if(U){h+=`<div class="rowx"><span>Paid</span><b>${A(usd(T.costUsd,0))} <span class="muted small">avg ${usd(T.avgUsd)}</span></b></div>
 <div class="rowx"><span>Worth now</span><b>${A(usd(T.valueUsd,0))}</b></div>
 <div class="rowx"><span>Gain</span><b class="${cls(T.gainUsd)}">${A(susd(T.gainUsd,0))} (${pct(gu,1)})</b></div>
 <p class="muted tiny" style="margin:8px 0 0">In dollars: today’s share price against your average buy price. The pound/dollar rate doesn’t affect this figure.</p>`}
 else if(T.known){h+=`<div class="rowx"><span>Paid ${T.est?'<span class="tag">estimate</span>':'<span class="tag ok">your figure</span>'}</span><b>${A(gbp(T.costGbp))}</b></div>
 <div class="rowx"><span>Worth now</span><b>${A(gbp(T.value))}</b></div>
 <div class="rowx"><span>Gain</span><b class="${cls(T.gainGbp)}">${A(sgbp(T.gainGbp))} (${pct(T.gainGbp/T.costGbp,1)})</b></div>
 <div class="rowx"><span>…from the share price</span><b class="${cls(T.priceEffect)}">${A(sgbp(T.priceEffect))}</b></div>
 <div class="rowx"><span>…from the pound/dollar rate</span><b class="${cls(T.fxEffect)}">${A(sgbp(T.fxEffect))}</b></div>
 <p class="muted tiny" style="margin:8px 0 0">Worth now in £ minus the pounds you actually paid${T.est?' (estimated from each buy date’s exchange rate)':''}, so currency moves are included.</p>`}
 else{h+=`<div class="rowx"><span>Paid <span class="tag">at today’s rate</span></span><b>${A(gbp(T.costUsd*fx))}</b></div>
 <div class="rowx"><span>Worth now</span><b>${A(gbp(T.value))}</b></div>
 <div class="rowx"><span>Gain <span class="tag">at today’s rate</span></span><b class="${cls(T.gainAtToday)}">${A(sgbp(T.gainAtToday))} (${pct(gu,1)})</b></div>
 <p class="muted small" style="margin:8px 0 0">The pounds you paid aren’t recorded yet, so this converts the dollar gain at today’s rate, which leaves out how the pound has moved since you bought. Add the “£ paid in” figure from Moneybox / Trading 212 in <a href="#" data-go="rec">Records</a> for an exact £ gain.</p>`}
 h+=`<p class="muted tiny" style="margin:6px 0 0">Rate: ${fxAsOf()}</p></div>`;
 // performance
 const undated=sc.some(p=>p.accounts.some(a=>a.lots.some(l=>!l.date)));
 h+=`<div class="card"><h2>How it’s gone</h2><div class="tw"><table class="perf"><tr><th>Period</th><th>TSLA $</th><th>In £</th><th>Your £</th></tr>`;
 for(const[k,lab]of PER){const d0=TM.startDate(S,R,k);const p=d0&&TM.perf(S,sc,R,fx,d0);if(!p)continue;h+=`<tr><td>${lab}<div class="tiny muted">since ${dL(d0,{day:'numeric',month:'short',year:'2-digit'})}</div></td><td class="${cls(p.usdPct)}">${pct(p.usdPct,1)}</td><td class="${cls(p.gbpPct)}">${pct(p.gbpPct,1)}</td><td class="${cls(p.pnl)}">${A(sgbp(p.pnl))}</td></tr>`}
 h+=`</table></div><p class="muted tiny" style="margin:8px 0 0">“In £” is the share price converted at each day’s exchange rate, so the gap from the $ column is the pound’s move. ${undated?'No buy dates are recorded, so longer periods assume you held today’s shares throughout.':'Uses your dated buys, so new money isn’t counted as gain.'}</p></div>`;
 // next event
 const ev=upcoming()[0];if(ev)h+=`<div class="card"><h2>Coming up</h2>${evHtml(ev)}<a href="#" data-go="plan" class="small">All dates →</a></div>`;
 el.innerHTML=h}

/* ---------- charts ---------- */
const RNG=[['1D','1D'],['5D','5D'],['1M','1M'],['6M','6M'],['YTD','YTD'],['1Y','1Y'],['5Y','5Y'],['10Y','10Y']];
function chartData(){const k=CH.rng,sc=scope(),fx=FX.rate;
 if(k==='1D'||k==='5D'){const raw=(F&&F.ranges&&F.ranges[k==='1D'?'1d':'5d'])||[];const sh=TM.sharesOnPeople(sc,'9999');
  const hrs=raw.length?TM.hours(TM.nyDate(raw[raw.length-1][0]*1000)):null;
  const pts=raw.map(([t,c])=>({t:t*1000,c,v:sh*c*fx,ext:k==='1D'&&hrs&&(t*1000<hrs.open||t*1000>=hrs.close),lab:(k==='1D'?'':ukD(t*1000)+' ')+ukT(t*1000)+' UK'}));
  return{pts,intraday:true,note:`Intraday from Yahoo via the GitHub feed (updated ${F?ukD(F.updated*1000)+' '+ukT(F.updated*1000):'—'} UK)${k==='1D'?'; shaded = pre-market / after-hours':''}.`}}
 const rows=S.rows,last=rows[rows.length-1].d;let d0;
 if(k==='YTD')d0=(+last.slice(0,4)-1)+'-12-31';else{const days={'1M':30,'6M':182,'1Y':365,'5Y':1826,'10Y':3660}[k];d0=TM.addDays(last,-days)}
 let i=rows.findIndex(r=>r.d>=d0);if(i<0)i=0;if(k==='YTD'&&i>0)i--;
 const sp=S.spy;const pts=rows.slice(i).map(r=>({d:r.d,c:r.c,v:TM.sharesOnPeople(sc,r.d)*r.c*fxOn(r.d),spy:TM.lookup(sp,r.d),lab:dL(r.d,{day:'numeric',month:'short',year:'numeric'}),prov:r.prov}));
 if(R&&pts.length&&R.state!=='CLOSED'){const lp=pts[pts.length-1];const today=R.state==='PRE'?null:R.regDate;if(R.ext||R.state==='REGULAR'){if(lp.d===today){lp.c=R.px;lp.v=TM.sharesOnPeople(sc,'9999')*R.px*fx}}}
 return{pts,intraday:false,note:'Daily closes from Yahoo Finance (split-adjusted); £ uses each day’s USD→GBP rate and the shares you held that day.'}}
function svgChart(D){const W=360,Hh=210,pl=46,pr=8,pt=10,pb=22;const P=D.pts;if(P.length<2)return'<p class="muted small">Not enough data for this range yet.</p>';
 const mode=CH.mode;let ys;
 if(mode==='spy'){const c0=P[0].c,s0=P.find(p=>p.spy)?.spy;P.forEach(p=>{p.y=(p.c/c0-1)*100;p.y2=s0&&p.spy?(p.spy/s0-1)*100:null});ys=P.flatMap(p=>[p.y,p.y2]).filter(fin)}
 else{P.forEach(p=>p.y=mode==='gbp'?p.v:p.c);ys=P.map(p=>p.y)}
 const refs=[];if(mode==='usd'){const T=val(scope()).tot;if(T.avgUsd)refs.push({y:T.avgUsd,lab:'your avg '+usd(T.avgUsd,0)})}
 else if(mode==='gbp'){const T=val(scope()).tot;if(T.known)refs.push({y:T.costGbp,lab:'paid '+gbp(T.costGbp)})}
 let mn=Math.min(...ys),mx=Math.max(...ys);refs.forEach(r=>{if(r.y>mn-(mx-mn)*.6&&r.y<mx+(mx-mn)*.6){mn=Math.min(mn,r.y);mx=Math.max(mx,r.y)}else r.off=true});const pad=(mx-mn)*.06||1;mn-=pad;mx+=pad;
 const X=i=>pl+(W-pl-pr)*i/(P.length-1),Y=v=>pt+(Hh-pt-pb)*(1-(v-mn)/(mx-mn));
 const fy=v=>mode==='spy'?(v>=0?'+':'')+v.toFixed(0)+'%':mode==='gbp'?(Math.abs(v)>=1e6?'£'+(v/1e6).toFixed(2)+'m':'£'+Math.round(v/1000)+'k'):'$'+(v>=1000?Math.round(v):v.toFixed(v<100?1:0));
 const up=P[P.length-1].y>=P[0].y;const col=mode==='spy'?'#e31937':up?'#5be49b':'#ff7a7a';
 let s=`<svg class="chart" id="chartSvg" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Price chart">`;
 for(let g=0;g<=4;g++){const v=mn+(mx-mn)*g/4,y=Y(v);s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="#243262" stroke-width="1"/><text x="${pl-5}" y="${y+4}" fill="#9aa6c8" font-size="10" text-anchor="end">${fy(v)}</text>`}
 if(D.intraday){let a=null;P.forEach((p,i)=>{if(p.ext&&a==null)a=i;if((!p.ext||i===P.length-1)&&a!=null){s+=`<rect x="${X(a)}" y="${pt}" width="${Math.max(1,X(i)-X(a))}" height="${Hh-pt-pb}" fill="#6aa8ff14"/>`;a=null}})}
 const xl=[0,Math.floor((P.length-1)/2),P.length-1];xl.forEach((i,j)=>{const p=P[i];const t=D.intraday?(CH.rng==='1D'?ukT(p.t):ukD(p.t)):dL(p.d,CH.rng==='5Y'||CH.rng==='10Y'?{month:'short',year:'numeric'}:{day:'numeric',month:'short'});s+=`<text x="${X(i)}" y="${Hh-6}" fill="#9aa6c8" font-size="10" text-anchor="${j===0?'start':j===2?'end':'middle'}">${t}</text>`});
 refs.filter(r=>!r.off).forEach(r=>{const y=Y(r.y);s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="#ffb84d" stroke-dasharray="4 4"/><text x="${W-pr}" y="${y-4}" fill="#ffb84d" font-size="10" text-anchor="end">${esc(r.lab)}</text>`});
 const path=P.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.y).toFixed(1)).join('');
 if(mode!=='spy')s+=`<path d="${path}L${X(P.length-1)} ${Hh-pb}L${pl} ${Hh-pb}Z" fill="${col}" opacity=".10"/>`;
 s+=`<path d="${path}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>`;
 if(mode==='spy'){const p2=P.map((p,i)=>fin(p.y2)?(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.y2).toFixed(1):'').join('').replace(/^L/,'M');s+=`<path d="${p2}" fill="none" stroke="#6aa8ff" stroke-width="1.6"/>`}
 s+=`<line id="cx" x1="0" x2="0" y1="${pt}" y2="${Hh-pb}" stroke="#fff6" visibility="hidden"/><circle id="cdot" r="4" fill="#fff" visibility="hidden"/></svg>`;
 return{svg:s,X,Y,P,W,fy}}
function renderCharts(){const el=Q$('#s-charts');if(!R){el.innerHTML='';return}const D=chartData();const C=svgChart(D);
 let h=`<div class="card"><div class="mhd"><h2>${CH.mode==='spy'?'TSLA vs S&amp;P 500':CH.mode==='gbp'?esc(whoName())+' · value in £':'TSLA share price'}</h2></div>
 <div class="seg sm" id="segMode"><button data-m="usd" class="${CH.mode==='usd'?'on':''}">$ price</button><button data-m="gbp" class="${CH.mode==='gbp'?'on':''}">£ value</button><button data-m="spy" class="${CH.mode==='spy'?'on':''}">vs S&amp;P</button></div>
 <div class="rng" id="rngBtns">${RNG.map(([k,l])=>`<button data-r="${k}" class="${CH.rng===k?'on':''}" ${CH.mode==='spy'&&(k==='1D'||k==='5D')?'disabled style="opacity:.4"':''}>${l}</button>`).join('')}</div>
 <div class="chartbox">${typeof C==='string'?C:C.svg}</div><div id="chRead" class="small" style="min-height:20px;margin-top:4px"></div>`;
 if(typeof C!=='string'){const P=D.pts,a=P[0],b=P[P.length-1];const hi=P.reduce((m,p)=>p.c>m.c?p:m,a),lo=P.reduce((m,p)=>p.c<m.c?p:m,a);
  if(CH.mode==='spy'){h+=`<div class="rowx"><span>TSLA</span><b class="${cls(b.y)}">${pct(b.y/100,1)}</b></div><div class="rowx"><span>S&amp;P 500 (SPY)</span><b class="${cls(b.y2||0)}">${pct((b.y2||0)/100,1)}</b></div>`}
  else{h+=`<div class="rowx"><span>${D.intraday?'First to last point':'Change over range'}</span><b class="${cls(b.c-a.c)}">${susd(b.c-a.c)} (${pct(b.c/a.c-1,1)})</b></div>`;
   if(CH.mode==='gbp')h+=`<div class="rowx"><span>Value change</span><b class="${cls(b.v-a.v)}">${A(sgbp(b.v-a.v))} (${pct(b.v/a.v-1,1)})</b></div>`;
   h+=`<div class="rowx"><span>High / low</span><b>${usd(hi.c)} · ${usd(lo.c)}</b></div>`}}
 h+=`<p class="muted tiny" style="margin:8px 0 0">${esc(D.note)} Drag across the chart to read values.</p></div>`;
 if(!D.intraday)h+=trendCard(D.pts);
 h+=statsCard();el.innerHTML=h;
 if(typeof C!=='string')bindScrub(C)}
function trendCard(P){if(P.length<3)return'';const ds=[];for(let i=1;i<P.length;i++){const di=TM.dayInfo(S,scope(),P[i].d,FX.rate);if(di)ds.push(di)}if(!ds.length)return'';
 const up=ds.filter(d=>d.chg>=0),dn=ds.filter(d=>d.chg<0);const best=ds.reduce((m,d)=>d.pct>m.pct?d:m),worst=ds.reduce((m,d)=>d.pct<m.pct?d:m);
 const sumUp=up.reduce((s,d)=>s+d.gbp,0),sumDn=dn.reduce((s,d)=>s+d.gbp,0);
 return`<div class="card"><h2>Up and down days (${CH.rng})</h2><div class="split"><i style="width:${up.length/ds.length*100}%;background:var(--ok)"></i><i style="width:${dn.length/ds.length*100}%;background:var(--bad)"></i></div>
 <div class="rowx"><span>${up.length} up days</span><b class="up">${A(sgbp(sumUp))}</b></div><div class="rowx"><span>${dn.length} down days</span><b class="dn">${A(sgbp(sumDn))}</b></div>
 <div class="rowx"><span>Best day · ${dL(best.d)}</span><b class="up">${pct(best.pct,1)} · ${A(sgbp(best.gbp))}</b></div><div class="rowx"><span>Worst day · ${dL(worst.d)}</span><b class="dn">${pct(worst.pct,1)} · ${A(sgbp(worst.gbp))}</b></div>
 <p class="muted tiny" style="margin:6px 0 0">£ per day = shares held × that day’s price move × that day’s exchange rate.</p></div>`}
function statsCard(){const rows=S.rows,last=rows[rows.length-1];const y1=rows.filter(r=>r.d>TM.addDays(last.d,-365));const hi=y1.reduce((m,r)=>r.c>m.c?r:m),lo=y1.reduce((m,r)=>r.c<m.c?r:m);const ath=rows.reduce((m,r)=>r.c>m.c?r:m);
 return`<div class="card"><h2>Key levels</h2><div class="rowx"><span>52-week high close</span><b>${usd(hi.c)} <span class="muted small">${dL(hi.d,{day:'numeric',month:'short',year:'2-digit'})}</span></b></div>
 <div class="rowx"><span>52-week low close</span><b>${usd(lo.c)} <span class="muted small">${dL(lo.d,{day:'numeric',month:'short',year:'2-digit'})}</span></b></div>
 <div class="rowx"><span>Record close (since 2016)</span><b>${usd(ath.c)} <span class="muted small">${dL(ath.d,{day:'numeric',month:'short',year:'2-digit'})}</span></b></div>
 <div class="rowx"><span>Now vs record</span><b class="${cls(R.px/ath.c-1)}">${pct(R.px/ath.c-1,1)}</b></div></div>`}
function bindScrub(C){const svg=Q$('#chartSvg');if(!svg)return;const out=Q$('#chRead'),cx=svg.querySelector('#cx'),cd=svg.querySelector('#cdot');
 const show=e=>{const r=svg.getBoundingClientRect();const x=(e.clientX-r.left)*C.W/r.width;let i=Math.round((x-46)/((C.W-54)/(C.P.length-1)));i=Math.max(0,Math.min(C.P.length-1,i));const p=C.P[i];
  cx.setAttribute('x1',C.X(i));cx.setAttribute('x2',C.X(i));cx.setAttribute('visibility','visible');cd.setAttribute('cx',C.X(i));cd.setAttribute('cy',C.Y(p.y));cd.setAttribute('visibility','visible');
  out.innerHTML=`<b>${esc(p.lab)}</b> · ${usd(p.c)}${CH.mode==='gbp'?' · '+A(gbp(p.v)):''}${CH.mode==='spy'?` · TSLA ${pct(p.y/100,1)} · S&amp;P ${fin(p.y2)?pct(p.y2/100,1):'—'}`:''}${p.ext?' · extended hours':''}${p.prov?' · so far today':''}`};
 svg.addEventListener('pointerdown',show);svg.addEventListener('pointermove',show)}

/* ---------- calendar ---------- */
function heat(p){if(!fin(p))return'#0e1530';const a=Math.min(1,Math.abs(p)/0.06);return p>=0?`rgba(46,190,110,${0.14+a*0.6})`:`rgba(235,70,80,${0.14+a*0.6})`}
function monthDays(ym){const[y,m]=ym.split('-').map(Number);const n=new Date(Date.UTC(y,m,0)).getUTCDate();const out=[];for(let d=1;d<=n;d++){const ds=`${ym}-${String(d).padStart(2,'0')}`;const w=TM.dow(ds);if(w>0&&w<6)out.push(ds)}return out}
const ymAdd=(ym,n)=>{let[y,m]=ym.split('-').map(Number);m+=n;while(m<1){m+=12;y--}while(m>12){m-=12;y++}return`${y}-${String(m).padStart(2,'0')}`};
function renderCal(){const el=Q$('#s-cal');if(!R){el.innerHTML='';return}const rows=S.rows,last=rows[rows.length-1].d;CAL.ym=CAL.ym||last.slice(0,7);CAL.year=CAL.year||+last.slice(0,4);
 let h=`<div class="seg sm" id="segCal" style="margin-top:10px"><button data-v="month" class="${CAL.view==='month'?'on':''}">Month</button><button data-v="year" class="${CAL.view==='year'?'on':''}">Year</button><button data-v="all" class="${CAL.view==='all'?'on':''}">All years</button></div>`;
 if(CAL.view==='month')h+=calMonth(last);else if(CAL.view==='year')h+=calYear(last);else h+=calAll();
 el.innerHTML=h;bindSwipe()}
function calMonth(last){const ym=CAL.ym,sc=scope(),fx=FX.rate;const first=S.rows[1].d.slice(0,7);
 let h=`<div class="card"><div class="mhd"><button class="nav2" id="mPrev" ${ym<=first?'disabled':''} aria-label="Previous month">‹</button><h2>${dL(ym+'-15',{month:'long',year:'numeric'})}</h2><button class="nav2" id="mNext" ${ym>=last.slice(0,7)?'disabled':''} aria-label="Next month">›</button></div>
 <div class="cal" id="calGrid">${['Mon','Tue','Wed','Thu','Fri'].map(d=>`<div class="hd">${d}</div>`).join('')}`;
 const days=monthDays(ym);for(let k=1;k<TM.dow(days[0]);k++)h+='<div class="c e"></div>';
 for(const ds of days){const dn=+ds.slice(8);
  if(TM.HOL[ds]){h+=`<div class="c x" title="${esc(TM.HOL[ds])}"><b>${dn}</b><span class="g">Closed</span></div>`;continue}
  const di=TM.dayInfo(S,sc,ds,fx);if(!di){h+=`<div class="c x"><b>${dn}</b></div>`;continue}
  h+=`<div class="c${CAL.sel===ds?' sel':''}${di.r.prov?' prov':''}" data-d="${ds}" style="background:${heat(di.pct)}"><b>${dn}${TM.EARLY[ds]?' ½':''}</b><span class="p">${pct(di.pct,1)}</span><span class="g amt">${kg(di.gbp)}</span></div>`}
 h+=`</div>`;const ms=TM.monthStats(S,sc,ym,fx);
 if(ms)h+=`<div class="kpis"><div><span>Month</span><b class="${cls(ms.pct||0)}">${pct(ms.pct,1)}</b><i>${ms.prov?'so far · ':''}${usd(ms.last.c)} last close</i></div><div><span>${esc(whoName())}</span><b class="${cls(ms.gbp)}">${A(sgbp(ms.gbp))}</b><i>${ms.up} up · ${ms.dn} down days</i></div></div>
  <div class="small muted" style="margin-top:8px">Best ${ms.best?dL(ms.best.d)+' '+pct(ms.best.pct,1):'—'} · worst ${ms.worst?dL(ms.worst.d)+' '+pct(ms.worst.pct,1):'—'}. ½ = 1 p.m. ET early close. Swipe for other months.</div>`;
 h+=`</div><div id="dayCard">${CAL.sel?dayCard(CAL.sel):'<div class="card"><p class="muted small" style="margin:0">Tap a day to see how it traded and what it meant in pounds.</p></div>'}</div>`;return h}
function dayCard(ds){const sc=scope(),di=TM.dayInfo(S,sc,ds,FX.rate);if(!di)return'';const r=di.r,p=di.prev;const undated=sc.some(x=>x.accounts.some(a=>a.lots.some(l=>!l.date)));
 let h=`<div class="card"><h2>${dL(ds,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}${r.prov?' <span class="tag">so far</span>':''}${TM.EARLY[ds]?' <span class="tag blue">early close</span>':''}</h2>
 <div class="pxline"><span class="px">${usd(r.c)}</span><b class="${cls(di.chg)}">${susd(di.chg)} (${pct(di.pct)})</b></div><div class="muted small">vs ${usd(p.c)} close on ${dL(p.d)}</div>`;
 if(r.o!=null)h+=`<div class="ohlc"><div><span>Open</span><b>${usd(r.o)}</b></div><div><span>High</span><b>${usd(r.h)}</b></div><div><span>Low</span><b>${usd(r.l)}</b></div><div><span>Close</span><b>${usd(r.c)}</b></div></div>
 <div class="small muted">Opened ${pct(r.o/p.c-1,1)} vs the previous close · day range ${pct((r.h-r.l)/p.c,1)}${r.v?' · '+(r.v/1e6).toFixed(1)+'m shares traded':''}</div>`;
 h+=`<h3>In pounds ($1 = £${di.fx.toFixed(4)} that day)</h3>`;
 di.per.forEach(x=>{h+=`<div class="rowx"><span>${esc(x.name)} <span class="muted small">${+x.sh.toFixed(2)} sh · worth ${A(gbp(x.val))}</span></span><b class="${cls(x.gbp)}">${A(sgbp(x.gbp))}</b></div>`});
 if(di.per.length>1)h+=`<div class="rowx"><span><b>Together</b></span><b class="${cls(di.gbp)}">${A(sgbp(di.gbp))}</b></div>`;
 if(undated)h+=`<p class="muted tiny" style="margin:6px 0 0">No buy dates are recorded, so this uses your current share counts for every day. Add dated buys in Records to make past days exact.</p>`;
 return h+'</div>'}
function calYear(last){const y=CAL.year,sc=scope(),fx=FX.rate;const y0=+S.rows[1].d.slice(0,4),y1=+last.slice(0,4);
 let h=`<div class="card"><div class="mhd"><button class="nav2" id="yPrev" ${y<=y0?'disabled':''}>‹</button><h2>${y}</h2><button class="nav2" id="yNext" ${y>=y1?'disabled':''}>›</button></div><div class="yr">`;
 let gT=0,up=0,dn=0;for(let m=1;m<=12;m++){const ym=`${y}-${String(m).padStart(2,'0')}`;const ms=TM.monthStats(S,sc,ym,fx);if(ms){gT+=ms.gbp;up+=ms.up;dn+=ms.dn}
  const days=monthDays(ym);let g='';for(let k=1;k<TM.dow(days[0]);k++)g+='<i style="background:transparent"></i>';
  for(const ds of days){const di=S.idx[ds]!=null?TM.dayInfo(S,sc,ds,fx):null;g+=`<i style="background:${di?heat(di.pct):TM.HOL[ds]?'#0b1020':'#16204a'}"></i>`}
  h+=`<div class="mini" data-ym="${ym}"><h4><span>${MON[m-1]}</span><span class="${ms?cls(ms.pct||0):'muted'}">${ms&&fin(ms.pct)?pct(ms.pct,0):''}</span></h4><div class="g5">${g}</div></div>`}
 const yr=S.rows.filter(r=>r.d.startsWith(y+''));const pv=S.rows[S.idx[yr[0]?.d]-1];
 h+=`</div><div class="kpis"><div><span>${y} share price</span><b class="${cls(pv?yr[yr.length-1].c/pv.c-1:0)}">${pv?pct(yr[yr.length-1].c/pv.c-1,1):'—'}</b><i>${up} up · ${dn} down days</i></div><div><span>${esc(whoName())} (daily £ moves)</span><b class="${cls(gT)}">${A(sgbp(gT))}</b><i>at shares held each day</i></div></div><p class="muted tiny" style="margin:8px 0 0">Tap a month to open it.</p></div>`;return h}
function calAll(){const sc=scope(),fx=FX.rate;const last=S.rows[S.rows.length-1].d;const y0=+S.rows[1].d.slice(0,4),y1=+last.slice(0,4);
 let h=`<div class="card"><h2>Monthly moves (share price)</h2><div class="tw"><table class="mt"><tr><th></th>${MON.map(m=>`<th>${m[0]}</th>`).join('')}<th>Year</th></tr>`;
 for(let y=y1;y>=y0;y--){h+=`<tr><td><b>${y}</b></td>`;for(let m=1;m<=12;m++){const ym=`${y}-${String(m).padStart(2,'0')}`;const ms=TM.monthStats(S,sc,ym,fx);h+=ms&&fin(ms.pct)?`<td data-ym="${ym}" style="background:${heat(ms.pct/3)}">${Math.round(ms.pct*100)}</td>`:'<td></td>'}
  const yr=S.rows.filter(r=>r.d.startsWith(y+''));const pv=yr.length?S.rows[S.idx[yr[0].d]-1]:null;const yp=pv?yr[yr.length-1].c/pv.c-1:null;h+=`<td style="background:${heat((yp||0)/6)}" data-y="${y}">${fin(yp)?Math.round(yp*100):''}</td></tr>`}
 return h+`</table></div><p class="muted tiny" style="margin:8px 0 0">% change month by month (close vs the previous month’s last close). Tap a month to open it, or a year for its heatmap.</p></div>`}
function bindSwipe(){const g=Q$('#calGrid');if(!g)return;let x0=null;g.addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true});g.addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>50){const b=Q$(dx<0?'#mNext':'#mPrev');if(b&&!b.disabled)b.click()}})}

/* ---------- events ---------- */
function upcoming(){const now=Date.now(),lim=now+45*864e5,out=[];
 ((E&&E.events)||[]).forEach(e=>{const t=Date.parse(e.t);if(t>now-6*36e5)out.push({t,title:e.title,detail:e.detail,status:e.status,src:e.src,url:e.url})});
 // Yahoo / CNBC earnings estimates update the curated one if they move
 const ye=N&&N.earnings&&N.earnings.dates&&N.earnings.dates[0];if(ye){const ev=out.find(x=>/results/i.test(x.title));const t=ye*1000;if(ev&&Math.abs(ev.t-t)>36e5*20){ev.detail+=` Yahoo now shows ${ukD(t)}.`}if(ev&&N.earnings.estimate===false){ev.status='confirmed';ev.t=t+5*60e3}}
 for(let d=TM.nyDate(now);Date.parse(d+'T23:00:00Z')<lim;d=TM.addDays(d,1)){
  if(TM.HOL[d]&&TM.dow(d)%6)out.push({t:Date.parse(d+'T14:30:00Z'),title:'US market closed · '+TM.HOL[d],detail:'No trading in Tesla shares today.',status:'confirmed',src:'NYSE holiday calendar',url:SRC.nyse.u,mkt:1});
  if(TM.EARLY[d]){const h=TM.hours(d);out.push({t:h.close,title:'US market closes early (1 p.m. ET)',detail:`${TM.EARLY[d]}: regular trading ends ${ukT(h.close)} UK; after-hours until ${ukT(h.postEnd)} UK.`,status:'confirmed',src:'NYSE holiday calendar',url:SRC.nyse.u,mkt:1})}
  const t=Date.parse(d+'T15:00:00Z'),g=TM.ukNyGap(t),gp=TM.ukNyGap(t-864e5);if(g!==gp)out.push({t,title:g===4?'Clock change: US market opens 13:30 UK':'Clocks back in step: US market opens 14:30 UK',detail:g===4?'US clocks have moved but UK clocks haven’t yet, so US trading starts and ends an hour earlier in UK time until the UK changes.':'UK and US clocks are 5 hours apart again.',status:'confirmed',src:'Time zones (computed)',url:'https://www.timeanddate.com/time/zone/usa/new-york',mkt:1})}
 return out.sort((a,b)=>a.t-b.t)}
function evHtml(e){const d=new Date(e.t);const days=Math.ceil((e.t-Date.now())/864e5);
 return`<div class="ev"><div class="dt"><b>${d.toLocaleDateString('en-GB',{...UK,day:'numeric'})}</b><span>${d.toLocaleDateString('en-GB',{...UK,month:'short'})}</span></div><div><b>${esc(e.title)}</b> ${e.status==='estimate'?'<span class="tag">estimate</span>':'<span class="tag ok">confirmed</span>'}
 <div class="small muted">${ukD(e.t)}${e.mkt?'':' · '+ukT(e.t)+' UK'} · ${days<=0?'today':days===1?'tomorrow':'in '+days+' days'}</div><div class="small">${esc(e.detail)}</div><div class="tiny"><a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.src)}</a></div></div></div>`}

/* ---------- plan ---------- */
function taxYear(){const n=new Date();const y=n.getMonth()>3||(n.getMonth()===3&&n.getDate()>=6)?n.getFullYear():n.getFullYear()-1;return{y,end:new Date(Date.UTC(y+1,3,5,23,0)),lab:`${y}/${String(y+1).slice(2)}`}}
function wiOut(){const sc=scope();const px=WI.px??Math.round(R.px),fx=WI.fx??FX.rate;const Vw=val(sc,px,fx),Vn=val(sc);const T=Vw.tot;const an=N&&N.analysts;
 return`<div class="big">${A(gbp(T.value))}</div><div class="answer">if TSLA is <b>${usd(px,0)}</b> and $1 = £${fx.toFixed(3)} · <span class="${cls(T.value-Vn.tot.value)}">${A(sgbp(T.value-Vn.tot.value))} vs now</span></div>
 ${Vw.people.map(p=>`<div class="rowx"><span>${esc(p.name)} · ${+p.shares.toFixed(2)} sh</span><b>${A(gbp(p.value))} <span class="small ${cls(p.gainUsd)}">${pct(p.gainUsd/p.costUsd,0)} on cost</span></b></div>`).join('')}
 <div class="small muted" style="margin-top:6px">Break-even price: ${Vw.people.map(p=>`${esc(p.name)} ${usd(p.avgUsd)}`).join(' · ')} (average buy price).${an?` Analyst targets (${an.count}, Yahoo, ${ukD(an.asOf*1000)}): low ${usd(an.low,0)}, median ${usd(an.median,0)}, high ${usd(an.high,0)}.`:''}</div>`}
function renderPlan(){const el=Q$('#s-plan');if(!R){el.innerHTML='';return}const all=PEOPLE();
 const px=WI.px??Math.round(R.px),fx=WI.fx??FX.rate;
 const rows=S.rows,last=rows[rows.length-1];const y1=rows.filter(r=>r.d>TM.addDays(last.d,-365));const hi=Math.max(...y1.map(r=>r.c)),lo=Math.min(...y1.map(r=>r.c)),ath=Math.max(...rows.map(r=>r.c));
 const an=N&&N.analysts;const chips=[['Now',Math.round(R.px)],['52-wk low',Math.round(lo)],['52-wk high',Math.round(hi)],['Record',Math.round(ath)],an&&['Analyst avg',Math.round(an.mean)],['$500',500],['$750',750],['$1,000',1000]].filter(Boolean);
 let h=`<div class="card hero"><div class="eyebrow">What if · ${esc(whoName())}</div><div id="wiOut">${wiOut()}</div>
 <div class="sl"><div class="top"><span>Share price</span><b id="wiPxL">${usd(px,0)}</b></div><input type="range" id="wiPx" min="100" max="1500" step="1" value="${px}" aria-label="Share price"></div>
 <div class="chips" id="wiChips">${chips.map(([l,v])=>`<button class="chip${px===v?' on':''}" data-px="${v}">${l[0]==='$'?l:l+' '+usd(v,0)}</button>`).join('')}</div>
 <div class="sl"><div class="top"><span>Exchange rate ($1 = £)</span><b id="wiFxL">${fx.toFixed(3)}</b></div><input type="range" id="wiFx" min="0.60" max="0.95" step="0.005" value="${fx}" aria-label="Exchange rate"><div class="hint">A stronger pound (lower number) shrinks the £ value of US shares. Now ${FX.rate.toFixed(4)}.</div></div>
 <button class="btn2" id="wiReset" style="margin-top:6px">Back to now</button></div>`;
 // alerts
 const a=ST.alerts;const dist=x=>`<span class="muted small">${pct(x/R.px-1,1)} away</span>`;
 h+=`<div class="card"><h2>Price alerts</h2><p class="small muted" style="margin-top:0">The app checks these whenever it’s open and shows a banner on Today. Your automatic alert messages are paused; tap “Copy for Grok Bot” and send it to me when you want them back on.</p>
 <div class="f2"><label class="f"><span>Alert above ($, comma-separated)</span><input id="alAbove" inputmode="decimal" value="${(a.above||[]).join(', ')}"></label><label class="f"><span>Alert below ($)</span><input id="alBelow" inputmode="decimal" value="${(a.below||[]).join(', ')}"></label></div>
 <label class="f"><span>Daily move of at least (%)</span><input id="alMove" inputmode="decimal" value="${a.move??''}"></label>
 ${(a.above||[]).map(x=>`<div class="rowx"><span>Above ${usd(x,0)}</span>${R.px>=x?'<b class="up">hit</b>':dist(x)}</div>`).join('')}${(a.below||[]).map(x=>`<div class="rowx"><span>Below ${usd(x,0)}</span>${R.px<=x?'<b class="dn">hit</b>':dist(x)}</div>`).join('')}
 <button class="btn2" id="alCopy" style="margin-top:8px">Copy for Grok Bot</button></div>`;
 // events
 const ev=upcoming().slice(0,8);h+=`<div class="card"><h2>Coming up</h2>${ev.map(evHtml).join('')||'<p class="muted small">Nothing scheduled.</p>'}<p class="muted tiny" style="margin:6px 0 0">Times in UK time. “Estimate” dates follow Tesla’s usual pattern and change once Tesla confirms them.</p></div>`;
 // ISA
 const ty=taxYear();const dl=Math.ceil((ty.end-Date.now())/864e5);
 h+=`<div class="card"><h2>ISA allowance ${ty.lab}</h2><p class="small" style="margin-top:0">Each of you can pay <b>£20,000</b> into ISAs this tax year, which ends <b>5 April ${ty.y+1}</b> (${dl} days). Gains on shares inside an ISA are tax-free. The allowance stays £20,000 for 2027/28.</p>
 ${all.map(p=>{const paid=ST.isaPaid[p.name];return`<div class="f2" style="align-items:end"><label class="f"><span>${esc(p.name)}: paid in this tax year (£)</span><input data-isa="${esc(p.name)}" inputmode="decimal" value="${paid??''}" placeholder="e.g. 5000"></label><div class="small" style="padding-bottom:12px">${fin(+paid)&&paid!==''&&paid!=null?`<b>${gbp(Math.max(0,20000-paid))}</b> left`:'<span class="muted">enter to see what’s left</span>'}</div></div>`}).join('')}
 ${all.some(p=>p.accounts.some(x=>!/isa/i.test(x.type)))?`<div class="note">${all.flatMap(p=>p.accounts.filter(x=>!/isa/i.test(x.type)).map(x=>`${esc(p.name)}’s ${esc(x.platform)} account (${esc(x.type)})`)).join(', ')} isn’t marked as an ISA. If it’s a general investment account, gains when sold above the £3,000 Capital Gains Tax allowance can be taxable. Set the account type in Records.</div>`:''}
 <div class="tiny">${L$('isa')} · ${L$('isa27')} · ${L$('cgt')}</div></div>`;
 h+=`<div class="card"><h2>Your pension plan</h2><p class="small" style="margin:0 0 6px">The pension tracker uses this live Tesla price for the ISA pot it plans your retirement around.</p><a class="btn2" style="display:inline-block;text-decoration:none" href="../pension-tracker/">Open pension tracker →</a></div>`;
 el.innerHTML=h}

/* ---------- records ---------- */
let EDIT={acct:null,lot:null};
function findAcct(id){for(const p of ST.people||[])for(const a of p.accounts)if(a.id===id)return{p,a};return null}
function ensureEdit(){if(!ST.people)ST.people=vaultPeople();ST.edited=true}
function renderRec(){const el=Q$('#s-rec');if(!R){el.innerHTML='';return}if(!ST.people){ST.people=vaultPeople();ST.vsig=vsig();save()}
 const V=val(scope());let h='';
 if(ST.imported)h+=`<div class="good">${esc(ST.imported)}</div>`;
 V.people.forEach(P=>{h+=`<div class="card"><h2>${esc(P.name)} · ${+P.shares.toFixed(4)} shares</h2><div class="muted small">Worth ${A(gbp(P.value))} · average ${usd(P.avgUsd)} · cost ${A(usd(P.costUsd,0))}${P.known?` · paid ${A(gbp(P.costGbp))}${P.est?' (est.)':''}`:''}</div>`;
  P.accts.forEach(x=>{const a=x.a;h+=`<div class="acct"><h3><input data-plat="${a.id}" value="${esc(a.platform)}" style="padding:6px 8px;font-weight:700"><select data-type="${a.id}" style="width:auto;padding:6px 8px">${['ISA','GIA','SIPP','Unknown'].map(t=>`<option ${a.type===t||(t==='GIA'&&/general/i.test(a.type))?'selected':''}>${t}</option>`).join('')}</select></h3>
  <div class="small">${+x.shares.toFixed(4)} shares · avg ${usd(x.avgUsd)} · cost ${A(usd(x.costUsd,0))} · worth ${A(gbp(x.value))}</div>
  <label class="f"><span>£ paid in, from your ${esc(a.platform)} app (optional, makes the £ gain exact)</span><input data-gbp="${a.id}" inputmode="decimal" placeholder="${x.kind==='estimated'?'estimate '+gbp(x.costGbp):'not recorded'}" value="${a.gbpPaid??''}"></label>
  <div>${a.lots.map(l=>{const n=TM.normLot(l);return`<div class="lot"><div><b>${l.date?dL(l.date,{day:'numeric',month:'short',year:'numeric'}):'No date'}</b> · ${n.shares<0?'sold ':''}${+Math.abs(n.shares).toFixed(4)} sh @ ${usd(n.usd)}${l.gbp!=null&&l.gbp!==''?' · '+A(gbp(+l.gbp,2)):''}${l.pre?' <span class="tag blue">pre-split adjusted</span>':''}<div class="tiny muted">${esc(l.note||'')}</div></div><div><button class="xbtn" data-edit="${a.id}|${l.id}">Edit</button> <button class="xbtn" data-del="${a.id}|${l.id}" aria-label="Delete">✕</button></div></div>`}).join('')}</div>
  ${EDIT.acct===a.id?lotForm(a):`<button class="btn2" data-add="${a.id}" style="margin-top:8px">+ Add a buy or sale</button>`}</div>`});
  h+=`<button class="btn2" data-addacct="${esc(P.name)}">+ Add an account</button></div>`});
 h+=`<div class="card"><h2>How accurate is this?</h2>${quality()}<button class="btn2" id="resetRec" style="margin-top:10px">Reset holdings to the spreadsheet figures</button></div>`;
 h+=sourcesCard()+newCard();el.innerHTML=h}
function lotForm(a){const l=EDIT.lot?a.lots.find(x=>x.id===EDIT.lot):null;
 return`<div class="detail" id="lotForm" data-acct="${a.id}"><b>${l?'Edit':'Add a'} ${l&&+l.shares<0?'sale':'buy'}</b>
 <div class="f2"><label class="f"><span>Date (blank if unknown)</span><input type="date" id="lfDate" value="${l?l.date:''}" max="${new Date().toISOString().slice(0,10)}"></label><label class="f"><span>Shares (minus for a sale)</span><input id="lfSh" inputmode="decimal" value="${l?l.shares:''}"></label></div>
 <div class="f2"><label class="f"><span>Price per share ($)</span><input id="lfUsd" inputmode="decimal" value="${l?l.usd:''}"></label><label class="f"><span>Cost in £ incl. fees (optional)</span><input id="lfGbp" inputmode="decimal" value="${l&&l.gbp!=null?l.gbp:''}"></label></div>
 <label class="tog small"><input type="checkbox" id="lfPre" ${l&&l.pre?'checked':''}> Figures are from before a split (old contract note) — adjust them. Only matters for dates before 25 Aug 2022.</label>
 <label class="f"><span>Note</span><input id="lfNote" value="${esc(l?l.note:'')}"></label>
 <div class="f2"><button class="btn2" id="lfSave">Save</button><button class="btn2" id="lfCancel">Cancel</button></div>
 <p class="tiny muted" style="margin:6px 0 0">If you leave £ cost blank on a dated buy, the app estimates it from that day’s exchange rate.</p></div>`}
function quality(){const ppl=PEOPLE();const anyDated=ppl.some(p=>p.accounts.some(a=>a.lots.some(l=>l.date)));const allGbp=ppl.every(p=>p.accounts.every(a=>a.gbpPaid||a.lots.every(l=>l.gbp!=null&&l.gbp!=='')));
 const it=(ok,t)=>`<div class="chk"><span>${ok?'✅':'⚠️'}</span><div>${t}</div></div>`;
 return it(true,'<b>Share counts and average $ prices</b> come from your encrypted spreadsheet figures (plus anything you add here).')+
  it(true,'<b>Prices</b>: live from CNBC, with the session shown; day change is always against the previous regular close.')+
  it(true,'<b>Pounds</b>: today’s values use a live exchange rate; past days use that day’s rate.')+
  it(anyDated,anyDated?'<b>Buy dates</b>: recorded for some holdings, so past days use the shares you held then.':'<b>Buy dates</b>: none recorded, so past days and longer periods assume today’s share counts.')+
  it(allGbp,allGbp?'<b>£ cost</b>: recorded, so the £ gain and the currency effect are exact.':'<b>£ cost</b>: not recorded, so the £ gain is shown at today’s exchange rate and the currency effect can’t be split out.')+
  it(!ppl.some(p=>p.accounts.some(a=>a.type==='Unknown')),'<b>Account types</b>: '+(ppl.some(p=>p.accounts.some(a=>a.type==='Unknown'))?'one account is “Unknown” (Caroline’s Trading 212?) — set ISA or GIA.':'all set.'))}
function sourcesCard(){const hu=H?new Date(H.updated*1000):null;const last=S.rows[S.rows.length-1];
 return`<div class="card"><h2>Sources &amp; data status</h2>
 <div class="rowx"><span>Live price</span><b class="small">${esc(LQ?LQ.src:'—')} · ${LQ?ukT(LQ.at)+' UK':''}</b></div>
 <div class="rowx"><span>Daily history</span><b class="small">to ${dL(last.d)} · updated ${hu?ukD(hu)+' '+ukT(hu)+' UK':'—'}</b></div>
 <div class="rowx"><span>GitHub price feed</span><b class="small">${F?ukD(F.updated*1000)+' '+ukT(F.updated*1000)+' UK':'—'}</b></div>
 <div class="rowx"><span>Exchange rate</span><b class="small">${esc(FX.src)}</b></div>
 ${['cnbc','yahoo','yfx','tv','ecb','nyse','splits','an','agm'].map(k=>`<div class="src">${L$(k)}</div>`).join('')}
 <p class="muted tiny" style="margin:8px 0 0">Prices are split-adjusted: the 5-for-1 (31 Aug 2020) and 3-for-1 (25 Aug 2022) splits are already in the history, so older prices look 15× smaller than on the day. The GitHub feed refreshes several times a day; the app fetches a live quote each time you open it.</p></div>`}
function newCard(){return`<div class="card"><h2>What changed in build 12</h2><ul class="small" style="padding-left:18px;margin:0">
 <li>The <b>£ cost no longer moves with the exchange rate</b>. Build 11 converted your dollar cost at today’s rate, so the “invested” pounds changed daily and the pound’s effect was hidden. Now you can enter what you actually paid in pounds, and the gain is split into share price and currency.</li>
 <li><b>Past days use that day’s exchange rate</b> and, with dated buys, the shares you held then — in the calendar, charts and performance table.</li>
 <li><b>Sessions from the official NYSE calendar</b>: holidays, 1 p.m. early closes, and the weeks when US and UK clocks change on different dates. All times are UK time.</li>
 <li><b>Day change is always against the previous regular close</b>, including pre-market. After-hours trades are shown separately and aren’t mixed into the close.</li>
 <li><b>Pre-market alerts fixed</b>: before the open, build 11’s summary repeated yesterday’s move; now it uses the pre-market price.</li>
 <li><b>History clean-up</b>: one bar per trading day, and today’s bar is marked “so far” until the close.</li>
 <li><b>Your records are encrypted</b> on the phone (build 11 kept them in plain text).</li>
 <li>The price feed now retries its push, so updates aren’t lost when the site changes at the same time.</li></ul></div>`}
const vsig=()=>JSON.stringify(V0.people);

/* ---------- wiring ---------- */
const RENDER={today:renderToday,charts:renderCharts,cal:renderCal,plan:renderPlan,rec:renderRec};
function hdr(){if(!R)return;Q$('#ttl').innerHTML=`${usd(R.px)} <span class="${cls(R.chg)}" style="font-size:14px">${pct(R.pct,1)}</span>`}
function render(){compute();hdr();QA('#segWho button').forEach(b=>b.classList.toggle('on',b.dataset.who===WHO));RENDER[SEC]()}
function go(s){SEC=s;QA('main>section').forEach(x=>x.hidden=x.id!=='s-'+s);QA('#bn button').forEach(b=>b.classList.toggle('on',b.dataset.s===s));render();scrollTo(0,0)}
const nums=s=>String(s).split(/[ ,;]+/).map(x=>parseFloat(x.replace(/[$£]/g,''))).filter(x=>x>0);
function bind(){
 Q$('#bn').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.s)};
 Q$('#segWho').onclick=e=>{const b=e.target.closest('button');if(b){WHO=b.dataset.who;render()}};
 Q$('#refreshBtn').onclick=async()=>{toast('Refreshing prices…');await loadAll(false);render();toast(LQ&&LQ.srcK==='cnbc'?'Live price updated':'Live quote unavailable — using the feed')};
 Q$('#lockBtn').onclick=e=>{e.preventDefault();location.reload()};
 Q$('#fidBtn').textContent=fidGet()?'Face ID: on':'Face ID: off';
 Q$('#fidBtn').onclick=async e=>{e.preventDefault();if(fidGet()){if(confirm('Turn off Face ID on this device? You’ll type your code to open.')){fidOff();Q$('#fidBtn').textContent='Face ID: off'}}else if(await fidOK()){Q$('#fidAsk').hidden=false}else toast('Face ID isn’t available in this browser')};
 Q$('#hideBtn').onclick=e=>{e.preventDefault();document.body.classList.toggle('hide');localStorage.setItem('tsla12.hide',document.body.classList.contains('hide')?'1':'')};
 document.addEventListener('click',e=>{const t=e.target;let b;
  if((b=t.closest('.curseg button'))){CUR=b.dataset.cur;localStorage.setItem('tsla12.cur',CUR);render();return}
  if((b=t.closest('[data-go]'))){e.preventDefault();go(b.dataset.go);return}
  if((b=t.closest('.ppl button'))){WHO=b.dataset.who;render();return}
  if((b=t.closest('#segMode button'))){CH.mode=b.dataset.m;if(CH.mode==='spy'&&/D$/.test(CH.rng))CH.rng='1Y';render();return}
  if((b=t.closest('#rngBtns button'))){if(!b.disabled){CH.rng=b.dataset.r;render()}return}
  if((b=t.closest('#segCal button'))){CAL.view=b.dataset.v;render();return}
  if(t.closest('#mPrev')){CAL.ym=ymAdd(CAL.ym,-1);CAL.sel=null;render();return}
  if(t.closest('#mNext')){CAL.ym=ymAdd(CAL.ym,1);CAL.sel=null;render();return}
  if(t.closest('#yPrev')){CAL.year--;render();return}if(t.closest('#yNext')){CAL.year++;render();return}
  if((b=t.closest('.cal .c[data-d]'))){CAL.sel=b.dataset.d;QA('.cal .c').forEach(c=>c.classList.toggle('sel',c===b));Q$('#dayCard').innerHTML=dayCard(CAL.sel);Q$('#dayCard').scrollIntoView({behavior:'smooth',block:'nearest'});return}
  if((b=t.closest('[data-ym]'))){CAL.ym=b.dataset.ym;CAL.view='month';CAL.sel=null;render();return}
  if((b=t.closest('td[data-y]'))){CAL.year=+b.dataset.y;CAL.view='year';render();return}
  if((b=t.closest('#wiChips .chip'))){WI.px=+b.dataset.px;render();return}
  if(t.closest('#wiReset')){WI.px=null;WI.fx=null;render();return}
  if(t.closest('#alCopy')){const a=ST.alerts;const txt=`Please set my Tesla price alerts to: above ${(a.above||[]).map(x=>'$'+x).join(', ')||'none'}; below ${(a.below||[]).map(x=>'$'+x).join(', ')||'none'}; daily move ${a.move||'off'}%.`;
   (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>toast('Copied — paste it to Grok Bot'),()=>prompt('Copy this:',txt));return}
  if((b=t.closest('[data-add]'))){EDIT={acct:b.dataset.add,lot:null};render();return}
  if((b=t.closest('[data-edit]'))){const[a,l]=b.dataset.edit.split('|');EDIT={acct:a,lot:l};render();return}
  if((b=t.closest('[data-del]'))){const[a,l]=b.dataset.del.split('|');const f=findAcct(a);if(f&&confirm('Delete this entry?')){ensureEdit();f.a.lots=f.a.lots.filter(x=>x.id!==l);save();render()}return}
  if(t.closest('#lfCancel')){EDIT={acct:null,lot:null};render();return}
  if(t.closest('#lfSave')){const f=findAcct(Q$('#lotForm').dataset.acct);const sh=parseFloat(Q$('#lfSh').value),us=parseFloat(Q$('#lfUsd').value);
   if(!f||!sh||!(us>0)){toast('Enter shares and a $ price');return}ensureEdit();const g=Q$('#lfGbp').value.trim();
   const lot={id:EDIT.lot||uid(),date:Q$('#lfDate').value,shares:sh,usd:us,gbp:g===''?null:parseFloat(g.replace(/[£,]/g,'')),pre:Q$('#lfPre').checked&&!!Q$('#lfDate').value&&Q$('#lfDate').value<'2022-08-25',note:Q$('#lfNote').value.trim()};
   if(EDIT.lot)f.a.lots=f.a.lots.map(x=>x.id===EDIT.lot?lot:x);else f.a.lots.push(lot);EDIT={acct:null,lot:null};save();render();toast('Saved (encrypted on this phone)');return}
  if((b=t.closest('[data-addacct]'))){ensureEdit();const p=ST.people.find(x=>x.name===b.dataset.addacct);p.accounts.push({id:uid(),platform:'New account',type:'ISA',gbpPaid:null,lots:[]});save();render();return}
  if(t.closest('#resetRec')){if(confirm('Reset holdings to the spreadsheet figures? Buys you added here will be removed.')){ST.people=vaultPeople();ST.edited=false;ST.vsig=vsig();ST.imported=null;save();render()}return}
 });
 document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='wiPx'||t.id==='wiFx'){if(t.id==='wiPx')WI.px=+t.value;else WI.fx=+t.value;Q$('#wiOut').innerHTML=wiOut();Q$('#wiPxL').textContent=usd(WI.px??Math.round(R.px),0);Q$('#wiFxL').textContent=(WI.fx??FX.rate).toFixed(3);QA('#wiChips .chip').forEach(c=>c.classList.toggle('on',+c.dataset.px===WI.px))}});
 document.addEventListener('change',e=>{const t=e.target;let f;
  if(t.id==='alAbove'||t.id==='alBelow'||t.id==='alMove'){ST.alerts={above:nums(Q$('#alAbove').value),below:nums(Q$('#alBelow').value),move:parseFloat(Q$('#alMove').value)||null};save();render();return}
  if(t.dataset.isa!=null){const v=t.value.trim();ST.isaPaid[t.dataset.isa]=v===''?null:parseFloat(v.replace(/[£,]/g,''));save();render();return}
  if(t.dataset.gbp&&(f=findAcct(t.dataset.gbp))){ensureEdit();const v=t.value.trim();f.a.gbpPaid=v===''?null:parseFloat(v.replace(/[£,]/g,''));save();render();return}
  if(t.dataset.plat&&(f=findAcct(t.dataset.plat))){ensureEdit();f.a.platform=t.value.trim()||f.a.platform;save();render();return}
  if(t.dataset.type&&(f=findAcct(t.dataset.type))){ensureEdit();f.a.type=t.value;save();render();return}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-loadedAt>60e3)loadAll(false).then(render)});
 setInterval(()=>{if(document.hidden)return;const s=TM.session(Date.now()).state;const age=Date.now()-loadedAt;if((s!=='CLOSED'&&age>60e3)||age>600e3)loadAll(false).then(render);else render()},30e3)}
let UNLOCKED=false,CURPASS=null;
async function enter(pass,viaFace){V0=await openVault(pass);PASS=null;await openLocal(pass);forget();
 if(!ST.people||(!ST.edited&&ST.vsig!==vsig())){const imp=!ST.people&&!ST.imp11Done?import11():null;ST.imp11Done=true;
  if(imp){ST.people=imp;ST.edited=true;ST.imported='Brought across the holdings and buys you’d edited in build 11 on this phone.'}else{ST.people=vaultPeople();ST.edited=false}ST.vsig=vsig();save()}
 UNLOCKED=true;CURPASS=pass;if(ST.imp11Done)setTimeout(()=>{if(localStorage.getItem('tsla12'))['tslaTracker.s2','tslaTracker.s2.seed','tslaTracker.v1','tslaTracker.v1.seed'].forEach(k=>localStorage.removeItem(k))},3000);Q$('#gate').hidden=true;Q$('#pw').value='';Q$('#app').hidden=false;if(localStorage.getItem('tsla12.hide'))document.body.classList.add('hide');bind();
 if(!viaFace&&!fidGet()&&!localStorage.getItem('tsla12.fidNo')&&await fidOK())Q$('#fidAsk').hidden=false
 renderToday();await loadAll(true);render()}
Q$('#fidYes').onclick=async()=>{Q$('#fidErr').textContent='';const p=CURPASS;if(!p){Q$('#fidErr').textContent='Lock and open with your code first, then turn Face ID on.';return}
 try{await fidSetup(p);Q$('#fidAsk').hidden=true;const b=Q$('#fidBtn');if(b)b.textContent='Face ID: on';toast('Face ID is on for this device')}catch(e){console.warn(e);Q$('#fidErr').textContent='Face ID wasn’t set up ('+(e.name||'error')+'). You can try again or choose Not now.'}};
Q$('#fidNo').onclick=()=>{localStorage.setItem('tsla12.fidNo','1');Q$('#fidAsk').hidden=true;toast('You can turn on Face ID later from the link at the bottom')};
Q$('#gateForm').addEventListener('submit',async e=>{e.preventDefault();const p=Q$('#pw').value;Q$('#gateErr').textContent='';Q$('#openBtn').textContent='Opening…';
 try{await enter(p,false)}catch(err){console.warn(err);Q$('#gateErr').textContent=V0?'Couldn’t load prices — check your connection and try again.':'That code didn’t work.';Q$('#openBtn').textContent='Open with code'}});
async function tryFace(auto){const b=Q$('#fidUnlock');Q$('#gateErr').textContent='';b.textContent='Checking Face ID…';
 try{const p=await fidUnlock();await enter(p,true)}catch(e){console.warn(e);b.textContent='Unlock with Face ID';
  if(V0){Q$('#gateErr').textContent='Couldn’t load prices — check your connection and try again.';return}
  if(auto&&e&&e.name==='NotAllowedError'){Q$('#gateErr').textContent='';Q$('#gateMsg').textContent='Tap Unlock with Face ID, or enter your code';return}
  Q$('#gateErr').textContent=e&&e.name==='OperationError'?'Face ID needs setting up again — enter your code.':'Face ID didn’t work — enter your code.';
  if(e&&e.name==='OperationError')fidOff();Q$('#pw').focus()}}
Q$('#fidUnlock').onclick=()=>tryFace(false);
/* re-lock: every fresh open starts locked; also lock after 5 minutes in the background or when restored from the back/forward cache */
let hidAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)hidAt=Date.now();else if(UNLOCKED&&hidAt&&Date.now()-hidAt>300e3)location.reload()});
window.addEventListener('pageshow',e=>{if(e.persisted&&UNLOCKED)location.reload()});
(async()=>{forget();if(fidGet()&&await fidOK()){Q$('#fidUnlock').hidden=false;Q$('#gateMsg').textContent='Private · build 12.2 · Face ID or your code';tryFace(true)}})();
window.__tt12={get R(){return R},get S(){return S},get FX(){return FX},get LQ(){return LQ},TM,val,PEOPLE,get ses(){return ses}};
