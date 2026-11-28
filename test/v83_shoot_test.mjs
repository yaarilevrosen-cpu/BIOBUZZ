// v83/v84: ירי הרובוט האמיתי — גוף ההתנגשות מתחת ללוע, גלגל תנופה עם מצב, סל״ד אמיתי ביורה הוד, כיוון הסיבוב והלוע מהקובץ,
// ומסלול שלא תלוי בקצב התמונות. רובוט דמיוני בלבד (v83_fixture.mjs) — בלי שום נתון של הרובוט האמיתי.
import {open,ok,done,realErrs} from './h.mjs';
import {fakeGlb} from './v82_fixture.mjs';
import {fakeRobotFull} from './v83_fixture.mjs';
const {browser,page,errs}=await open();
await page.waitForTimeout(600);
const E=(f,a)=>page.evaluate(f,a);
const load=async D=>E(async([d,g])=>{ localStorage.removeItem("bbReal1"); const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); },[D,fakeGlb(D).toString('base64')]);

// 1. מסלול זהה ב־60, 120 ו־240 פריים לשנייה (גרר ומגנוס בכל תת־צעד) — בבנייה הרגילה, עם סיבוב
const traj=await E(()=>{ const S=__sim, out={};
  S.bldSet(-1,"classic"); S.lock=false; S.setP("vDiff",2); S.setP("vAvg",7);
  for(const dt of [1/60,1/120,1/240]){ S.clearBalls(); S.setPose(-30,-30,45); S.setClip(['pollen']); S.refreshAim();
    const r=S.fire(), m0=r.body.position.clone(), pts=[];
    for(let t=0;t<2&&r.body.position.y>S.M(3);t+=dt){ S.advance(dt,dt); pts.push([Math.hypot(r.body.position.x-m0.x,r.body.position.z-m0.z),r.body.position.y]); }
    const at=x=>{ for(let i=1;i<pts.length;i++) if(pts[i][0]>=x){ const a=pts[i-1],b=pts[i],u=(x-a[0])/((b[0]-a[0])||1); return S.I(a[1]+(b[1]-a[1])*u); } return null; };
    out[Math.round(1/dt)]=[20,25,30,35,40,45].map(x=>at(S.M(x))); }   /* מ־20″: בעלייה התלולה הדגימה כל 1/60 שנ׳ גסה מדי להשוואה */
  S.setP("vDiff",0); S.clearBalls(); return out; });
{ let worst=0, n=0; for(const k of ['60','240']) traj[k].forEach((y,i)=>{ const b=traj['120'][i]; if(y!=null&&b!=null){ n++; worst=Math.max(worst,Math.abs(y-b)); } });
  ok(n>=10&&worst<=0.5,'אותו מסלול ב־60/120/240 פריים לשנייה: סטייה מרבית '+worst.toFixed(3)+'″ ('+n+' נקודות)'); }

// 2. הרובוט האמיתי (דמיוני): גוף ההתנגשות, הלוע, כיוון הסיבוב, הסל״ד
const D=fakeRobotFull(); await load(D);
const g=await E(()=>{ const S=__sim, P=S.P, R=S.REAL; S.bot.group.updateMatrixWorld(true);
  const sh=S.botBody.shapes[0], off=S.botBody.shapeOffsets[0], top=S.I(off.y+sh.halfExtents.y);
  const V=S.bot.group.position.constructor, m=S.bot.muzzleMark.getWorldPosition(new V()), e=R.inner.localToWorld(new V(...R.sim.exit_mm));
  const D=P.wheelD/1000;
  return {top,muzzle:P.muzzle,rb:S.BALLSETS.red.bd/2,dm:Math.hypot(S.I(m.x-e.x),S.I(m.y-e.y),S.I(m.z-e.z)),spinK:R.spinK,vd:S.vdMe(),fly:S.FLY.on,
    rpm:S.rpmOf(P.vAvg),rpmHalf:P.vAvg/(Math.PI*D)*60,inV:+document.getElementById('in_vAvg').value,flyKlo:+document.getElementById('sl_flyK').min,flyK:P.flyK}; });
