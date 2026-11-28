/* Pension Tracker build 11 — UI. Private data lives only in the encrypted vault and in an encrypted local store. */
'use strict';
const Q=s=>document.querySelector(s), QA=s=>[...document.querySelectorAll(s)];
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)), tob64=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
const gbp=(n,d=0)=>(n<0?'−':'')+'£'+Math.abs(Number(n)).toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d});
const k$=n=>n>=1e6?'£'+(n/1e6).toFixed(n>=1e7?0:2).replace(/\.?0+$/,'')+'m':n>=1e4?'£'+Math.round(n/1000)+'k':gbp(n);
const pct=(n,d=1)=>Number(n).toFixed(d).replace(/\.0+$/,'')+'%';
const fmtD=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let V0=null, KEY=null, ST={A:{},stmts:[],checks:{},quote:null}, A={}, M={price:400,fx:0.75,ok:false,at:''}, R=null, SEC='home', SELAGE=null;
const SRC={
 ofgem:{t:'Ofgem: EDF Energy Pension Scheme (EEPS) benefits questionnaire (2008/09)',u:'https://www.ofgem.gov.uk/sites/default/files/docs/2009/07/ofgem_db_pension_questionnaire---eeps.pdf'},
 ukpnAR:{t:'UK Power Networks Holdings Annual Report 2026, note 26 (pension increases & actuarial assumptions)',u:'https://media.umbraco.io/ukpn-cms/40op2vch/uk-power-networks-holdings-limited-2026.pdf'},
 ukpnPage:{t:'UK Power Networks: pension arrangements (UKPNPS created 2011 from EEPS; ESPS closed mid-1990s)',u:'https://www.ukpowernetworks.co.uk/our-company/uk-power-networks-pension-arrangements'},
 ukpnSIP:{t:'UKPN Pension Scheme Statement of Investment Principles 2026 (sections incl. EDF from 1 March 2004)',u:'https://media.umbraco.io/ukpn-cms/btve2p30/ukpn-pension-scheme-2026-statement-of-investment-principles-final.pdf'},
 sp:{t:'GOV.UK: new State Pension, £241.30 a week (2026/27) and the triple lock',u:'https://www.gov.uk/new-state-pension/what-youll-get'},
 spa:{t:'GOV.UK: State Pension age timetable (born 6 Mar 1961 – 5 Apr 1977 → 67)',u:'https://assets.publishing.service.gov.uk/media/5a7f02e640f0b62305b84929/spa-timetable.pdf'},
 spaChk:{t:'GOV.UK: check your State Pension age',u:'https://www.gov.uk/state-pension-age'},
 fc:{t:'GOV.UK: check your State Pension forecast and NI record',u:'https://www.gov.uk/check-state-pension'},
 tax:{t:'GOV.UK: Income Tax rates and allowances 2026/27',u:'https://www.gov.uk/income-tax-rates'},
 freeze:{t:'GOV.UK: Personal Allowance and basic rate limit frozen until 5 April 2031 (Budget 2025)',u:'https://www.gov.uk/government/publications/maintaining-income-tax-and-equivalent-national-insurance-contributions-thresholds-until-5-april-2031/income-tax-maintaining-the-personal-allowance-and-the-basic-rate-limit-for-income-tax-and-equivalent-national-insurance-contributions-thresholds-unt'},
 nmpa:{t:'GOV.UK: normal minimum pension age rises to 57 on 6 April 2028',u:'https://www.gov.uk/government/publications/increasing-normal-minimum-pension-age/increasing-normal-minimum-pension-age'},
 ppa:{t:'HMRC PTM062215: protected pension age (right to take benefits before 57)',u:'https://www.gov.uk/hmrc-internal-manuals/pensions-tax-manual/ptm062215'},
 lsa:{t:'GOV.UK: Lump Sum Allowance £268,275',u:'https://www.gov.uk/tax-on-your-private-pension/lump-sum-allowance'},
 isa:{t:'GOV.UK: ISAs (no tax on income or gains)',u:'https://www.gov.uk/individual-savings-accounts'},
 aps:{t:'GOV.UK: inheriting an ISA from a spouse or civil partner',u:'https://www.gov.uk/individual-savings-accounts/inheriting-an-isa-from-your-spouse-or-civil-partner'},
 vol:{t:'GOV.UK: voluntary National Insurance contributions',u:'https://www.gov.uk/voluntary-national-insurance-contributions'},
 gad:{t:'Ofgem/GAD: review of network operators’ pension costs (2012)',u:'https://www.ofgem.gov.uk/sites/default/files/docs/2012/05/gad-peniosn-report-16052012.pdf'},
 ark:{t:'ARK Invest: expected Tesla share price in 2031 (~$4,400 base, ~$3,300 bear), Oct 2026',u:'https://www.ark-invest.com/articles/valuation-models/arks-expected-share-price-for-tesla-2031'}
};
const L$=k=>`<a href="${SRC[k].u}" target="_blank" rel="noopener">${esc(SRC[k].t)}</a>`;
const sup=k=>`<a href="${SRC[k].u}" target="_blank" rel="noopener" class="tiny">[source]</a>`;
const B10={db:26053,net57:9987,net67:14087,pot:1929745,cf:12,sp:19570};

/* ---------- crypto ---------- */
async function pbk(pass,salt,iter){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function openVault(pass){const V=window.PEN_VAULT;const k=await pbk(pass,b64(V.salt),V.iter);
 const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(V.iv)},k,b64(V.ct));return JSON.parse(new TextDecoder().decode(pt))}
async function openLocal(pass){let raw=localStorage.getItem('pen11');let o=raw?JSON.parse(raw):null;
 const salt=o?b64(o.salt):crypto.getRandomValues(new Uint8Array(16));KEY=await pbk(pass,salt,200000);KEY.salt=tob64(salt);
 if(o){try{ST=Object.assign(ST,JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(o.iv)},KEY,b64(o.ct)))))}catch(e){console.warn('local store reset')}}}
let saveT=0;function save(){clearTimeout(saveT);saveT=setTimeout(async()=>{if(!KEY)return;ST.A=A;const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},KEY,new TextEncoder().encode(JSON.stringify(ST)));
 localStorage.setItem('pen11',JSON.stringify({v:1,salt:KEY.salt,iv:tob64(iv),ct:tob64(ct)}))},250)}

