/* Pension Tracker build 11 — projection model (shared by the app and morning.py via node). */
(function(root){
const K={
  // Tax 2026/27, England (GOV.UK). PA and basic-rate limit frozen to 5 April 2031, CPI-indexed after by default law.
  pa:12570, brl:37700, taper:100000, addl:125140, frozenTo:2030, // last frozen tax year starts April 2030
  spWeekly:241.30, spYear:2026,           // full new State Pension 2026/27
  lsa:268275,                             // Lump Sum Allowance
  npa:65, nmpa:57, accrual:60,
  postAprilOf2006:new Date('2006-04-06'),
  ark:{year:2031,bear:3300,base:4400,bull:5000}
};
const DEF={age:57,g:3.5,redPY:4,cf:16.38,lumpPct:0,rpi:2.9,cpi:2.5,spg:3.5,spWeekly:241.30,spAge:67,
  thr:'cpi',scen:'ark',postG:8,wr:5,bridge:0,household:0,endAge:95,real:1,crash:0};
const YMS=365.2425*864e5;
const yrs=(a,b)=>(b-a)/YMS;
const addYears=(d,n)=>{const x=new Date(d);x.setFullYear(x.getFullYear()+n);return x};
function latest(stmts){return stmts.slice().sort((a,b)=>new Date(a.date)-new Date(b.date)).pop()}
function thresholds(ty,A){ // ty = calendar year the tax year starts in April
  const n=A.thr==='cpi'?Math.max(0,ty-K.frozenTo):0, f=Math.pow(1+A.cpi/100,n);
  return {pa:K.pa*f, brl:K.brl*f, taper:K.taper, addl:K.addl};
}
function incomeTax(inc,ty,A){const T=thresholds(ty,A);
  const pa=Math.max(0,T.pa-Math.max(0,(inc-T.taper)/2)), t=Math.max(0,inc-pa);
  const b=Math.min(t,T.brl), h=Math.max(0,Math.min(t,T.addl)-T.brl), a=Math.max(0,t-T.addl);
  return {tax:b*.2+h*.4+a*.45, pa, basic:b, higher:h, additional:a, T};
}
function marginal(inc,ty,A){return (incomeTax(inc+100,ty,A).tax-incomeTax(inc,ty,A).tax)/100}
function teslaPrice(scen,px,now,when,postG){
  const t=yrs(now,when); if(t<=0)return px;
  if(scen==='g8')return px*Math.pow(1.08,t);
  if(scen==='g12')return px*Math.pow(1.12,t);
  const tgt=scen==='arkbear'?K.ark.bear:K.ark.base, tA=new Date(K.ark.year+1,0,1), tt=yrs(now,tA);
  if(when<=tA)return px*Math.pow(tgt/px,t/tt);
  return tgt*Math.pow(1+postG/100,yrs(tA,when));
}
function project(D,A0,M){
  const A=Object.assign({},DEF,A0||{}), now=M.now?new Date(M.now):new Date();
  const dob=new Date(D.dob), L=latest(D.stmts), asAt=new Date(L.date);
  const svc0=L.earned*K.accrual/L.salary;               // years at 1/60ths implied by statement
  const svcStart=new Date(asAt.getTime()-svc0*YMS);
  const rd=addYears(dob,A.age), t=Math.max(0,yrs(asAt,rd));
  const sal=L.salary*Math.pow(1+A.g/100,t), svc=svc0+t;
  const full=svc*sal/K.accrual;                          // unreduced at retirement date
  const early=Math.max(0,K.npa-A.age);
  const redPct=A.quoteRed!=null&&A.quoteRed!==''&&A.age===+A.quoteAge?+A.quoteRed:Math.min(100,A.redPY*early);
  const P=full*(1-redPct/100);                          // reduced pension before any lump sum
  const f=A.cf, lmaxHmrc=20*P/(3+20/f);                 // 25% of (lump + 20 x residual)
  const lmax=Math.min(lmaxHmrc,K.lsa), lump=lmax*A.lumpPct/100, pen=P-lump/f;
  const pre=Math.max(0,yrs(svcStart,K.postAprilOf2006))/svc; // share of service before 6/4/2006
  const inc=(pre*Math.min(A.rpi,5)+(1-pre)*Math.min(A.rpi,2.5))/100;
  const defl=d=>Math.pow(1+A.cpi/100,-Math.max(0,yrs(now,d)));
  // Tesla
  const people=D.tesla||[], colin=people.find(p=>/colin/i.test(p.name))||people[0];
  const sh=p=>p?p.accounts.reduce((a,x)=>a+x.shares,0):0;
  const shares=A.household?people.reduce((a,p)=>a+sh(p),0):sh(colin);
  const pxR=teslaPrice(A.scen,M.price,now,rd,A.postG);
  let pot=shares*pxR*M.fx*(1-(A.crash||0)/100); const pot0=pot;
  const rows=[]; let cum=0;
  for(let a=A.age;a<=A.endAge;a++){
    const start=addYears(dob,a), mid=new Date(start.getTime()+YMS/2), Y=start.getFullYear(), n=a-A.age;
    const db=pen*Math.pow(1+inc,n);
    const sp=a>=A.spAge?A.spWeekly*365.25/7*Math.pow(1+A.spg/100,Y-K.spYear):0;
    const tx=incomeTax(db+sp,Y,A);
    let w=Math.max(0,pot)*A.wr/100;
    let bridge=0; if(A.bridge&&a<A.spAge){bridge=Math.min(Math.max(0,pot-w),A.spWeekly*365.25/7*Math.pow(1+A.spg/100,Y-K.spYear));}
    w+=bridge; const potStart=pot; pot=(pot-w)*(1+A.postG/100);
    const net=db+sp-tx.tax+w, d=defl(mid); cum+=net;
    rows.push({a,Y,db,sp,tax:tx.tax,w,bridge,net,potStart,potEnd:pot,defl:d,
      spouse:0.5*P*Math.pow(1+inc,n), pa:tx.T.pa, hrt:tx.T.pa+tx.T.brl, marg:marginal(db+sp,Y,A)});
  }
  return {A,K,L,asAt,svc0,svcStart,rd,t,sal,svc,full,early,redPct,P,lmax,lmaxHmrc,lump,pen,f,inc,pre,
    shares,pxR,pot0,rows,defl,dob,now,spDate:addYears(dob,A.spAge),r57:rows[0],
    rSP:rows.find(r=>r.a===A.spAge)||rows[rows.length-1]};
}
const api={K,DEF,project,incomeTax,thresholds,marginal,teslaPrice,addYears,yrs,latest};
if(typeof module!=='undefined')module.exports=api; else root.PM=api;
})(this);