ok(g.top<g.muzzle-g.rb&&g.top>=3,'גוף ההתנגשות נגמר מתחת ללוע פחות רדיוס הכדור ('+g.top.toFixed(2)+'″, לוע '+g.muzzle+'″)');
ok(g.dm<0.05,'הלוע יושב בנקודת היציאה של הקובץ, כמו במודל ('+g.dm.toFixed(3)+'″)');
ok(g.vd==='real'&&g.spinK<0,'גלגל מתחת למסלול (ובהוד) — בק־ספין ('+g.spinK+')');
ok(Math.abs(g.rpm-2*g.rpmHalf)<1&&Math.abs(g.inV-g.rpm)<=1,'יורה הוד: הסל״ד של הגלגל עצמו — כפול ממהירות הכדור, גם בשדה ('+Math.round(g.rpm)+', '+g.inV+')');
ok(g.flyKlo===0.1&&Math.abs(g.flyK-0.154)<0.01,'מקדם האינרציה: גבול תחתון 0.1, מהקובץ '+g.flyK);
ok(g.fly,'גלגל התנופה של הרובוט האמיתי פעיל');

// 3. גלגל תנופה: האצה מאפס, בלי ירי עד שהגלגל מוכן, צניחה בירייה, מהירות יציאה מהגלגל עצמו
const f=await E(()=>{ const S=__sim, P=S.P, F=S.FLY; S.clearBalls(); S.lock=true; S.FLY.seed=9662;
  const fm=S.mouthFrame(S.aim==="red"?S.hiveRed:S.hiveBlue), L=Math.hypot(fm.n.x,fm.n.z), hx=fm.n.x/L, hz=fm.n.z/L;
  S.setPose(S.I(fm.c.x)+hx*42,S.I(fm.c.z)+hz*42,Math.atan2(-hx,-hz)*180/Math.PI); S.refreshAim();
  F.w=0; S.setClip(['pollen']); S.advance(0.05,1/120); const early=S.uFire(); let t=0.05;
  while(!S.flyReady()&&t<6){ S.advance(1/120,1/120); t+=1/120; }
  const est=S.flyEst(); S.advance(0.3,1/120); S.refreshAim();
  const w0=F.w, beta=S.flyBeta(), r=S.fire(), w1=F.w, vw=w1*P.wheelD/2000*0.5*(1-P.slip);
  const hud=document.getElementById('tVexit').textContent;
  /* v84: היעד מורם ב־√(1+β) כדי שהכדור ייצא במהירות שהפותר ביקש */
  const tgt=S.flyTarget(), base=S.surfOf(P.vAvg)/(P.wheelD/2000);
  return {early:early===null,up:t,tupEst:est.tup,drop:1-w1/w0,dropM:1-1/Math.sqrt(1+beta),ratio:r.logEntry.v/vw,hud,raise:tgt/base,raiseM:Math.sqrt(1+beta)}; });
ok(f.early,'לפני שהגלגל הגיע לסל״ד — הלחיצה לא יורה');
ok(f.up>0.2&&f.up<4&&Math.abs(f.up-f.tupEst)<0.1,'האצה מאפס יוצאת מהפיזיקה: '+f.up.toFixed(2)+' שנ׳ (המודל '+f.tupEst.toFixed(2)+')');
ok(f.drop>0.002&&f.drop<0.2&&Math.abs(f.drop-f.dropM)<1e-9,'הירייה מורידה את הגלגל ל־ω0/√(1+β) ('+(f.drop*100).toFixed(2)+'%)');
ok(f.ratio>0.979&&f.ratio<1.021,'מהירות היציאה — מהגלגל בסוף המגע (ω1), בפיזור של עד 2 סטיות תקן ('+f.ratio.toFixed(4)+')');
ok(Math.abs(f.raise-f.raiseM)<1e-9&&f.raise>1,'היעד של הגלגל מורם בשביל הירידה בירייה (×'+f.raise.toFixed(4)+')');

// 3ב. v84: האינרציה משנה את מהירות היציאה — אותו ω0, I כפול → ירידה קטנה יותר וכדור מהיר יותר; פיזור זווית וכיוון
const inr=await E(()=>{ const S=__sim, P=S.P, F=S.FLY, o={}; S.clearBalls(); const keep=P.flyK;
  const shot=()=>{ S.setClip(['pollen']); S.refreshAim(); F.w=S.surfOf(P.vAvg)/(P.wheelD/2000); const w0=F.w;   /* אותו ω0 בשני המקרים */ const r=S.fire(); return {v:r.logEntry.v,drop:1-F.w/w0}; };
  F.spread=0; o.a=shot(); S.setP('flyK',Math.min(1,keep*2)); o.b=shot(); S.setP('flyK',keep); F.spread=null;
  /* פיזור: זווית היציאה (מהמהירות של הכדור הראשונה) וכיוון לצדדים */
  const ang=[], yaw=[]; F.seed=77;
  for(let i=0;i<60;i++){ S.setClip(['pollen']); S.refreshAim(); F.w=S.flyTarget(); const r=S.fire(), v=r.body.velocity, h=Math.hypot(v.x,v.z);
    ang.push(Math.atan2(v.y,h)*180/Math.PI); yaw.push(Math.atan2(v.x,v.z)*180/Math.PI); S.clearBalls(); }
  for(let i=yaw.length-1;i>=0;i--){ let q=yaw[i]-yaw[0]; while(q>180) q-=360; while(q<-180) q+=360; yaw[i]=q; }
  const sd=a=>{ const m=a.reduce((x,y)=>x+y,0)/a.length; return Math.sqrt(a.reduce((x,y)=>x+(y-m)*(y-m),0)/(a.length-1)); };
  o.sdA=sd(ang); o.sdY=sd(yaw); o.P=[P.shotSdAng,P.shotSdYaw,P.shotSdV]; return o; });