/* ---------- data ---------- */
function data(){const rows=V0.rows.map(r=>({date:r.year+'-03-31',year:r.year,salary:r.salary,earned:r.earned,proj65:r.proj65,death:r.death,src:'statement'}));
 const loc=(ST.stmts||[]).map(s=>Object.assign({src:'added'},s,{year:new Date(s.date).getFullYear()}));
 const all=rows.concat(loc).sort((a,b)=>new Date(a.date)-new Date(b.date));
 return {dob:V0.dob,stmts:all,tesla:V0.tesla}}
const run=o=>PM.project(data(),Object.assign({},A,o||{}),M);
async function market(){try{const j=await (await fetch('../tesla-tracker/data/tsla.json?'+Date.now())).json();
 const xk=j.marketState==='PRE'?'preMarket':j.marketState==='POST'?'postMarket':null;
 M.price=+(xk&&j[xk+'Price']?j[xk+'Price']:j.price);M.fx=+(j.usdgbp||0.75);M.ok=true;
 M.at=new Date(j.updated*1000).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/London'})+' UK time'}catch(e){M.ok=false}}

/* ---------- helpers ---------- */
const rv=(row,x)=>A.real?x*row.defl:x;                // row value in chosen money
const dv=(d,x)=>A.real?x*R.defl(d):x;                  // value at a date
const moneyLbl=()=>A.real?'today’s money':'future £ (the year it’s paid)';
const FMT={};
function slider(k,label,min,max,step,fmt,hint){FMT[k]=fmt;return `<div class="sl"><div class="top"><span>${label}</span><b id="v-${k}">${fmt(A[k])}</b></div><input type="range" min="${min}" max="${max}" step="${step}" value="${A[k]}" data-k="${k}" aria-label="${esc(label)}">${hint?`<div class="hint">${hint}</div>`:''}</div>`}
const chips=(k,opts)=>`<div class="chips">${opts.map(([v,l])=>`<button class="chip ${String(A[k])===String(v)?'on':''}" data-set="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
const tog=(k,label)=>`<label class="tog"><input type="checkbox" data-tog="${k}" ${A[k]?'checked':''}><span>${label}</span></label>`;
const SCEN={g8:'Steady 8%',g12:'Steady 12%',arkbear:'ARK bear',ark:'ARK base'};
const yrsMonths=ms=>{const d=Math.max(0,ms)/864e5;let y=Math.floor(d/365.2425),m=Math.floor((d-y*365.2425)/30.437);return {y,m,d:Math.ceil(d)}};

/* ---------- HOME ---------- */
function home(){const r=R.r57,s=R.rSP,hh=run({household:A.household?0:1});
 const n57=rv(r,r.net)/12,n67=rv(s,s.net)/12,dbn=rv(r,r.db-r.tax)/12,tes=rv(r,r.w)/12,sec67=rv(s,s.db+s.sp-s.tax)/12;
 const cd=yrsMonths(R.rd-Date.now()), who=A.household?'you and Caroline':'you';
 const hhN=rv(hh.r57,hh.r57.net)/12;
 const tot=r.db-r.tax+r.w||1;
 Q('#s-home').innerHTML=`
 <div class="card hero"><div class="eyebrow">Retiring at ${A.age} · ${R.rd.toLocaleDateString('en-GB',{weekday:'short'})} ${fmtD(R.rd)}</div>
  <div class="cd"><div><b>${cd.d.toLocaleString('en-GB')}</b><span>days</span></div><div class="muted small">${cd.y} years ${cd.m} months to go</div></div>
  <p class="answer">At ${A.age} ${who==='you'?'you’d':'you and Caroline would'} have about <b>${gbp(n57)} a month</b> after tax: ${gbp(dbn)} from your UK Power Networks pension and ${gbp(tes)} from ${A.household?'your Tesla ISAs':'your Tesla ISA'}. From ${A.spAge}, when the State Pension starts, it’s about <b>${gbp(n67)} a month</b>.</p>
  <div class="small muted">In ${moneyLbl()} · Tesla on the ${SCEN[A.scen]} path, drawing ${pct(A.wr)} a year</div>
  <div class="split" aria-hidden="true"><i style="width:${(r.db-r.tax)/tot*100}%;background:var(--acc)"></i><i style="width:${r.w/tot*100}%;background:var(--ok)"></i></div>
  <div class="legend"><span><i style="background:var(--acc)"></i>UKPN pension after tax</span><span><i style="background:var(--ok)"></i>Tesla ISA (tax-free)</span></div>
  <div class="kpis">
   <div class="g"><span>At ${A.age}</span><b>${gbp(n57)}</b><i>a month after tax</i></div>
   <div class="g"><span>From ${A.spAge}</span><b>${gbp(n67)}</b><i>with State Pension</i></div>
   <div><span>Secure income at ${A.age}</span><b>${gbp(dbn)}</b><i>UKPN only, a month. ${gbp(sec67)} from ${A.spAge}</i></div>
   <div><span>Tesla ISA at ${A.age}</span><b>${k$(dv(R.rd,R.pot0))}</b><i>${A.household?'both ISAs':'your ISA'} · ${R.shares.toFixed(1)} shares</i></div>
  </div>
  <p class="small muted" style="margin:10px 0 0">${A.household?`Your ISA only: ${gbp(hhN)} a month at ${A.age}.`:`Adding Caroline’s Tesla ISA (household view): ${gbp(hhN)} a month at ${A.age}.`} <a href="#" data-flip="household">${A.household?'Show just mine':'Include Caroline'}</a></p>
 </div>
 <div class="card"><h2>Your UK Power Networks pension</h2>
  <div class="rowx"><span>Scheme</span><b class="small" style="white-space:normal;text-align:right">UKPN Pension Scheme<br><span class="muted">ex-EDF Energy Pension Scheme, final salary</span></b></div>
  <div class="rowx"><span>Service at retirement</span><b>${R.svc.toFixed(1)} years</b></div>
  <div class="rowx"><span>Pensionable salary then <span class="tag">est.</span></span><b>${gbp(dv(R.rd,R.sal))}</b></div>
  <div class="rowx"><span>Full pension (1/60 × service × salary)</span><b>${gbp(dv(R.rd,R.full))}</b></div>
  <div class="rowx"><span>Early retirement reduction ${R.early?`(${R.early} yrs before 65)`:''} <span class="tag ${A.quoteRed!=null&&A.age===+A.quoteAge?'ok':''}">${A.quoteRed!=null&&A.age===+A.quoteAge?'from quote':'estimate'}</span></span><b class="bad">−${pct(R.redPct)}</b></div>
  ${R.lump?`<div class="rowx"><span>Tax-free lump sum</span><b class="ok">${gbp(dv(R.rd,R.lump))}</b></div>`:''}
  <div class="rowx"><span>Pension at ${A.age}, before tax</span><b>${gbp(rv(r,r.db))} a year</b></div>
  <div class="rowx"><span>Rises each April by</span><b>RPI, capped at 2.5% ${sup('ukpnAR')}</b></div>
  <div class="rowx"><span>Caroline’s pension if you die first</span><b>${gbp(rv(r,r.spouse))} a year</b></div>
  <p class="small muted">Built from your ${R.L.year} statement: ${R.svc0.toFixed(2)} years’ service and ${gbp(R.L.salary)} pensionable salary at ${fmtD(R.asAt)}. Partner’s pension is 50% of your pension, not cut by any lump sum ${sup('ofgem')}; Caroline must be your spouse or nominated partner.</p></div>
 <div class="card"><h2>How sure are these numbers?</h2><div class="conf">
  <span class="tag ok">solid</span><span>1/60ths accrual — your 2024→2025 statements add exactly 1.00 year. Normal pension age 65. Pension increases RPI capped at 2.5%.</span>
  <span class="tag ok">solid</span><span>2026/27 tax bands, frozen to April 2031. State Pension £241.30 a week, from 67 on ${fmtD(R.spDate)}.</span>
  <span class="tag">estimate</span><span>Early retirement reduction (${pct(A.redPY)} a year) and lump sum terms (£${A.cf} per £1). Only a quote from Pension Services can confirm these.</span>
  <span class="tag">estimate</span><span>Salary growth ${pct(A.g)} a year; State Pension rising ${pct(A.spg)} a year.</span>
  <span class="tag bad">volatile</span><span>Tesla: the price can halve or double. Tap Decide to compare paths.</span></div></div>
 ${nextSteps()}`;
}
const CHECK=[
 ['fc','Now','Get your State Pension forecast','At gov.uk/check-state-pension. You were contracted out (EEPS) before 2016, so check you’ll reach the full £241.30 a week by 2034, when you stop paying NI.','fc'],
 ['svc','Now','Ask Pension Services to confirm your service','Your 2016–2023 statements imply more service than 2024–25 (see Records). Ask for your exact pensionable service start date and pensionable pay.'],
 ['quote','Now','Ask for an early-retirement illustration at 57 (and 60, 65)','Ask for the reduction factor, the commutation factor (cash per £1 of pension) and the maximum tax-free lump sum. Type them into Records → Retirement quote.'],
 ['ppa','Now','Ask if you have a protected pension age','Only matters if you might go before 57. The minimum pension age rises to 57 on 6 April 2028.','ppa'],
 ['nom','Now','Nominate Caroline and update your expression of wish','Partner’s pension (50%) needs her to be your spouse, civil partner or nominated partner. Death-in-service lump sum is 4 × pay.'],
 ['sixty','Each year','Keep paying the extra contribution for 1/60ths','Core accrual is 1/80ths for 4% of pay; your statements show the additional contribution that buys 1/60ths.','ofgem'],
 ['stmt','Each year','Add each new annual statement','Records → Add a statement. The projections recalibrate straight away.'],
 ['tsla','Before 2034','Decide how much to keep in one share','Your bridge to 67 depends on Tesla. Consider whether to move some into a spread of investments before 57. Regulated advice is worth paying for here.'],
 ['wills','Before 2034','Make or update wills','If you and Caroline aren’t married, ISAs can’t pass with the spouse ISA allowance (APS).','aps'],
 ['pack','6 months before','Request your retirement pack','Pick the lump-sum option, give bank details, and ask for your tax code to be set up so you aren’t emergency-taxed.'],
 ['sp4','4 months before 67','Claim your State Pension','It isn’t paid automatically: claim up to 4 months before 12 February 2044.']
];
function nextSteps(){const todo=CHECK.filter(c=>!ST.checks[c[0]]).slice(0,3);if(!todo.length)return '';
 return `<div class="card"><h2>Next steps</h2>${todo.map(c=>`<div class="rowx"><span><b>${c[2]}</b><br><span class="small muted">${c[3]}</span></span></div>`).join('')}<button class="btn2" data-go="notes" style="margin-top:8px">See the full checklist</button></div>`}

/* ---------- DECIDE ---------- */
function decide(){const ages=[55,57,58,60,62,65],rows=ages.map(a=>({a,r:run({age:a})}));
 const zero=run({lumpPct:0}),maxl=run({lumpPct:100}),cur=R;
 // break-even on lump sum: cumulative net pension given up vs cash
 let cumN=0,cumR=0,beN=null,beR=null;const L=maxl.lmax;
 zero.rows.forEach((z,i)=>{const m=maxl.rows[i];const d=(z.db-z.tax)-(m.db-m.tax);cumN+=d;cumR+=d*z.defl;
  if(beN==null&&cumN>=L)beN=z.a;if(beR==null&&cumR>=L*zero.defl(zero.rd))beR=z.a});
 const dP=zero.r57.db-maxl.r57.db,dNet=(zero.r57.db-zero.r57.tax)-(maxl.r57.db-maxl.r57.tax);
 const scen=['g8','g12','arkbear','ark'].map(s=>({s,r:run({scen:s})}));
 const crash=run({crash:50});
 Q('#s-decide').innerHTML=`
 <div class="card"><h2>When to retire</h2><p class="small muted">Same assumptions, different ages. Tap a row to switch the whole tracker. Monthly figures are after tax, in ${moneyLbl()}.</p>
  <div class="tw"><table><tr><th>Age</th><th>UKPN a year</th><th>Net / month</th><th>From ${A.spAge}</th><th>UKPN to 88</th></tr>
  ${rows.map(({a,r})=>{const s=r.rSP,to88=r.rows.filter(x=>x.a<88).reduce((t,x)=>t+rv(x,x.db),0);
   return `<tr data-age="${a}" class="${a===A.age?'sel':''}"><td><b>${a}</b>${a===55?'*':''}<br><span class="muted tiny">${r.rd.getFullYear()}</span></td><td>${gbp(rv(r.r57,r.r57.db))}<br><span class="muted tiny">${r.redPct?'−'+pct(r.redPct):'no cut'}</span></td><td><b>${gbp(rv(r.r57,r.r57.net)/12)}</b></td><td>${gbp(rv(s,s.net)/12)}</td><td>${k$(to88)}</td></tr>`}).join('')}</table></div>
  <p class="small muted">*55 only if you have a protected pension age; otherwise the earliest is 57 (from 6 April 2028) ${sup('nmpa')}. “UKPN to 88” adds up your scheme pension before tax to age 88, the life expectancy UKPN’s actuaries use for men your age ${sup('ukpnAR')}. Reductions before 65 are estimates.</p></div>
 <div class="card"><h2>Lump sum or full pension?</h2>
  <p class="small">At ${A.age} you could swap some pension for tax-free cash: the most is about <b>${gbp(dv(R.rd,maxl.lmax))}</b>, which would cut your pension by <b>${gbp(rv(zero.r57,dP))} a year</b> (${gbp(rv(zero.r57,dNet))} after tax).</p>
  ${slider('lumpPct','Lump sum taken',0,100,5,v=>v+'% of max · '+gbp(dv(R.rd,R.lmax*v/100)))}
  <div class="rowx"><span>Pension at ${A.age}</span><b>${gbp(rv(cur.r57,cur.r57.db))} a year</b></div>
  <div class="rowx"><span>Full pension pays back the max lump sum by</span><b>age ${beN??'never'} <span class="muted small">(${beR?`age ${beR} after inflation`:'not by '+A.endAge+' after inflation'})</span></b></div>
  <div class="rowx"><span>Caroline’s 50% pension</span><b class="ok">not reduced by the lump sum</b></div>
  <div class="rowx"><span>Lump Sum Allowance used</span><b>${pct(R.lump/PM.K.lsa*100,0)} of £268,275</b></div>
  <p class="small muted">Rule of thumb: if you expect to live beyond about ${beN??'—'}, keeping the full pension pays more overall (it rises with RPI up to 2.5% a year and is taxed). Cash now could fund the years to 67 so Tesla isn’t sold in a dip. Terms of £${A.cf} per £1 of pension are an <b>estimate</b> (EEPS published 16.38 at 65 ${sup('ofgem')}); the cash is capped at 25% of the value ${sup('lsa')}.</p></div>
 <div class="card"><h2>Tesla ISA drawdown</h2><p class="small muted">ISA withdrawals are tax-free ${sup('isa')}. Price now $${M.price.toFixed(2)}${M.ok?' ('+M.at+')':' (offline estimate)'}; £1 = $${(1/M.fx).toFixed(3)}.</p>
  ${chips('scen',Object.entries(SCEN))}
  ${slider('wr','Take out each year',2,8,0.5,v=>pct(v)+' of the pot','Taken from what’s left each year, so the pot never runs out but income moves with the price.')}
  ${slider('postG','Growth after you retire',4,15,0.5,v=>pct(v)+' a year','You asked to assume at least 8%.')}
  ${tog('household','Include Caroline’s Tesla ISA (household view)')}
  ${tog('bridge','Bridge to 67: take extra each year until the State Pension starts, equal to it')}
  <div class="tw"><table><tr><th>Path</th><th>$ at ${A.age}</th><th>Pot at ${A.age}</th><th>Year 1 / mo</th><th>Pot at ${A.spAge}</th><th>Pot at ${A.endAge}</th></tr>
  ${scen.map(({s,r})=>`<tr class="${s===A.scen?'sel':''}"><td>${SCEN[s]}</td><td>$${Math.round(r.pxR).toLocaleString('en-GB')}</td><td>${k$(dv(r.rd,r.pot0))}</td><td>${gbp(rv(r.r57,r.r57.w)/12)}</td><td>${k$(rv(r.rSP,r.rSP.potStart))}</td><td>${k$(rv(r.rows.at(-1),r.rows.at(-1).potEnd))}</td></tr>`).join('')}
  <tr><td class="bad">Crash: −50% at ${A.age}</td><td>$${Math.round(crash.pxR/2).toLocaleString('en-GB')}</td><td>${k$(dv(crash.rd,crash.pot0))}</td><td>${gbp(rv(crash.r57,crash.r57.w)/12)}</td><td>${k$(rv(crash.rSP,crash.rSP.potStart))}</td><td>${k$(rv(crash.rows.at(-1),crash.rows.at(-1).potEnd))}</td></tr></table></div>
  <p class="small muted">Steady paths grow from today’s price. ARK paths reach ARK’s 2031 figure (base ~$4,400, bear ~$3,300) ${sup('ark')}, then grow at your “after” rate. The crash row uses your chosen path and halves it just before you retire. One share is a big risk for a retirement plan.</p></div>
 <div class="card"><h2>Assumptions</h2><p class="small muted">Change any of these and every page updates.</p>
  ${slider('g','Salary growth until you retire',0,6,0.25,v=>pct(v,2)+' a year','UKPN’s own actuaries assume 3.5%.')}
  ${slider('redPY','Early retirement reduction (estimate)',0,6,0.25,v=>pct(v,2)+' per year before 65','Not published. Typical schemes cut 3–5% a year. A quote replaces this.')}
  <label class="f"><span>Commutation: cash for each £1 of pension given up (estimate)</span><input type="number" inputmode="decimal" step="0.01" min="8" max="30" data-n="cf" value="${A.cf}"></label>
  ${slider('rpi','RPI inflation',0,6,0.1,v=>pct(v)+' a year','Your pension rises by RPI up to 2.5%. UKPN assumes 2.9%.')}
  ${slider('cpi','CPI inflation (for today’s money)',0,6,0.1,v=>pct(v)+' a year','UKPN assumes 2.5%. Also indexes tax bands after 2031.')}
  ${slider('spg','State Pension growth (triple lock)',2.5,5,0.1,v=>pct(v)+' a year','Highest of earnings, CPI or 2.5%. Earnings ≈ 3.5%.')}
  <div class="small" style="margin-top:8px">Tax bands after April 2031</div>${chips('thr',[['cpi','Rise with CPI (current law)'],['frozen','Stay frozen']])}
  <label class="f"><span>State Pension, £ a week in today’s money (full rate £241.30, or your forecast)</span><input type="number" inputmode="decimal" step="0.01" data-n="spWeekly" value="${A.spWeekly}"></label>
  ${slider('endAge','Plan to age',85,100,1,v=>v)}
  <button class="btn2" id="resetA">Reset to defaults</button></div>`;
}

/* ---------- TIMELINE ---------- */
function timeline(){const rows=R.rows,W=360,H=210,pl=38,pb=22,bw=(W-pl-4)/rows.length;
 const parts=r=>{const g=r.db+r.sp||1,k=1-r.tax/g;return [rv(r,r.db*k),rv(r,r.sp*k),rv(r,r.w)]};
 const mx=Math.max(...rows.map(r=>parts(r).reduce((a,b)=>a+b,0)))*1.08;let g='';
 for(let i=0;i<=4;i++){const v=mx*i/4,y=H-pb-(H-pb-8)*v/mx;g+=`<line x1="${pl}" x2="${W}" y1="${y}" y2="${y}" stroke="#243262"/><text x="${pl-4}" y="${y+4}" text-anchor="end" font-size="10" fill="#9aa6c8">${k$(v/12)}</text>`}
 rows.forEach((r,i)=>{let y=H-pb;const x=pl+i*bw+.5,sel=r.a===SELAGE;parts(r).forEach((v,j)=>{const h=(H-pb-8)*v/mx;y-=h;g+=`<rect x="${x}" y="${y}" width="${Math.max(1,bw-1.5)}" height="${h}" fill="${['#ffb84d','#6aa8ff','#5be49b'][j]}" opacity="${SELAGE==null||sel?1:.55}"/>`});
  if(r.a%5===0)g+=`<text x="${x+bw/2}" y="${H-7}" text-anchor="middle" font-size="10" fill="#9aa6c8">${r.a}</text>`;
  g+=`<rect x="${x}" y="0" width="${bw}" height="${H-pb}" fill="transparent" data-ta="${r.a}"/>`});
 const sr=rows.find(r=>r.a===SELAGE)||R.r57;
 const pre=rows.filter(r=>r.a<A.spAge),gapT=pre.reduce((t,r)=>t+rv(r,A.spWeekly*365.25/7*Math.pow(1+A.spg/100,r.Y-2026)),0);
 const nb=run({bridge:0}),wb=run({bridge:1});
 Q('#s-time').innerHTML=`
 <div class="card"><h2>Income, age ${A.age} to ${A.endAge}</h2><p class="small muted">A month after tax, in ${moneyLbl()}. Tap a year.</p>
  <svg class="chart" id="tl" viewBox="0 0 ${W} ${H}" role="img" aria-label="Income by age">${g}</svg>
  <div class="legend"><span><i style="background:#ffb84d"></i>UKPN pension</span><span><i style="background:#6aa8ff"></i>State Pension</span><span><i style="background:#5be49b"></i>Tesla ISA</span></div>
  <div class="detail" id="tld"><b>Age ${sr.a}</b> <span class="muted">(${sr.Y}–${String(sr.Y+1).slice(2)})</span> · <b>${gbp(rv(sr,sr.net)/12)}</b> a month<br>
   UKPN ${gbp(rv(sr,sr.db))} + State ${gbp(rv(sr,sr.sp))} − tax ${gbp(rv(sr,sr.tax))} + Tesla ${gbp(rv(sr,sr.w))} = ${gbp(rv(sr,sr.net))} a year.<br>
   <span class="muted">Tax-free allowance that year ${gbp(rv(sr,sr.pa))}; 40% starts at ${gbp(rv(sr,sr.hrt))}. Your top tax rate: ${Math.round(sr.marg*100)}%. Tesla pot ${k$(rv(sr,sr.potStart))}.</span></div></div>
 <div class="card"><h2>Bridging ${A.age} to ${A.spAge}</h2>
  <p class="small">For ${A.spAge-A.age} years there’s no State Pension. It’s worth about <b>${gbp(rv(R.rSP,R.rSP.sp))} a year</b> when it starts, about <b>${k$(gapT)}</b> in total over the gap (${moneyLbl()}).</p>
  <div class="rowx"><span>Secure income (UKPN after tax) at ${A.age}</span><b>${gbp(rv(R.r57,R.r57.db-R.r57.tax)/12)}/mo</b></div>
  <div class="rowx"><span>Secure income from ${A.spAge}</span><b>${gbp(rv(R.rSP,R.rSP.db+R.rSP.sp-R.rSP.tax)/12)}/mo</b></div>
  <div class="rowx"><span>Bridging from Tesla: income at ${A.age}</span><b>${gbp(rv(nb.r57,nb.r57.net)/12)} → ${gbp(rv(wb.r57,wb.r57.net)/12)}/mo</b></div>
  <div class="rowx"><span>Bridging cost: pot at ${A.spAge}</span><b>${k$(rv(nb.rSP,nb.rSP.potStart))} → ${k$(rv(wb.rSP,wb.rSP.potStart))}</b></div>
  ${tog('bridge','Use the bridge in all figures')}
  <p class="small muted">Other ways to bridge: take the tax-free lump sum (Decide), or retire a little later. Ask Pension Services whether the scheme offers a State Pension “bridging” option.</p></div>
 <div class="card"><h2>Key dates</h2>
  ${[['2028-04-06','Minimum pension age rises to 57',sup('nmpa')],['2031-04-06','Tax allowance unfreezes (current law)',sup('freeze')],[R.rd,`You retire at ${A.age}`,''],[PM.addYears(R.dob,65),'Scheme normal pension age 65 (unreduced)',sup('ofgem')],[R.spDate,'State Pension starts at 67',sup('spa')],[PM.addYears(R.dob,75),'Age 75',''] ].sort((a,b)=>new Date(a[0])-new Date(b[0])).map(d=>`<div class="rowx"><span>${d[1]} ${d[2]}</span><b>${fmtD(d[0])}</b></div>`).join('')}</div>
 <div class="card"><h2>Year by year</h2><div class="tw"><table><tr><th>Age</th><th>UKPN</th><th>State</th><th>Tax</th><th>Tesla</th><th>Net/mo</th><th>Pot</th></tr>
  ${rows.map(r=>`<tr><td>${r.a} <span class="muted tiny">${r.Y}</span></td><td>${k$(rv(r,r.db))}</td><td>${r.sp?k$(rv(r,r.sp)):'–'}</td><td>${k$(rv(r,r.tax))}</td><td>${k$(rv(r,r.w))}</td><td><b>${gbp(rv(r,r.net)/12)}</b></td><td>${k$(rv(r,r.potEnd))}</td></tr>`).join('')}</table></div>
  <p class="small muted">Each row runs from your birthday that year. Tax uses the tax year starting that April. Tesla withdrawals are tax-free and not in the tax column.</p></div>`;
}

/* ---------- RECORDS ---------- */
function records(){const S=data().stmts;let prev=null;
 const rows=S.map(s=>{const svc=s.earned*60/s.salary,d=prev?svc-prev:null;prev=svc;return {s,svc,d}});
 const last=rows.at(-1),pr=rows.at(-2);
 Q('#s-rec').innerHTML=`
 <div class="card"><h2>Your statements</h2><p class="small muted">Service = pension earned × 60 ÷ pensionable salary.</p>
  <div class="tw"><table><tr><th>As at</th><th>Salary</th><th>Earned / yr</th><th>Service</th><th>+</th></tr>
  ${rows.map(({s,svc,d})=>`<tr><td>${new Date(s.date).toLocaleDateString('en-GB',{month:'short',year:'numeric'})}${s.src==='added'?' <span class="tag blue">added</span>':''}</td><td>${gbp(s.salary)}</td><td>${gbp(s.earned)}</td><td>${svc.toFixed(2)}</td><td class="${d!=null&&Math.abs(d-1)>0.06&&d<1.5?'bad':''}">${d==null?'':(d>=0?'+':'')+d.toFixed(2)}</td></tr>`).join('')}</table></div>
  ${pr?`<div class="good">Latest check: ${pr.s.year}→${last.s.year} added <b>${last.d.toFixed(2)} years</b> of service for one year’s work${Math.abs(last.d-1)<0.06?', which confirms 1/60ths accrual':''}.</div>`:''}
  <div class="note"><b>Worth asking about:</b> in 2016–2023 your service rises only about 0.92 a year, then jumps by 1.20 in 2024. On those statements your 4% core contribution and death benefit (4 × pay) point to pensionable pay of about 92% of the salary shown. Ask Pension Services which pay figure your pension uses and for your exact service. The projections use your latest statement.</div></div>
 <div class="card"><h2>Add a new statement</h2><p class="small muted">Type the figures from your annual benefit statement. They’re stored encrypted on this phone only (not uploaded) and the projections recalibrate from the newest one.</p>
  <form id="stF"><div class="f2"><label class="f"><span>Statement date (“as at”)</span><input type="date" name="date" required value="2026-03-31"></label>
  <label class="f"><span>Pensionable salary £</span><input name="salary" inputmode="decimal" required placeholder="e.g. 63,500"></label></div>
  <div class="f2"><label class="f"><span>Pension earned to date £/yr</span><input name="earned" inputmode="decimal" required placeholder="e.g. 21,200"></label>
  <label class="f"><span>Projected at 65 £/yr (optional)</span><input name="proj65" inputmode="decimal"></label></div>
  <button class="btn" type="submit">Save statement</button><p class="small" id="stMsg"></p></form>
  ${(ST.stmts||[]).map((s,i)=>`<div class="rowx"><span>${fmtD(s.date)} · ${gbp(s.salary)} · ${gbp(s.earned)}/yr</span><button class="btn2" data-del="${i}">Delete</button></div>`).join('')}</div>
 <div class="card"><h2>Retirement quote</h2><p class="small muted">When Pension Services send an illustration, type in its terms. They replace the estimates for that age.</p>
  <form id="qF"><div class="f2"><label class="f"><span>Quote for age</span><input name="quoteAge" inputmode="numeric" value="${A.quoteAge??57}"></label>
  <label class="f"><span>Early reduction %</span><input name="quoteRed" inputmode="decimal" value="${A.quoteRed??''}" placeholder="e.g. 28.5"></label></div>
  <label class="f"><span>Cash for each £1 of pension (commutation factor)</span><input name="cf" inputmode="decimal" value="${A.quoteRed!=null?A.cf:''}" placeholder="e.g. 18.2"></label>
  <button class="btn" type="submit">Use these terms</button> ${A.quoteRed!=null?'<button class="btn2" type="button" id="qClear" style="margin-top:8px">Clear quote</button>':''}<p class="small" id="qMsg">${A.quoteRed!=null?`Using quote: −${A.quoteRed}% at ${A.quoteAge}, £${A.cf} per £1.`:'No quote yet: using estimates.'}</p></form></div>
 <div class="card"><h2>State Pension forecast</h2><p class="small">Get yours at ${L$('fc')}. If it’s under £241.30 a week, type it into Decide → Assumptions. Gaps can sometimes be filled with ${L$('vol')}.</p></div>
 <div class="card"><h2>Backup</h2><p class="small muted">Your added statements, quote, checklist and settings, encrypted with your code.</p>
  <button class="btn2" id="expB">Download backup</button> <label class="btn2" style="display:inline-block">Restore<input type="file" id="impB" accept=".json,application/json" hidden></label><p class="small" id="bkMsg"></p></div>`;
}

/* ---------- TO-DO / NOTES ---------- */
function notes(){
 Q('#s-notes').innerHTML=`
 <div class="card"><h2>Before you retire</h2>${CHECK.map(c=>`<label class="chk ${ST.checks[c[0]]?'done':''}"><input type="checkbox" data-chk="${c[0]}" ${ST.checks[c[0]]?'checked':''}><div><span class="when">${c[1]}</span><br><b>${c[2]}</b><br><span class="small muted">${c[3]}</span>${c[4]?' '+sup(c[4]):''}</div></label>`).join('')}</div>
 <div class="card"><h2>What to ask Pension Services</h2><p class="small">UK Power Networks Pension Services: <a href="tel:03330090007">03330 090 007</a> · <a href="mailto:PensionServices@ukpowernetworks.co.uk">PensionServices@ukpowernetworks.co.uk</a></p>
  <ol class="small" style="padding-left:18px;margin:6px 0">
  <li>Which section am I in (EDF Energy Pension Scheme final salary, 1/60ths)? Is my normal pension age 65 for all my service?</li>
  <li>My exact pensionable service and its start date (statements imply about March 2006, but I joined in 2005).</li>
  <li>How is final pensionable salary defined (pay on the day, best year, average of the last 3)? Which allowances count?</li>
  <li>The early retirement factor at 57, 60 and 62 (an illustration for 12 February 2034).</li>
  <li>The commutation factor at 57 and the maximum tax-free lump sum.</li>
  <li>Do I have a protected pension age below 57?</li>
  <li>How increases apply to my service before and after 6 April 2006 (RPI capped at 5% and 2.5%).</li>
  <li>Is there a State Pension bridging option?</li>
  <li>Is Caroline recorded as my nominated partner for the dependant’s pension?</li></ol></div>
 <div class="card" id="srcCard"><h2>Assumptions &amp; sources</h2>
  <h3>Your scheme</h3>
  <div class="src">You joined EDF Energy in 2005. The UKPN Group of the ESPS was closed to new members from the mid-1990s, so you’re in the <b>UK Power Networks Pension Scheme</b>, created on 1 January 2011 from the EDF Energy Pension Scheme (EEPS) final salary section. ${sup('ukpnPage')} ${sup('ukpnSIP')} Your statements fit EEPS exactly: 4% core contribution and 4 × pay death-in-service lump sum.</div>
  <div class="src"><b>EEPS rules (Ofgem filing):</b> normal pension age 65. Core 1/80ths for 4% of pay, or 1/70, 1/60 or 1/50 for extra age-related contributions. Pensionable pay is basic pay plus what the employer decides. You can swap up to 25% of value for cash (16.38 per £1 at 65 then). Partner’s pension is 50%, not cut for cash. Increases are RPI up to 5% for service before 6 April 2006 and RPI up to 2.5% after. ${sup('ofgem')}</div>
  <div class="src"><b>UKPN’s 2026 accounts</b> still show UKPNPS pensions rising by “RPI up to 5%” and “RPI up to 2.5%”, and deferred pensions by CPI up to 5% or 2.5%. Their actuaries assume RPI 2.9%, CPI 2.5%, salaries 3.5%, and that a man aged 45 lives to about 88. ${sup('ukpnAR')}</div>
  <div class="src"><b>Not published (kept as estimates):</b> the early retirement factors (${pct(A.redPY)}/yr used) and current commutation factors (£${A.cf} used). The Ofgem GAD review notes UKPN agreed unreduced early pensions for “certain members”, which probably means legacy ESPS. ${sup('gad')}</div>
  <h3>State Pension</h3>
  <div class="src">Full new State Pension £241.30 a week in 2026/27, up 4.8% under the triple lock (highest of earnings, CPI or 2.5%). ${sup('sp')} Your State Pension age is <b>67 (12 February 2044)</b>. You were born just before 6 April 1977, the date from which the legislated rise to 68 starts. A 2026 review is ongoing and could bring 68 forward. ${sup('spa')} ${sup('spaChk')}</div>
  <h3>Tax</h3>
  <div class="src">2026/27 rates: £12,570 allowance (lost £1 per £2 over £100,000), 20% to £50,270, 40% to £125,140, 45% above. ${sup('tax')} The allowance and basic-rate band are frozen to 5 April 2031, then rise with CPI under current law. The £100,000 and £125,140 limits aren’t indexed. ${sup('freeze')} Your UKPN pension and State Pension are taxed. The lump sum is tax-free within the £268,275 Lump Sum Allowance ${sup('lsa')}. ISA withdrawals are tax-free ${sup('isa')}.</div>
  <h3>Pension age</h3>
  <div class="src">The minimum pension age rises from 55 to 57 on 6 April 2028 ${sup('nmpa')}. You turn 57 on 12 February 2034, so retiring at 57 is fine. Going earlier needs a protected pension age ${sup('ppa')}.</div>
  <h3>Other</h3>
  <div class="src">Tesla: ARK’s 2031 expected price (~$4,400 base, ~$3,300 bear) ${sup('ark')}, today’s exchange rate held constant. Pension sharing on divorce would reduce the pension and isn’t modelled. If you’re married, Caroline could inherit your ISA allowance (APS) ${sup('aps')}.</div>
  <h3>How the maths works</h3>
  <div class="src small">Everything is worked out in future pounds, then divided by CPI for today’s money. Your UKPN pension is 1/60 × service × salary, cut by the early factor, minus any lump ÷ commutation factor. It then rises by min(RPI, 2.5%) each year (min(RPI, 5%) on the tiny slice before April 2006). The maximum lump sum is 25% of (lump + 20 × remaining pension). Tax is worked out each year on UKPN plus State Pension. Tesla withdrawals are added after tax.</div>
  <h3>All sources</h3>${Object.keys(SRC).map(k=>`<div class="src small">${L$(k)}</div>`).join('')}</div>
 <div class="card"><h2>What changed from build 10</h2><div class="small">
  <div class="src"><b>Your scheme identified.</b> Build 10 called it “likely UKPNPS or ESPS”. The evidence (2005 join date, 4% core, 4 × pay death benefit, 1/60ths top-up) puts you in the ex-EDF EEPS section of UKPNPS.</div>
  <div class="src"><b>Pension increases.</b> Build 10 used 2.5% a year. Build 11 uses the real rule, RPI capped at 2.5%, so if inflation runs above 2.5% the pension loses buying power. You can see this in today’s money.</div>
  <div class="src"><b>Lump sum terms.</b> Build 10 used £12 per £1 (an old ESPS figure). Build 11 uses EEPS’s published 16.38 as the estimate and the proper 25% formula. The maximum lump is now about ${(R.lmaxHmrc/R.P).toFixed(1)} × your yearly pension (it was about 4.3 × with £12).</div>
  <div class="src"><b>Tax bands.</b> Build 10 kept the £12,570 allowance frozen for life. Current law freezes it to April 2031 and then indexes it with CPI. This lowers tax in later years (switchable).</div>
  <div class="src"><b>State Pension.</b> Build 10 grew it 2.5% a year (£${B10.sp.toLocaleString('en-GB')} at 67). Build 11 follows the triple lock at earnings (3.5% default), about ${gbp(R.rSP.sp)} at 67 in future £. It’s adjustable, and you can type in your forecast.</div>
  <div class="src"><b>Tesla.</b> Build 10 counted Caroline’s shares in your pot (£1.93m at 57). Build 11 shows your ISA by default (${k$(R.A.household?run({household:0}).pot0:R.pot0)}), with a one-tap household view. It also uses ARK’s October 2026 figures and adds steady-growth and crash tests.</div>
  <div class="src"><b>Headline.</b> Build 10: £${B10.net57.toLocaleString('en-GB')} a month at 57 (future £, both ISAs). Build 11 default: ${gbp(run({real:0,household:0}).r57.net/12)} a month (future £, your ISA), or ${gbp(run({household:0}).r57.net*run({household:0}).r57.defl/12)} in today’s money. The UKPN pension itself is unchanged at about ${gbp(R.r57.db)} because the early reduction estimate is still 4% a year.</div>
  <div class="src"><b>Statement check.</b> New: Records spots a service mismatch between your 2023 and 2024 statements worth asking about.</div></div></div>
 <div class="card noprint"><h2>Save or print</h2><p class="small muted">Prints every page as a single report. On iPhone, tap Share → Print → pinch out to save as PDF.</p><button class="btn" id="printB">Print / save as PDF</button>
  <p class="small muted">Older versions: <a href="v10/">build 10</a> · <a href="v9/">build 9</a> · <a href="v8/">build 8</a></p></div>`;
}

/* ---------- render & events ---------- */
function render(){A.age=+A.age;R=run();
 home();decide();timeline();records();notes();
 QA('#segReal button').forEach(b=>b.classList.toggle('on',+b.dataset.real===+A.real));
 Q('#ttl').textContent={home:'Your retirement',decide:'Decide',time:'Timeline',rec:'Records',notes:'To-do & sources'}[SEC];
 bindForms()}
function go(s){SEC=s;QA('main section').forEach(x=>x.hidden=x.id!=='s-'+s);QA('#bn button').forEach(b=>b.classList.toggle('on',b.dataset.s===s));
 Q('#ttl').textContent={home:'Your retirement',decide:'Decide',time:'Timeline',rec:'Records',notes:'To-do & sources'}[s];scrollTo(0,0)}
function set(k,v){A[k]=v;save();const y=scrollY;render();scrollTo(0,y)}
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.k){const v=parseFloat(t.value),lbl=Q('#v-'+t.dataset.k);if(lbl&&FMT[t.dataset.k])lbl.textContent=FMT[t.dataset.k](v)}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.k)return set(t.dataset.k,parseFloat(t.value));
 if(t.dataset.n){const v=parseFloat(t.value);if(v>0)set(t.dataset.n,v)}
 if(t.dataset.tog)set(t.dataset.tog,t.checked?1:0);
 if(t.dataset.chk){ST.checks[t.dataset.chk]=t.checked?Date.now():0;save();const y=scrollY;render();scrollTo(0,y)}
 if(t.id==='impB'&&t.files[0])importB(t.files[0])});
