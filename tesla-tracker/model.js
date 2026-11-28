/* Tesla Tracker build 12 — pure model: US market calendar, sessions, prices, FX, holdings, performance. No DOM. */
'use strict';
const TM=(()=>{
const NYZ='America/New_York',UKZ='Europe/London';
// NYSE holidays & early closes (nyse.com/markets/hours-calendars, checked 28 Nov 2026)
const HOL={'2026-01-01':"New Year's Day",'2026-01-19':'Martin Luther King Jr. Day','2026-02-16':"Washington's Birthday",'2026-04-03':'Good Friday','2026-05-25':'Memorial Day','2026-06-19':'Juneteenth','2026-07-03':'Independence Day (observed)','2026-09-07':'Labor Day','2026-11-26':'Thanksgiving','2026-12-25':'Christmas Day',
'2027-01-01':"New Year's Day",'2027-01-18':'Martin Luther King Jr. Day','2027-02-15':"Washington's Birthday",'2027-03-26':'Good Friday','2027-05-31':'Memorial Day','2027-06-18':'Juneteenth (observed)','2027-07-05':'Independence Day (observed)','2027-09-06':'Labor Day','2027-11-25':'Thanksgiving','2027-12-24':'Christmas Day (observed)',
'2028-01-17':'Martin Luther King Jr. Day','2028-02-21':"Washington's Birthday",'2028-04-14':'Good Friday','2028-05-29':'Memorial Day','2028-06-19':'Juneteenth','2028-07-04':'Independence Day','2028-09-04':'Labor Day','2028-11-23':'Thanksgiving','2028-12-25':'Christmas Day'};
const EARLY={'2026-11-27':'Day after Thanksgiving','2026-12-24':'Christmas Eve','2027-11-26':'Day after Thanksgiving','2028-07-03':'Day before Independence Day','2028-11-24':'Day after Thanksgiving'};
const SPLITS=[['2020-08-31',5],['2022-08-25',3]];
const fmts={};
function parts(t,tz){const f=fmts[tz]||(fmts[tz]=new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
 const o={};f.formatToParts(new Date(t)).forEach(p=>o[p.type]=p.value);return{y:+o.year,m:+o.month,d:+o.day,hh:+o.hour%24,mm:+o.minute,ss:+o.second}}
const pad=n=>String(n).padStart(2,'0');
const isoP=p=>`${p.y}-${pad(p.m)}-${pad(p.d)}`;
const off=(t,tz)=>{const p=parts(t,tz);return Date.UTC(p.y,p.m-1,p.d,p.hh,p.mm,p.ss)-Math.floor(t/1000)*1000};
function zoned(ds,hh,mm,tz){const[y,m,d]=ds.split('-').map(Number);const g=Date.UTC(y,m-1,d,hh,mm);let t=g-off(g,tz);t=g-off(t,tz);return t}
const nyDate=t=>isoP(parts(t,NYZ)),ukDate=t=>isoP(parts(t,UKZ));
const dow=ds=>{const[y,m,d]=ds.split('-').map(Number);return new Date(Date.UTC(y,m-1,d)).getUTCDay()};
const addDays=(ds,n)=>{const[y,m,d]=ds.split('-').map(Number);const x=new Date(Date.UTC(y,m-1,d+n));return x.toISOString().slice(0,10)};
const isTrading=ds=>{const w=dow(ds);return w>0&&w<6&&!HOL[ds]};
function hours(ds){if(!isTrading(ds))return null;const e=!!EARLY[ds];
 return{pre:zoned(ds,4,0,NYZ),open:zoned(ds,9,30,NYZ),close:zoned(ds,e?13:16,0,NYZ),postEnd:zoned(ds,e?17:20,0,NYZ),early:e}}
const prevTrading=ds=>{do ds=addDays(ds,-1);while(!isTrading(ds));return ds};
const nextTrading=ds=>{do ds=addDays(ds,1);while(!isTrading(ds));return ds};
const ukNyGap=t=>(off(t,UKZ)-off(t,NYZ))/3600000; // normally 5
function session(now=Date.now()){const d=nyDate(now),h=hours(d);let st,date,next;
 if(h&&now>=h.pre&&now<h.open){st='PRE';date=d;next={what:'opens',t:h.open}}
 else if(h&&now>=h.open&&now<h.close){st='REGULAR';date=d;next={what:h.early?'closes early':'closes',t:h.close}}
 else if(h&&now>=h.close&&now<h.postEnd){st='POST';date=d;next={what:'after-hours ends',t:h.postEnd}}
 else{st='CLOSED';date=(h&&now>=h.postEnd)?d:prevTrading(d);const nd=(h&&now<h.pre)?d:nextTrading(d);const nh=hours(nd);next={what:'opens',t:nh.open,pre:nh.pre,day:nd}}
 const why=!h?(HOL[d]?HOL[d]:'Weekend'):'';
 return{state:st,date,next,holiday:why,today:d,early:h&&h.early?EARLY[d]:'',gap:ukNyGap(now),hours:hours(date)}}
/* ---------- series ---------- */
function buildSeries(H){const T=(H&&H.TSLA)||[];const rows=[];const seen={};
 for(const r of T){const d=nyDate(r[0]*1000);const row={d,c:r[1],o:r[2]??null,h:r[3]??null,l:r[4]??null,v:r[5]??null};if(seen[d]!=null)rows[seen[d]]=row;else{seen[d]=rows.length;rows.push(row)}}
 if(H&&H.provisional&&rows.length&&rows[rows.length-1].d===H.provisional)rows[rows.length-1].prov=true;
 const fx=((H&&H.USDGBP)||[]).map(r=>[ukDate(r[0]*1000),r[1]]).filter(r=>r[1]>0.4&&r[1]<1.2);
 const spy=((H&&H.SPY)||[]).map(r=>[nyDate(r[0]*1000),r[1]]);
 return{rows,fx,spy,idx:Object.fromEntries(rows.map((r,i)=>[r.d,i]))}}
function lookup(arr,ds){if(!arr.length)return null;let lo=0,hi=arr.length-1;if(ds<arr[0][0])return arr[0][1];while(lo<hi){const m=(lo+hi+1)>>1;if(arr[m][0]<=ds)lo=m;else hi=m-1}return arr[lo][1]}
/* overlay the live quote onto the daily series so today/yesterday exist even if the Actions history lags */
function overlay(S,Q,ses){const rows=S.rows;const last=rows[rows.length-1];
 const setRow=(d,patch)=>{let i=S.idx[d];if(i==null){rows.push(Object.assign({d},patch));rows.sort((a,b)=>a.d<b.d?-1:1);S.idx=Object.fromEntries(rows.map((r,j)=>[r.d,j]))}else Object.assign(rows[i],patch)};
 if(!Q)return;
 // the close before the live/latest session
 const sd=ses.date;const pd=prevTrading(sd);
 if(ses.state==='PRE'){ if(Q.regDate===pd&&Q.regLast) setRow(pd,{c:Q.regLast,prov:false,live:S.idx[pd]==null})}
 else{
  if(Q.regDate===sd&&Q.regLast){const pr=ses.state==='REGULAR';const patch={c:Q.regLast,prov:pr};if(Q.open)Object.assign(patch,{o:Q.open,h:Q.high,l:Q.low,v:Q.volume});if(S.idx[sd]==null||pr||rows[S.idx[sd]].prov)setRow(sd,Object.assign(patch,{live:true}))}
  if(Q.prevClose&&S.idx[pd]==null)setRow(pd,{c:Q.prevClose,live:true});
 }}
/* resolve headline price & the day-change baseline (always the previous REGULAR close) */
function resolve(S,Q,ses){const R={state:ses.state,date:ses.date,ext:null,afterLine:null,src:Q?Q.src:'History'};const rows=S.rows;const i=S.idx[ses.date];
 const rowBefore=d=>{let j=S.idx[d];if(j==null){j=rows.findIndex(r=>r.d>d);j=j<0?rows.length:j}return rows[j-1]};
 if(ses.state==='PRE'){const b=rowBefore(ses.date);R.base=b.c;R.baseDate=b.d;
  if(Q&&Q.ext&&Q.ext.type==='PRE'&&Q.ext.date===ses.date){R.px=Q.ext.price;R.ext='Pre-market';R.pxTime=Q.ext.time||Q.at}else{R.px=b.c;R.ext='Pre-market';R.noTrades=true;R.pxTime=null}}
 else{const row=i!=null?rows[i]:rows[rows.length-1];const b=rowBefore(row.d);R.base=b.c;R.baseDate=b.d;R.regClose=row.c;R.regDate=row.d;R.px=row.c;
  if(ses.state==='REGULAR'){R.pxTime=(Q&&Q.regTime)||(Q&&Q.at);R.live=true}
  else{R.pxTime=ses.hours?ses.hours.close:null;
   const x=Q&&Q.ext&&Q.ext.type==='POST'&&Q.ext.date===row.d?Q.ext:null;
   if(x&&ses.state==='POST'){R.px=x.price;R.ext='After-hours';R.pxTime=x.time||Q.at}
   else if(x){R.afterLine={px:x.price,chg:x.price/row.c-1}}}}
 if(Q&&Q.prevClose&&ses.state!=='PRE'&&Math.abs(Q.prevClose/R.base-1)>0.003)R.warn=`Live feed's previous close $${Q.prevClose} differs from history $${R.base.toFixed(2)}`;
 R.chg=R.px-R.base;R.pct=R.px/R.base-1;return R}
/* ---------- holdings ---------- */
const splitFactor=ds=>SPLITS.reduce((f,[d,x])=>ds&&ds<d?f*x:f,1);
function normLot(l){const f=l.pre&&l.date?splitFactor(l.date):1;return{date:l.date||'',shares:+l.shares*f,usd:+l.usd/f,gbp:l.gbp===''||l.gbp==null?null:+l.gbp}}
function acct(a,fxOn){const lots=(a.lots||[]).map(normLot).sort((x,y)=>(x.date||'')<(y.date||'')?-1:1);let sh=0,cu=0,cg=0,gk='entered',undated=false;
 for(const l of lots){if(!l.date)undated=true;
  if(l.shares>=0){sh+=l.shares;cu+=l.shares*l.usd;let g=l.gbp;if(g==null){if(l.date&&fxOn){g=l.shares*l.usd*fxOn(l.date);if(gk==='entered')gk='estimated'}else gk=null}if(gk!=null)cg+=g}
  else{const f=sh>0?Math.min(1,-l.shares/sh):0;cu*=1-f;cg*=1-f;sh+=l.shares}}
 let costGbp=gk?cg:null,kind=gk;if(a.gbpPaid!=null&&a.gbpPaid!==''&&+a.gbpPaid>0){costGbp=+a.gbpPaid;kind='entered'}
 return{shares:sh,costUsd:cu,avgUsd:sh>0?cu/sh:0,costGbp,kind,undated,lots}}
function sharesOn(a,ds){return (a.lots||[]).map(normLot).reduce((s,l)=>(!l.date||l.date<=ds)?s+l.shares:s,0)}
function scopes(people,sel){return sel==='all'?people:people.filter(p=>p.name===sel)}
function value(people,px,fx,fxOn){const out={people:[],tot:{shares:0,value:0,costUsd:0,costGbp:0,known:true,est:false,valueUsd:0}};
 for(const p of people){const P={name:p.name,accts:[],shares:0,value:0,valueUsd:0,costUsd:0,costGbp:0,known:true,est:false};
  for(const a of p.accounts){const s=acct(a,fxOn);const v={a,...s,valueUsd:s.shares*px,value:s.shares*px*fx};P.accts.push(v);P.shares+=s.shares;P.value+=v.value;P.valueUsd+=v.valueUsd;P.costUsd+=s.costUsd;if(s.costGbp==null)P.known=false;else{P.costGbp+=s.costGbp;if(s.kind==='estimated')P.est=true}}
  P.avgUsd=P.shares?P.costUsd/P.shares:0;P.gainUsd=P.valueUsd-P.costUsd;P.gainAtToday=(P.valueUsd-P.costUsd)*fx;
  if(P.known){P.gainGbp=P.value-P.costGbp;P.fxEffect=P.costUsd*fx-P.costGbp;P.priceEffect=P.gainAtToday}
  out.people.push(P);const T=out.tot;T.shares+=P.shares;T.value+=P.value;T.valueUsd+=P.valueUsd;T.costUsd+=P.costUsd;if(!P.known)T.known=false;else T.costGbp+=P.costGbp;if(P.est)T.est=true}
 const T=out.tot;T.avgUsd=T.shares?T.costUsd/T.shares:0;T.gainUsd=T.valueUsd-T.costUsd;T.gainAtToday=T.gainUsd*fx;if(T.known){T.gainGbp=T.value-T.costGbp;T.fxEffect=T.costUsd*fx-T.costGbp;T.priceEffect=T.gainAtToday}
 return out}
function sharesOnPeople(people,ds){return people.reduce((s,p)=>s+p.accounts.reduce((t,a)=>t+sharesOn(a,ds),0),0)}
function buysBetween(people,d0,d1,fxOn){let g=0;for(const p of people)for(const a of p.accounts)for(const l of (a.lots||[]).map(normLot))if(l.date&&l.date>d0&&l.date<=d1)g+=l.gbp!=null?(l.shares>=0?l.gbp:-Math.abs(l.gbp)):l.shares*l.usd*fxOn(l.date);return g}
/* period performance: P&L = V(end) − V(start) − net buys in between (so new money isn't counted as gain) */
function perf(S,people,R,fxNow,d0){const fxOn=ds=>lookup(S.fx,ds)||fxNow;const i0=S.idx[d0];if(i0==null)return null;const r0=S.rows[i0];
 const sh0=sharesOnPeople(people,d0),sh1=sharesOnPeople(people,'9999');const f0=fxOn(d0);
 const V0=sh0*r0.c*f0,V1=sh1*R.px*fxNow,buys=buysBetween(people,d0,'9999',fxOn);const pnl=V1-V0-buys;
 return{d0,px0:r0.c,fx0:f0,usdPct:R.px/r0.c-1,gbpPct:(R.px*fxNow)/(r0.c*f0)-1,pnl,V0,V1,buys,pct:pnl/((V0+Math.max(buys,0))||1)}}
function startDate(S,R,key,today){const rows=S.rows;const lastBefore=ds=>{let j=rows.length-1;while(j>0&&rows[j].d>ds)j--;return rows[j].d};
 const ref=R.state==='PRE'?R.date:(R.regDate||R.date);
 switch(key){case '1D':return R.baseDate;case '1W':return lastBefore(addDays(ref,-7));case '1M':return lastBefore(addDays(ref,-30));case '3M':return lastBefore(addDays(ref,-91));
  case 'YTD':return lastBefore((+ref.slice(0,4)-1)+'-12-31');case '1Y':return lastBefore(addDays(ref,-365));case '5Y':return lastBefore(addDays(ref,-1826));}}
/* daily £ move per scope, using shares held that day and that day's FX */
function dayInfo(S,people,ds,fxNow){const i=S.idx[ds];if(i==null||i===0)return null;const r=S.rows[i],p=S.rows[i-1];if(ds>='2026-01-02'&&p.d!==prevTrading(ds))return null; /* missing day in the feed: don't show a 2-day move as one day */const fx=lookup(S.fx,ds)||fxNow;const chg=r.c-p.c;
 const per=people.map(P=>{const sh=P.accounts.reduce((t,a)=>t+sharesOn(a,ds),0);return{name:P.name,sh,gbp:sh*chg*fx,val:sh*r.c*fx}});
 return{d:ds,r,prev:p,chg,pct:chg/p.c,fx,per,gbp:per.reduce((s,x)=>s+x.gbp,0),val:per.reduce((s,x)=>s+x.val,0)}}
function monthStats(S,people,ym,fxNow){const days=S.rows.filter(r=>r.d.startsWith(ym));if(!days.length)return null;const i0=S.idx[days[0].d];const prev=i0>0?S.rows[i0-1]:null;const last=days[days.length-1];
 let gbp=0,up=0,dn=0,best=null,worst=null;for(const r of days){const di=dayInfo(S,people,r.d,fxNow);if(!di)continue;gbp+=di.gbp;di.chg>=0?up++:dn++;if(!best||di.pct>best.pct)best=di;if(!worst||di.pct<worst.pct)worst=di}
 return{ym,pct:prev?last.c/prev.c-1:null,gbp,up,dn,best,worst,first:days[0],last,prov:!!last.prov}}
return{HOL,EARLY,SPLITS,parts,zoned,nyDate,ukDate,dow,addDays,isTrading,hours,prevTrading,nextTrading,session,buildSeries,lookup,overlay,resolve,splitFactor,normLot,acct,sharesOn,value,perf,startDate,dayInfo,monthStats,ukNyGap,scopes,sharesOnPeople}})();
if(typeof module!=='undefined')module.exports=TM;