ok(inr.b.drop<inr.a.drop&&inr.b.v>inr.a.v,'גלגל כבד יותר: ירידה קטנה יותר ('+(inr.a.drop*100).toFixed(2)+'%→'+(inr.b.drop*100).toFixed(2)+'%) וכדור מהיר יותר ('+inr.a.v+'→'+inr.b.v+')');
ok(inr.sdA>0.5&&inr.sdA<1.6&&inr.sdY>0.2&&inr.sdY<0.9,'פיזור היציאה: זווית ±'+inr.sdA.toFixed(2)+'°, כיוון ±'+inr.sdY.toFixed(2)+'° (σ '+inr.P[0]+'°, '+inr.P[1]+'°)');
ok(/^\d+ \/ \d+ סל״ד$/.test(f.hud),'בתצוגה: הסל״ד החי של הגלגל מול היעד ('+f.hud+')');

// 4. ירי מארבעה מרחקים — הכדור לא פוגע ברובוט שלו ונכנס
const hits=await E(()=>{ const S=__sim, out=[]; S.lock=true; S.FLY.seed=4242;
  const fm=S.mouthFrame(S.aim==="red"?S.hiveRed:S.hiveBlue), L=Math.hypot(fm.n.x,fm.n.z), nx=fm.n.x/L, nz=fm.n.z/L, lim=S.HALF-14;
  for(const d of [34,40,48,58]){ let p=null;
    for(const th of [0,15,-15,30,-30,45,-45]){ const a=th*Math.PI/180, hx=nx*Math.cos(a)-nz*Math.sin(a), hz=nx*Math.sin(a)+nz*Math.cos(a);
      const x=S.I(fm.c.x)+hx*d, z=S.I(fm.c.z)+hz*d; if(Math.abs(x)<=lim&&Math.abs(z)<=lim){ p={x,z,hx,hz}; break; } }
    S.clearBalls(); S.shotLog.length=0; S.setPose(p.x,p.z,Math.atan2(-p.hx,-p.hz)*180/Math.PI);
    for(let i=0;i<4;i++){ S.setClip(['pollen']); S.refreshAim(); let g=0; while(!S.flyReady()&&g++<600){ S.advance(1/120,1/120); S.refreshAim(); }
      S.fire(); S.advance(0.4,1/120); }
    S.advance(2.5,1/120); out.push({d,h:S.shotLog.filter(x=>x.hit).length,n:S.shotLog.length}); }
  S.clearBalls(); return out; });
ok(hits.every(x=>x.n===4&&x.h>=2)&&hits.reduce((a,x)=>a+x.h,0)>=12,'פגיעות מארבעה מרחקים: '+hits.map(x=>x.d+'″ '+x.h+'/'+x.n).join(', '));

// 4ב. v84: השטח המת — ירייה מקרוב מדי מסומנת (המרווח בתוך התא שלילי), והטווח המינימלי חשוף
const bs=await E(()=>{ const S=__sim, h=S.aim==="red"?S.hiveRed:S.hiveBlue, f=S.mouthFrame(h), L=Math.hypot(f.n.x,f.n.z), nx=f.n.x/L, nz=f.n.z/L, P=S.P, T=S.bot.group.position.constructor;
  const m=d=>{ const o=new T(S.M(S.I(f.c.x)+nx*d),S.M(P.muzzle),S.M(S.I(f.c.z)+nz*d)), dir=new T(-nx,0,-nz), v=S.solveAvg(o,dir,f,S.vdMe()); return v?S.shotMargin(S.integrate(v,S.vdMe(),o,dir,3.2,.004),f).m:-99; };
  const mr=S.shotMinRange(); return {mr, near:m(Math.max(14,mr-4)), at:m(mr+2), cls:(()=>{ S.bldSet(-1,"classic"); const r=S.shotMinRange(); S.bldSet(-1,"real"); return r; })()}; });