document.addEventListener('click',e=>{const t=e.target.closest('[data-s],[data-set],[data-age],[data-real],[data-go],[data-flip],[data-ta],[data-del],#resetA,#printB,#lockBtn,#expB,#qClear');if(!t)return;
 if(t.dataset.s)return go(t.dataset.s);
 if(t.dataset.go){e.preventDefault();return go(t.dataset.go)}
 if(t.dataset.set){const v=t.dataset.v;return set(t.dataset.set,isNaN(+v)?v:+v)}
 if(t.dataset.age)return set('age',+t.dataset.age);
 if(t.dataset.real!=null)return set('real',+t.dataset.real);
 if(t.dataset.flip){e.preventDefault();return set(t.dataset.flip,A[t.dataset.flip]?0:1)}
 if(t.dataset.ta){SELAGE=+t.dataset.ta;const y=scrollY;timeline();bindForms();scrollTo(0,y);return}
 if(t.dataset.del){ST.stmts.splice(+t.dataset.del,1);save();return render()}
 if(t.id==='resetA'){const keep={real:A.real,household:A.household,quoteAge:A.quoteAge,quoteRed:A.quoteRed};A=Object.assign({},PM.DEF,keep);if(A.quoteRed!=null&&ST.quoteCf)A.cf=ST.quoteCf;save();return render()}
 if(t.id==='qClear'){delete A.quoteRed;delete A.quoteAge;A.cf=PM.DEF.cf;delete ST.quoteCf;save();return render()}
 if(t.id==='printB'){window.print();return}
 if(t.id==='lockBtn'){e.preventDefault();location.reload();return}
 if(t.id==='expB')return exportB()});