ok(bs.mr>=38&&bs.mr<=60&&bs.near<0&&bs.at>=0,'טווח ירי מינימלי '+bs.mr+'″: קרוב יותר — מסומן ('+bs.near.toFixed(2)+'), מעבר לו — עובר ('+bs.at.toFixed(2)+')');
ok(bs.cls===null,'בבנייה רגילה — בלי בדיקת השטח המת (כמו קודם)');

// 5. מטח בהחזקה: ההפסקות בין הכדורים לפחות זמן ההזנה, ויורים רק כשהגלגל ב־2%
const vol=await E(()=>{ const S=__sim, F=S.FLY; S.setClip(['pollen','pollen','pollen','pollen']); S.refreshAim(); let g=0; while(!S.flyReady()&&g++<600) S.advance(1/120,1/120);
  const T=[], bad=[]; let t=0; while(S.clip.length&&t<8){ const n=S.clip.length, rd=S.flyReady(); S.uFire(); if(S.clip.length<n){ T.push(t); if(!rd) bad.push(t); } S.advance(1/120,1/120); t+=1/120; }
  const gaps=T.slice(1).map((x,i)=>x-T[i]); S.advance(2,1/120); S.clearBalls(); return {T,gaps,bad:bad.length,feed:S.P.feedTime}; });
ok(vol.T.length===4&&vol.bad===0&&vol.gaps.every(x=>x>=vol.feed-1e-6),'מטח של ארבעה: '+vol.gaps.map(x=>x.toFixed(2)).join(', ')+' שנ׳ (הזנה '+vol.feed+')');

// 5ב. v84: סף ״מוכן״ בטיקים לשנייה (פרמטר, ומהקובץ shot_tol_tps), ההתאוששות מהמודל וזמן הירי בקוד המיוצא כמו בסימולטור
const tl=await E(()=>{ const S=__sim, P=S.P, o={};
  o.tolW=S.flyTolW(); o.tolM=P.flyTolTps*2*Math.PI/(28*P.ratio);
  const fe=S.flyEst(); o.trec=fe.trec; o.mot=S.MOT.trec; o.droop=fe.droop; o.tolPct=fe.tol;
  o.rr=S.rrActTime({a:"shoot"},4); o.rrM=3*Math.max(P.feedTime,fe.trec)+0.15;
  /* סף צר (5 טיקים/ש׳) — ההתאוששות ארוכה יותר, והמטח מחכה לה */
  S.setP('flyTolTps',5); S.refreshMotor&&S.refreshMotor(); const f2=S.flyEst(); o.trec5=f2.trec;
  S.setClip(['pollen','pollen','pollen','pollen']); S.refreshAim(); let g=0; while(!S.flyReady()&&g++<900) S.advance(1/120,1/120);
  const T=[]; let t=0; while(S.clip.length&&t<8){ const n=S.clip.length; S.uFire(); if(S.clip.length<n) T.push(t); S.advance(1/120,1/120); t+=1/120; }
  o.gaps5=T.slice(1).map((x,i)=>x-T[i]); S.setP('flyTolTps',25); S.advance(2,1/120); S.clearBalls(); return o; });
ok(Math.abs(tl.tolW-tl.tolM)<1e-9,'הסף: 25 טיקים/ש׳ של מקודד 28 לסיבוב × התמסורת ('+(tl.tolPct*100).toFixed(2)+'% מהיעד)');
ok(Math.abs(tl.mot-tl.trec)<0.02&&Math.abs(tl.rr-tl.rrM)<1e-9,'זמן ההתאוששות בתצוגה ובקוד המיוצא — מהמודל של הגלגל ('+tl.trec.toFixed(3)+' שנ׳, ירי של 4: '+tl.rr.toFixed(2)+' שנ׳)');
ok(tl.trec5>tl.trec&&tl.gaps5.length===3&&tl.gaps5.every(x=>x>=tl.trec5-0.02),'סף צר חוסם עד שהגלגל חוזר: התאוששות '+tl.trec5.toFixed(3)+' שנ׳, הפסקות '+tl.gaps5.map(x=>x.toFixed(2)).join(', '));

// 6. האוטונומי ״מחזור מלא״ של המאץ׳ מנקד
await E(()=>{ const S=__sim; S.GAME.randAuto=false; S.MYAUTO.lvl='cycle'; S.resetCounters(); S.matchStart(); });
for(let t=0;t<33;t+=3) await E(()=>__sim.advance(3,1/60));
const au=await E(()=>({shots:__sim.state().shots,hits:__sim.state().hits}));
ok(au.shots>=4&&au.hits>0,'האוטונומי ״מחזור מלא״ ברובוט האמיתי: '+au.hits+'/'+au.shots);
await E(()=>__sim.matchStop());

// 7. החלקה מטבלת מהירויות שנמדדה (מספרים דמיוניים: החלקה 10%)
{ const D2=fakeRobotFull(); const k=Math.PI*0.15/60*0.5*0.9; D2.sim.exit_speed_table=[[2000,+(2000*k).toFixed(3)],[3000,+(3000*k).toFixed(3)]];
  D2.sim_src={exit_speed_table:"measured"}; await load(D2);
  const sl=await E(()=>__sim.P.slip); ok(Math.abs(sl-0.1)<0.005,'החלקה מטבלה שנמדדה: '+sl);
  const D3=fakeRobotFull(); D3.sim.exit_speed_table=D2.sim.exit_speed_table; D3.sim_src={exit_speed_table:"estimate"};
  const s0=await E(()=>{ __sim.bldSet(-1,"classic"); return __sim.P.slip; }); await load(D3);
  const s3=await E(()=>__sim.P.slip); ok(Math.abs(s3-s0)<1e-9,'טבלה משוערת — לא נוגעים בהחלקה ('+s3+')'); }

// 7ב. v84: מהקובץ — סף, מקדמי בקר, זמנים שנמדדו (מכיילים אינרציה והפסדים), סיבוב שנמדד, והסיבוב מ־capK
{ const D4=fakeRobotFull(); Object.assign(D4.sim,{shot_tol_tps:14,flywheel_kp:0.002,flywheel_kf:0.00036,shot_rpm:3000,spinup_s:1.1,recovery_s:0.18,topspin_rpm:900});
  D4.sim_src={shot_rpm:"measured",spinup_s:"measured",recovery_s:"measured",topspin_rpm:"measured"}; await load(D4);
  const c=await E(()=>{ const S=__sim, P=S.P, F=S.REAL.fly, cal=S.flyCal(), V=Math.max(6,P.battV), wT=3000*2*Math.PI/60, I=S.flyI();
    return {F, I, Iraw:P.flyMass*2*Math.pow(P.wheelD/2000,2)*P.flyK, up:S.flyUpT(wT,V,I), rec:S.flyUpT(wT,V,I,wT/Math.sqrt(1+S.flyBeta(I))), tolW:S.flyTolW(), tolM:14*2*Math.PI/(28*P.ratio), spinK:S.REAL.spinK, loss:cal&&cal.loss}; });
  ok(Math.abs(c.tolW-c.tolM)<1e-9&&c.F.kp===0.002&&c.F.kf===0.00036,'מהקובץ: shot_tol_tps ומקדמי הבקר של הקבוצה');
  ok(Math.abs(c.up-1.1)<0.03&&Math.abs(c.I-c.Iraw)>1e-6,'spinup_s שנמדד מכייל את האינרציה: '+c.up.toFixed(3)+' שנ׳ (I '+c.Iraw.toExponential(2)+'→'+c.I.toExponential(2)+')');
  ok(Math.abs(c.rec-0.18)<0.02,'recovery_s שנמדד מכייל את ההפסדים: '+c.rec.toFixed(3)+' שנ׳ (×'+(c.loss||0).toFixed(2)+')');
  ok(c.spinK>0,'topspin_rpm שנמדד גובר על הגאומטריה ('+c.spinK+')');
  const D5=fakeRobotFull(); Object.assign(D5.sim,{spinup_s:1.1}); D5.sim_src={spinup_s:"estimate"}; await load(D5);
  const c5=await E(()=>({cal:__sim.flyCal(),spinK:__sim.REAL.spinK}));
  ok(c5.cal===null&&Math.abs(c5.spinK+2)<1e-9,'זמן משוער לא מכייל; הסיבוב מ־capK: הוד 0.5 → spinK = −2·(1/0.5−1) = '+c5.spinK);
  await load(fakeRobotFull()); }

// 8. בבנייה רגילה — בלי מצב גלגל (כמו קודם)
const cl=await E(()=>{ const S=__sim; S.bldSet(-1,"classic"); S.advance(0.1,1/120); return {on:S.FLY.on,top:S.I(S.botBody.shapeOffsets[0].y+S.botBody.shapes[0].halfExtents.y)}; });
ok(!cl.on&&Math.abs(cl.top-15.7)<0.01,'בנייה רגילה: בלי מצב גלגל, וגוף ההתנגשות כמו קודם ('+cl.top.toFixed(2)+'″)');

ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v83_shoot');