const num=s=>parseFloat(String(s).replace(/[£,\s]/g,''));
function bindForms(){const f=Q('#stF');if(f)f.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));
  const s={date:d.date,salary:num(d.salary),earned:num(d.earned)};if(d.proj65)s.proj65=num(d.proj65);
  if(!(s.salary>1000&&s.earned>0&&s.earned<s.salary)){Q('#stMsg').textContent='Please check the salary and pension figures.';return}
  ST.stmts=(ST.stmts||[]).filter(x=>x.date!==s.date).concat(s);save();render();go('rec');Q('#stMsg').textContent='Saved. Projections now use the newest statement.'};
 const q=Q('#qF');if(q)q.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(q));const red=num(d.quoteRed),age=num(d.quoteAge),cf=num(d.cf);
  if(!(red>=0&&red<100&&age>=50&&age<=70)){Q('#qMsg').textContent='Please enter the age and reduction %.';return}
  A.quoteRed=red;A.quoteAge=age;if(cf>5){A.cf=cf;ST.quoteCf=cf}save();render();go('rec')}}
async function exportB(){ST.A=A;const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},KEY,new TextEncoder().encode(JSON.stringify(ST)));
 const blob=new Blob([JSON.stringify({v:1,salt:KEY.salt,iv:tob64(iv),ct:tob64(ct)})],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='pension-backup.json';a.click();Q('#bkMsg').textContent='Backup downloaded (encrypted).'}
async function importB(file){try{const o=JSON.parse(await file.text());if(o.salt!==KEY.salt)throw 0;const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(o.iv)},KEY,b64(o.ct));
 ST=Object.assign({A:{},stmts:[],checks:{}},JSON.parse(new TextDecoder().decode(pt)));A=Object.assign({},PM.DEF,ST.A);save();render();go('rec');Q('#bkMsg').textContent='Backup restored.'}catch(e){Q('#bkMsg').textContent='Couldn’t restore that file on this phone.'}}

Q('#gateForm').addEventListener('submit',async e=>{e.preventDefault();const pass=Q('#pw').value;Q('#gateErr').textContent='';Q('#openBtn').textContent='Opening…';
 try{V0=await openVault(pass)}catch(err){Q('#gateErr').textContent='That code didn’t work.';Q('#openBtn').textContent='Open';return}
 await openLocal(pass);Q('#pw').value='';A=Object.assign({},PM.DEF,ST.A||{});
 await market();Q('#gate').hidden=true;Q('#gate').style.display='none';Q('#app').hidden=false;render();go('home')});
