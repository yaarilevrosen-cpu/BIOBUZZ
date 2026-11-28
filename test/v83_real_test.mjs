// v83: ההתנהגות של הרובוט האמיתי מהבלוק sim המלא — ירי, איסוף, העברה, הנעה, מצלמה ורמפת הפרח.
// רובוט דמיוני בלבד (v83_fixture.mjs).
import {open,ok,done,realErrs} from './h.mjs';
import {fakeGlb} from './v82_fixture.mjs';
import {fakeRobotFull} from './v83_fixture.mjs';
const {browser,page,errs}=await open();
await page.waitForTimeout(600);
const D=fakeRobotFull(), G=fakeGlb(D).toString('base64');
const near=(a,b,e)=>Math.abs(a-b)<=(e||0.02);
const before=await page.evaluate(()=>({speed:__sim.P.speed,turn:__sim.P.turn,strafe:__sim.P.strafeEff,intakeR:__sim.P.intakeR}));
const r=await page.evaluate(async([d,g])=>{ localStorage.removeItem("bbReal1"); const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); const P=__sim.P, R=__sim.REAL;
  return {P:{freeRpm:P.freeRpm,stallNm:P.stallNm,nMot:P.nMot,flyMass:P.flyMass,flyK:P.flyK,wheelD:P.wheelD,intakeH:P.intakeH,intakeGap:P.intakeGap,
    driveRpm:P.driveRpm,driveNm:P.driveNm,driveAmp:P.driveAmp,nDrive:P.nDrive,driveWD:P.driveWD,battV:P.battV,camFov:P.camFov,camPx:P.camPx,camPitch:P.camPitch,
    camH:P.camH,botMass:P.botMass,speed:P.speed,turn:P.turn,strafeEff:P.strafeEff,intakeR:P.intakeR,feedTime:P.feedTime,intakeF:P.intakeF},
    cap:__sim.bldCapMe(),info:R.info,ramp:R.ramp&&{t:R.ramp.t,stow:R.ramp.stow,src:R.ramp.src},ang:R.rampAng,hw:R.hw,piv:R.rampPiv.length,mouth:__sim.bldMouths?null:null}; },[D,G]);
ok(r.P.freeRpm===8000&&r.P.stallNm===0.2&&r.P.nMot===3,'מנועי הירי מהקובץ');
const I=r.P.flyMass*2*Math.pow(r.P.wheelD/2000,2)*r.P.flyK;
ok(near(r.P.flyMass,0.25,0.001)&&near(I,0.0013,0.00002),'מה שמסתובב בירי: המסה וה־I של הקובץ ('+r.P.flyMass+', I='+I.toFixed(5)+')');
ok(near(r.P.intakeH,2.95)&&near(r.P.intakeGap,4.53)&&near(r.hw,5.91),'איסוף: גובה, פער גרון ורוחב מהקובץ');
ok(r.cap===3,'קיבולת מהקובץ (3)');
ok(r.P.driveRpm===223&&r.P.driveNm===2.4&&r.P.driveAmp===14&&r.P.nDrive===4&&r.P.driveWD===128,'הנעה: מנוע, מומנט, זרם, מספר מנועים וגלגל');
ok(r.P.battV===13.5,'מתח סוללה מהקובץ');
ok(r.P.camFov===60&&r.P.camPx===800&&r.P.camPitch===40&&near(r.P.camH,7.09,0.01),'מצלמה: שדה ראייה, רזולוציה, זווית וגובה');
ok(near(r.P.botMass,8.5,0.01),'משקל מ־mass_kg (עדיף על המשוער)');
/* v84: תקרה null = הפיזיקה מגבילה — התקרה בתוכנה פי 1.15 מהמהירות החופשית (223 סל״ד, 128 מ״מ → 1.49 מ׳/ש׳), והסיבוב לפי מרכזי הגלגלים */
ok(near(r.P.speed,1.72,0.011)&&r.P.speed>before.speed*0+1.68,'null בתקרת המהירות = מעל מה שהשלדה יכולה ('+r.P.speed+')');
ok(Math.abs(r.P.turn-540)<=2,'null בקצב הסיבוב = מעל הגבול הפיזיקלי של זרועות הגלגלים ('+r.P.turn+'°/ש׳)');
ok(r.info.IM.join()==="435,1150"&&r.info.TM.join()==="312,1150"&&r.info.im===435&&r.info.tm===312,'אפשרויות מנועים: ברירת מחדל 435/1150, או מהקובץ');
ok(near(r.info.beltMm,200,0.01),'רצועה: 40 שיניים × HTD5 = 200 מ״מ לסיבוב');
ok(r.ramp&&r.ramp.t===0.4&&r.ramp.stow===100&&r.piv===2&&r.ang===100,'רמפת הפרח: זמן וזוויות מהקובץ, במצב המתנה בהתחלה, בשני המודלים');

// 435 מול 1150
const cmp=await page.evaluate(()=>{ const P=__sim.P, S=__sim, I=()=>S.REAL.info, cur=()=>({pull:S.realPullF(),vIn:I().vIn,feed:P.feedTime,mu:P.intakeMu,k:P.intakeK,sq:I().nip.sq,tau:I().nip.tauR,rw:I().rollD/2000}), o={a:cur()};
  __sim.realOptSet("im",1150); __sim.realOptSet("tm",1150); o.b=cur();
  o.saved=localStorage.getItem("bbReal1"); __sim.realOptSet("im",999); o.bad=__sim.REAL.opt.im; return o; });
ok(cmp.b.pull<=cmp.a.pull+1e-9&&cmp.b.vIn>cmp.a.vIn*2&&cmp.b.feed<cmp.a.feed,'v84: הכוח לא ∝ מהירות — 435 לא חלש מ־1150 ('+cmp.a.pull.toFixed(2)+' / '+cmp.b.pull.toFixed(2)+' ניוטון), 1150 מהיר יותר ('+cmp.a.vIn.toFixed(2)+'→'+cmp.b.vIn.toFixed(2)+' מ׳/ש׳) ומזין מהר יותר');
ok(Math.abs(cmp.a.pull-Math.min(cmp.a.mu*cmp.a.k*cmp.a.sq,cmp.a.tau/(cmp.a.rw)))<1e-9,'כוח המשיכה = min(μ·k·δ, מומנט על הגלגלת ÷ רדיוס) ('+cmp.a.pull.toFixed(2)+')');
ok(cmp.saved==='{"ii":1,"ti":1}'&&!/part|apollo|1150|312|435/.test(cmp.saved),'רק הבחירה נשמרת — המקום ברשימה, לא הסל״ד ('+cmp.saved+')');
ok(cmp.bad===1150,'ערך שלא ברשימה לא נבחר');
const gar=await page.evaluate(()=>__sim.realGarHTML());
ok(/מנוע האיסוף/.test(gar)&&/1150/.test(gar)&&/רמפת הפרח/.test(gar),'במוסך: הבחירה והמספרים');

// v83 פרטיות: אחרי שבוחרים את הרובוט האמיתי — שום מספר ממנו לא נשמר בדפדפן (הפרמטרים, ערכי הבסיס, תכן A, הגיבוי)
const priv=await page.evaluate(async()=>{ const S=__sim, R=S.REAL, B=S.bldMe(), P=S.P;
  S.saveParams(); S.RED.A={p:{botW:P.botW,angle:P.angle},m:{t:1.234567}}; S.redSaveA(); S.bkSnap();
  await new Promise(r=>setTimeout(r,900));
  const real=new Map(); const add=(k,v)=>{ if(typeof v==="number"&&isFinite(v)) real.set(v,k); };
  for(const k in R.over) add(k,R.over[k]); add("w",B.w); add("l",B.l);
  for(const k in (S.BLD.ap&&S.BLD.ap.vals||{})) add(k,P[k]);
  /* ערך שהוא גם ערך המעבדה (או ברירת המחדל של מחוון) — מותר: הוא לא מגלה כלום */
  const lab=new Set(); for(const k in S.BLD.base) lab.add(+S.BLD.base[k]);
  for(const v of [...real.keys()]) if(lab.has(v)) real.delete(v);
  /* בפרמטרים: רק המפתחות שבנייה מחליפה (שאר שדות המעבדה — לא מהרובוט, ומספר כמו 40 יכול להופיע שם במקרה) */
  const skip=path=>{ const m=/biobuzz_params_v1\.(\w+)$/.exec(path); return !!m&&!(m[1] in S.BLD.base); };
  const hits=[], nums=(x,path)=>{ if(typeof x==="number"){ if(real.has(x)&&!skip(path)) hits.push(path+"="+x+" ("+real.get(x)+")"); }
    else if(typeof x==="string"){ let j; try{ j=JSON.parse(x); }catch(e){ j=undefined; } if(j!==undefined&&typeof j!=="string") nums(j,path); else if(/^-?[\d.]+$/.test(x)) nums(+x,path); }
    else if(x&&typeof x==="object") for(const k in x) nums(x[k],path+"."+k); };
  for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); nums(localStorage.getItem(k),k); }
  const bs=JSON.parse(localStorage.getItem("bbBuildBase1")||"null"), lp=JSON.parse(localStorage.getItem("biobuzz_params_v1")||"null");
  return {n:real.size,hits,ap:bs&&bs.ap,red:localStorage.getItem("bbRedA1"),
    lsEqBase:!!lp&&Object.keys(S.BLD.base).every(k=>!(k in lp)||lp[k]===S.BLD.base[k]),memAngle:P.angle}; });
ok(priv.n>=15,'(יש '+priv.n+' מספרים מהרובוט לבדוק)');
ok(priv.hits.length===0,'אף ערך שנשמר בדפדפן לא שווה למספר מהרובוט ('+(priv.hits.slice(0,6).join(' | ')||'אין')+')');
ok(priv.ap&&priv.ap.sig==="real"&&Object.keys(priv.ap.vals||{}).length===0,'נשמר רק ״הרובוט האמיתי בשימוש״, בלי הערכים ('+JSON.stringify(priv.ap)+')');
ok(priv.lsEqBase&&priv.memAngle===52,'בפרמטרים השמורים — ערכי המעבדה; בזיכרון — של הרובוט');
ok(priv.red===null,'תכן A מהרובוט האמיתי לא נשמר');

// רמפת הפרח: יורדת מול פרח עם איסוף פועל, עולה כשמתרחקים
const ramp=await page.evaluate(async()=>{ const S=__sim, f=S.flowers[0], out={};
  const L=Math.hypot(f.x,f.z)||1, ux=-f.x/L, uz=-f.z/L, back=S.P.botL/2+1.2+2.5;
  const go=()=>{ S.setPose(f.x+ux*back, f.z+uz*back, Math.atan2(-ux,-uz)*180/Math.PI); S.setClip([]); };
  go(); out.ahead=!!S.realFlowerAhead();
  /* רמפה איטית מאוד: בזמן שהיא עוד לא למטה — לא נאסף שום כדור מהפרח */
  const t0=S.REAL.ramp.t; S.REAL.ramp.t=3; S.setIntake(true); S.advance(0.4); out.slowAng=S.REAL.rampAng; out.slowMag=S.bot.mag;
  S.setIntake(false); S.REAL.ramp.t=t0; S.advance(1.5); go();
  S.setIntake(true); S.advance(0.5); out.down=S.REAL.rampAng; out.isDown=S.realRampDown();
  /* v83 (ריאליזם): הפולן מתגלגל על הפלטה אל הגלגלת ועובר בגרון — לא נשאב מיד */
  S.advance(1.0); out.mag=S.bot.mag+S.REAL.throat.length;
  S.setIntake(false); S.advance(1.0); out.up=S.REAL.rampAng; return out; });
ok(ramp.ahead,'החרטום מול פרח');
ok(ramp.slowAng>8&&ramp.slowMag===0,'הרמפה עוד לא למטה — לא אוספים מהפרח ('+ramp.slowAng.toFixed(0)+'°, '+ramp.slowMag+' כדורים)');
ok(ramp.isDown&&ramp.down<=8,'איסוף פועל מול פרח: הרמפה למטה ('+ramp.down.toFixed(1)+'°)');
ok(ramp.mag>=1,'עם הרמפה למטה הפולן מתגלגל אל האיסוף ('+ramp.mag+' כדורים בשנייה וחצי)');
ok(ramp.up>=99,'איסוף כבוי: הרמפה חוזרת למצב המתנה ('+ramp.up.toFixed(1)+'°)');

// חיווי מצלמה
const cam=await page.evaluate(async()=>{ __sim.uiSetMode('play'); await new Promise(r=>setTimeout(r,800)); const el=document.getElementById("realCam"); return {hidden:el.hidden,t:el.textContent,c:el.className}; });
ok(!cam.hidden&&/📷/.test(cam.t)&&/ok|no/.test(cam.c),'חיווי המצלמה מוצג במשחק ('+cam.t+')');

// ── v83 ריאליזם 1: איסוף במגע (לא שאיבה), מהירות הכדור, גרון ──
const fl1=await page.evaluate(()=>{ const S=__sim, P=S.P, I0=S.REAL.info, o={reach:I0.reach,R:P.intakeR,thr:I0.throatMm};
  for(const b of S.BOTS) b.on=false;
  const put=(gap)=>{ S.clearBalls(); S.setClip([]); S.allKeysUp(); S.setPose(0,-20,0); S.setIntake(true);
    S.addBall("pollen",0,1.4,-20+P.botL/2+gap+1.4); return S.balls[S.balls.length-1]; };
  const run=(im,gap,sec)=>{ S.realOptSet("im",im); const b=put(gap); let vmax=0, grab=null, cap=null, t=0;
    for(let i=0;i<sec*120;i++){ S.advance(1/120); t+=1/120;
      if(S.balls.includes(b)){ const v=b.body.velocity; vmax=Math.max(vmax,Math.hypot(v.x,v.z)); }
      if(grab==null&&S.REAL.throat.length) grab=t; if(cap==null&&S.clip.length){ cap=t; break; } }
    return {vmax,grab,cap,thT:S.realThroatT(),vIn:S.REAL.info.vIn}; };
  o.far=run(435,3,1); o.near435=run(435,0.2,1); o.near1150=run(1150,0.2,1); o.zone=run(435,0.45,1.5);
  return o; });
ok(fl1.R<=fl1.reach+0.6&&fl1.R>=0.3,'טווח המשיכה = המגע האמיתי + חצי אינץ׳ (reach '+fl1.reach+'″, intakeR '+fl1.R+'″)');
ok(fl1.far.cap==null&&fl1.far.vmax<0.05,'כדור 3″ לפני הפגוש לא נשאב ('+fl1.far.vmax.toFixed(2)+' מ׳/ש׳)');
ok(fl1.near435.grab!=null&&fl1.near435.grab<0.05,'כדור צמוד לפגוש נתפס מיד ('+fl1.near435.grab+')');
ok(fl1.near435.cap!=null&&Math.abs((fl1.near435.cap-fl1.near435.grab)-fl1.near435.thT)<0.03,'עובר בגרון לפני המחסנית: '+(fl1.near435.cap-fl1.near435.grab).toFixed(3)+' שנ׳ (צפוי '+fl1.near435.thT.toFixed(3)+')');
ok(fl1.near1150.thT<fl1.near435.thT*0.5,'1150 — גרון מהיר יותר ('+fl1.near435.thT.toFixed(3)+'→'+fl1.near1150.thT.toFixed(3)+')');
ok(fl1.zone.cap!=null&&fl1.zone.vmax<=fl1.zone.vIn/2+0.08,'באזור המשיכה הכדור לא מהיר מחצי ממהירות השפה ('+fl1.zone.vmax.toFixed(2)+' ≤ '+(fl1.zone.vIn/2).toFixed(2)+')');

// ── ריאליזם 2 (v84): מגע עם מתקף בחלון — לא סף לצעד. במהירות מלאה הגלגלת הגבוהה (זווית מגע גבוהה) תופסת גם ב־435;
//    עם זווית מגע נמוכה וכדור קפיצי — מהר מדי נהדף, לאט נתפס, ובאותו אופן ב־60, 120 ו־240 צעדים לשנייה ──
const fl2=await page.evaluate(()=>{ const S=__sim, P=S.P;
  const run=im=>{ S.realOptSet("im",im); S.clearBalls(); S.setClip([]); S.allKeysUp(); S.setPose(0,-60,0); S.setIntake(true);
    S.addBall("pollen",0,1.4,-60+P.botL/2+40+1.4); const b=S.balls[S.balls.length-1]; let vmax=0, grab=null, t=0, vb=0;
    S.key("KeyW",true);
    for(let i=0;i<300;i++){ S.advance(1/120); t+=1/120; if(S.balls.includes(b)){ vmax=Math.max(vmax,b.body.velocity.z); vb=Math.hypot(S.botBody.velocity.x,S.botBody.velocity.z); }
      if(grab==null&&(S.REAL.throat.length||S.clip.length)){ grab=t; break; } }
    S.allKeysUp(); return {vmax,grab,vb,vs:S.REAL.info.vIn,cm:S.realCatchMax(),deg:S.REAL.info.nip.deg}; };
  const o={a:run(435),b:run(1150)};
  /* כדור שמתגלגל אל רובוט עומד במהירות u: אותה פיזיקה כמו רובוט שנוסע אל כדור. זווית מגע 25° וכדור קפיצי */
  S.realOptSet("im",435); const N=S.REAL.info.nip, keep=[N.deg,P.intakeE]; N.deg=25; S.setP("intakeE",0.8);
  const vs=S.REAL.info.vIn, cm=S.realCatchMax(); o.cm25=cm; o.vs=vs; o.res={};
  for(const dt of [1/60,1/120,1/240]) for(const k of [0.5,1.6]){ const u=cm*k;
    S.clearBalls(); S.setClip([]); S.allKeysUp(); S.setPose(0,-20,0); S.botBody.velocity.set(0,0,0); S.setIntake(true);
    const z0=-20+S.realBump(1)+1+1.4; S.addBall("pollen",0,1.4,z0,{x:0,y:0,z:-u}); const b=S.balls[S.balls.length-1];
    b.body.angularVelocity.set(-u/b.r,0,0);   /* מתגלגל */
    let got=null, bounced=false, t=0; for(let i=0;i<Math.round(1.2/dt);i++){ S.advance(dt,dt); t+=dt; if(got==null&&S.REAL.throat.length+S.clip.length) got=t;
      if(S.balls.includes(b)&&b.body.velocity.z>0.05&&!got) bounced=true; if(got!=null||bounced) break; }
    o.res[Math.round(1/dt)+"_"+k]={got:got!=null,bounced}; }
  N.deg=keep[0]; S.setP("intakeE",keep[1]); return o; });
ok(fl2.a.cm==null&&fl2.a.grab!=null&&fl2.a.vmax<0.3,'435 במהירות מלאה ('+fl2.a.vb.toFixed(2)+' מ׳/ש׳): הגלגלת נוגעת גבוה על הכדור ('+fl2.a.deg+'°) — נתפס בלי לדחוף ('+fl2.a.vmax.toFixed(2)+')');
ok(fl2.b.grab!=null&&fl2.b.vmax<0.3&&fl2.b.grab<=fl2.a.grab+0.02,'1150 תופס בתנועה ('+fl2.b.grab.toFixed(3)+' מול '+fl2.a.grab.toFixed(3)+' שנ׳)');
{ const R=fl2.res, ks=Object.keys(R);
  ok(fl2.cm25>0.05&&fl2.cm25<5,'זווית מגע 25°, אלסטיות 0.8: תופס עד '+fl2.cm25+' מ׳/ש׳ (שפה '+fl2.vs.toFixed(2)+')');
  ok(ks.filter(k=>/_0.5$/.test(k)).every(k=>R[k].got&&!R[k].bounced),'לאט מהסף — נתפס בכל הצעדים ('+ks.filter(k=>/_0.5$/.test(k)).map(k=>k+':'+(R[k].got?'✓':'✗')).join(' ')+')');
  ok(ks.filter(k=>/_1.6$/.test(k)).every(k=>!R[k].got&&R[k].bounced),'מהר מהסף — נהדף בכל הצעדים ('+ks.filter(k=>/_1.6$/.test(k)).map(k=>k+':'+(R[k].bounced?'נהדף':'?')).join(' ')+')'); }

// ── ריאליזם 3: הרמפה רק מקרוב ומול הפרח; רק הכדור הנמוך, רק פולן ──
const fl3=await page.evaluate(()=>{ const S=__sim, P=S.P, f=S.flowers[0], o={ext:S.REAL.ramp.ext,rin:S.realRampIn()};
  const at=(gap,off)=>{ S.stageMatch(); S.setClip([]); S.allKeysUp();
    for(const b of S.balls.slice()){ if(Math.hypot(S.I(b.body.position.x)-f.x,S.I(b.body.position.z)-f.z)>4) S.removeBall(b); }
    const c=P.botL/2+gap; S.setPose(f.x-f.vx*c,f.z-f.vz*c,Math.atan2(f.vx,f.vz)*180/Math.PI+off); S.setIntake(true); };
  const n=()=>S.clip.length+S.REAL.throat.length;
  S.realOptSet("im",435);
  at(Math.min(14,o.ext+o.rin+1.5),0); S.advance(2); o.far={n:n(),ang:S.REAL.rampAng};
  at(3.5,40); S.advance(2); o.off40=n();
  at(3.5,0); S.advance(2.5); o.ok=n();
  /* בתחתית — נקטר: הרמפה לא דוחפת אותו, ומה שמעליו נשאר */
  at(3.5,0); for(const b of S.balls.slice()) S.removeBall(b); S.addBall("red",f.x,1.9,f.z); S.addBall("pollen",f.x,5.6,f.z); S.advance(2); o.nec=n();
  return o; });
ok(fl3.far.n===0,'מרחוק (הפגוש '+(fl3.ext+fl3.rin+1.5).toFixed(1)+'″ ממרכז הפרח, הרמפה בולטת '+fl3.ext+'″): לא נאסף כלום מהפרח');
ok(fl3.off40===0,'40° מהציר: לא נאסף מהפרח');
ok(fl3.ok>=1,'מקרוב ומול הפרח: נאסף ('+fl3.ok+')');
ok(fl3.nec===0,'נקטר בתחתית הפרח חוסם — הרמפה דוחפת רק פולן ורק את הכדור הנמוך');

// ── ריאליזם 4+5: מסלול הרמפה (אזהרה במוסך), הזווית בקובץ, מוסכמות היחס ──
const fl4=await page.evaluate(()=>{ const S=__sim, R=S.REAL.ramp, o={warn:R.warn.map(w=>w.k)};
  o.gar=/⚠/.test(S.realGarHTML());
  R.fileDeg=30; S.REAL.rampAng=30; S.realRampPose(); const q=S.REAL.rampPiv[0].quaternion; o.id=Math.abs(q.w)>0.9999; R.fileDeg=0; S.REAL.rampAng=R.stow; S.realRampPose();
  return o; });
ok(fl4.warn.includes("floor")&&fl4.gar,'הפלטה של הרובוט הדמיוני יורדת מתחת לרצפה בדרך להמתנה — אזהרה במוסך ('+fl4.warn.join(",")+')');
ok(fl4.id,'realRampPose: בזווית שבקובץ (fileDeg) — בלי סיבוב');
const rt=await page.evaluate(([d0])=>{ const S=__sim, cp=o=>JSON.parse(JSON.stringify(o));
  const a=cp(d0); a.sim.intake_ratio="18:24"; a.sim.drive_ratio="2:1"; a.sim.shooter_ratio="1.5:1"; a.sim.camera_pitch_deg=70;
  const ra=S.realDerive(a);
  const b=cp(d0); delete b.sim.intake_ratio;
  b.part_types.pulley_18T_m={system:"איסוף",what:"גלגלת 18 שיניים HTD5 למנוע",shape:{type:"cylinder",diameter:33,length:10,axis_local:"z"},motion:{type:"rotation",range_deg:"רציף"}};
  b.part_types.pulley_30T={system:"איסוף",what:"גלגלת על ציר האיסוף",shape:{type:"cylinder",diameter:38,length:10,axis_local:"z"},motion:{type:"rotation",range_deg:"רציף"}};
  const rb=S.realDerive(b); const c=cp(d0); delete c.sim.intake_ratio; const rc=S.realDerive(c);
  /* בלי רמפה ובלי from_flower=true — אין איסוף מהפרח */
  const e=cp(d0); delete e.sim.ramp_axis; e.sim.from_flower=null; const re=S.realDerive(e);
  return {rIn:ra.info.rIn,gr:ra.over.driveGRabs,sr:ra.over.ratio,pitch:ra.over.camPitch,rInT:rb.info.rIn,rIn1:rc.info.rIn,fm:re.flowerMode,fmA:ra.flowerMode}; },[D]);
ok(Math.abs(rt.rIn-0.75)<1e-6&&Math.abs(rt.rInT-0.6)<1e-6&&rt.rIn1===1,'intake_ratio ״18:24״ = שיניים מנוע:ציר (פי '+rt.rIn.toFixed(3)+'); בלי — מהשמות של הגלגלות ('+rt.rInT.toFixed(3)+'), אחרת 1');
ok(rt.gr===2&&rt.sr===1.5,'drive_ratio / shooter_ratio הם הורדה (״2:1״ → '+rt.gr+', ״1.5:1״ → '+rt.sr+')');
ok(rt.pitch===70,'זווית מצלמה עד 75° ('+rt.pitch+')');
ok(rt.fm==="none"&&rt.fmA==="ramp",'בלי רמפה — אין איסוף מהפרח ('+rt.fm+'), עם רמפה — '+rt.fmA);
// הרצה (RUNSTEP.flower): עוצרת לפי הקיבולת של הבנייה, ובלי רמפה לא ניגשת לפרח
const rs=await page.evaluate(async([d0,g])=>{ const S=__sim, cp=o=>JSON.parse(JSON.stringify(o)), buf=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer, o={};
  const go=async d=>{ await S.realLoadTest(d,buf.slice(0)); S.bldSet(-1,"real"); for(const b of S.BOTS) b.on=false; };
  const a=cp(d0); a.sim.capacity=4; await go(a); o.cap=S.bldCapMe();
  S.stageMatch(); S.setClip([]); const f=S.flowers[0]; S.setPose(f.x-f.vx*20,f.z-f.vz*20,Math.atan2(f.vx,f.vz)*180/Math.PI);
  S.runStart([{k:"flower"}],"t"); let t=0; while(S.RUN.on&&t<10){ S.advance(0.1,1/60); t+=0.1; } o.n4=S.clip.length+S.REAL.throat.length;
  const b=cp(d0); delete b.sim.ramp_axis; b.sim.from_flower=false; await go(b); o.fm=S.REAL.flowerMode;
  S.stageMatch(); S.setClip([]); for(const x of S.balls.slice()){ if(S.I(x.body.position.y)<1.6&&!S.flowers.some(q=>Math.hypot(S.I(x.body.position.x)-q.x,S.I(x.body.position.z)-q.z)<4)) S.removeBall(x); }
  S.setPose(f.x-f.vx*12,f.z-f.vz*12,Math.atan2(f.vx,f.vz)*180/Math.PI); const c0=S.flowers.map(q=>0);
  S.runStart([{k:"flower"}],"t"); t=0; while(S.RUN.on&&t<10){ S.advance(0.1,1/60); t+=0.1; } o.nNo=S.clip.length+S.REAL.throat.length; o.tNo=t;
  S.setIntake(true); S.setPose(f.x-f.vx*(S.P.botL/2+3),f.z-f.vz*(S.P.botL/2+3),Math.atan2(f.vx,f.vz)*180/Math.PI); S.setClip([]); S.advance(2); o.direct=S.clip.length+S.REAL.throat.length;
  await go(cp(d0)); return o; },[D,G]);
ok(rs.cap===4&&rs.n4===4,'הרצה ״איסוף מפרח״ ממלאת עד הקיבולת של הבנייה ('+rs.n4+'/'+rs.cap+', לא 3 קבוע)');
ok(rs.fm==="none"&&rs.nNo===0&&rs.direct===0,'בלי רמפה (from_flower=false): לא אוספים מהפרח — לא בהרצה ('+rs.nNo+', '+rs.tNo.toFixed(1)+' שנ׳) ולא בנהיגה ('+rs.direct+')');

// ── ריאליזם 7: מצלמה (לכל רובוט — כאן הקלאסי) ──
const cm=await page.evaluate(()=>{ const S=__sim, o={}; S.bldSet(-1,"classic"); S.clearBalls(); for(const b of S.BOTS) b.on=false;
  const scan=(x,z,yaw,w,v)=>{ S.setPose(x,z,yaw); S.bot.yawRate=w||0; if(v) S.botBody.velocity.x=v; S.placeRobotCam(); const r=S.tagCalc(); return {n:r.n,ids:r.ids.map(t=>t.id),px:r.ids.map(t=>t.px),d:r.ids.map(t=>t.d),c:r.ids.map(t=>t.c),err:r.err}; };
  o.rest=scan(-30,0,90); o.spin=scan(-30,0,90,3); o.slide=scan(-30,0,90,0,1.6);
  o.far=scan(-68,0,90);
  /* חסימה: לוח אטום בין המצלמה לתגים */
  const m=new THREE.Mesh(new THREE.BoxGeometry(S.M(1),S.M(30),S.M(60)),new THREE.MeshStandardMaterial()); m.position.set(S.M(-22),S.M(10),0); S.fieldRoot.add(m); S.fieldRoot.updateMatrixWorld(true);
  o.block=scan(-30,0,90); S.fieldRoot.remove(m);
  /* מאחור: הופכים את הלוחות — אותה מצלמה רואה את הגב שלהם */
  const tps=[]; S.fieldRoot.traverse(q=>{ if(q.userData&&q.userData.keepVisible&&q.isMesh) tps.push(q); });
  for(const q of tps) q.rotateY(Math.PI); o.back=scan(-30,0,90); for(const q of tps) q.rotateY(Math.PI);
  S.bot.yawRate=0; S.botBody.velocity.x=0; return o; });
const pxOk=cm.rest.px.every(p=>p>=22), cOk=cm.rest.c.every(cs=>cs.length===4&&cs.every(([u,v])=>u>0&&u<1&&v>0&&v<1));
ok(cm.rest.n>=2&&new Set(cm.rest.ids).size===cm.rest.n,'כל תג באשכול נספר לבד ('+cm.rest.n+' תגים: '+cm.rest.ids.join(',')+')');
ok(pxOk&&cOk,'כל ארבע הפינות בתמונה והצלע הקצרה ≥ 22 פיקסלים ('+cm.rest.px.join(',')+')');
ok(cm.block.n<cm.rest.n,'חסימה: לוח אטום בין המצלמה לתגים ('+cm.rest.n+'→'+cm.block.n+')');
ok(cm.back.n===0,'מאחור — לא מזהים ('+cm.back.n+')');
ok(cm.spin.n<cm.rest.n,'טשטוש בסיבוב 3 רד׳/שנ׳ ('+cm.rest.n+'→'+cm.spin.n+')');
ok(cm.slide.n<cm.rest.n||cm.slide.err>cm.rest.err,'טשטוש בתנועה הצידה ('+cm.slide.n+', ±'+cm.slide.err.toFixed(2)+' מול ±'+cm.rest.err.toFixed(2)+')');
ok(cm.far.n<cm.rest.n,'מרחוק פחות תגים (קטנים מ־22 פיקסלים או מחוץ לתמונה) ('+cm.far.n+')');
const chip=await page.evaluate(async([d,g])=>{ const S=__sim; await S.realLoadTest(d,Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer); S.bldSet(-1,"real");
  S.uiSetMode('lab'); S.camOn=false; await new Promise(r=>setTimeout(r,500)); const h0=document.getElementById("realCam").hidden;
  const t0=performance.now(); S.camOn=true; await new Promise(r=>setTimeout(r,800)); const el=document.getElementById("realCam"); const o={h0,h1:el.hidden,t:el.textContent,fresh:(S.CAMRES.t||0)>t0}; S.camOn=false; return o; },[D,G]);
ok(chip.h0&&!chip.h1&&chip.fresh,'חיווי המצלמה גם במעבדה כשהמצלמה פתוחה, והסריקה טרייה ('+chip.t+')');
// v84: הנעה ברובוט האמיתי — מרכזי גלגלים, תיבת ההתנגשות, תחרות לא דורסת את הקובץ, מהירות, סטרייף, בלימה ודחיפה בקיר
const drv=await page.evaluate(()=>{ const S=__sim, P=S.P, R=S.REAL, dt=1/120, o={};
  S.uiSetMode('lab'); S.setRealm('comp'); S.clearBalls(); for(const b of S.BOTS) b.on=false;
  o.wheel=R.wheel; o.shift=R.shift; o.boxOff=R.boxOff; const so=S.botBody.shapeOffsets[0]; o.off=[so.x,so.z];
  o.battR=P.battR; o.battV=P.battV; o.wMax=S.CH.wMaxDeg; o.vTop=S.CH.vMaxFwd;
  const sp=()=>Math.hypot(S.botBody.velocity.x,S.botBody.velocity.z), pos=()=>[S.botBody.position.x,S.botBody.position.z];
  const run=(key,x,z,yaw)=>{ S.allKeysUp(); S.setPose2(x,z,yaw); S.botBody.velocity.set(0,0,0); S.advance(0.3,dt);
    S.key(key,true); let mx=0; for(let i=0;i<150;i++){ S.advance(dt,dt); mx=Math.max(mx,sp()); }
    const v0=sp(); S.key(key,false); const p0=pos(); let t=0; while(sp()>0.01&&t<2){ S.advance(dt,dt); t+=dt; } const p1=pos();
    return {top:mx, v0, t, d:Math.hypot(p1[0]-p0[0],p1[1]-p0[1])}; };
  o.fwd=run('KeyW',-58,-30,90); o.str=run('KeyD',58,-30,0);
  o.nm=P.driveNm; o.rpm=P.driveRpm;
  S.allKeysUp(); S.setPose2(-40,-50,180); S.advance(0.3,dt); S.key('KeyW',true); S.advance(1.2,dt);
  const W=S.world, f0=W.internalStep; const rec=[]; W.internalStep=function(h){ rec.push(Math.hypot(S.botBody.force.x,S.botBody.force.z)); return f0.call(this,h); };
  S.advance(0.3,dt); W.internalStep=f0; S.key('KeyW',false); o.wallF=rec.reduce((a,b)=>a+b,0)/rec.length; o.wallV=sp();
  o.m=S.botBody.mass; o.mu=P.muWheel; o.se=P.strafeEff;
  return o; });
ok(drv.wheel&&near(drv.wheel.c[0],-27.5,0.01)&&near(drv.wheel.c[1],0,0.01)&&near(drv.wheel.ly,0.0775,1e-4)&&near(drv.wheel.lx,0.105,1e-4),'מרכזי הגלגלים מהגלילים של מערכת ההנעה ('+JSON.stringify(drv.wheel)+')');
ok(near(drv.shift[0],27.5,0.01)&&near(drv.shift[1],0,0.01),'REAL.shift = מרכז הגלגלים — הרובוט מסתובב סביבו ('+drv.shift+')');
ok(near(drv.off[1],drv.boxOff[0]/1000,1e-6)&&near(drv.off[0],-drv.boxOff[1]/1000,1e-6)&&Math.abs(drv.boxOff[0])>1,'תיבת ההתנגשות זזה כדי לכסות את הרובוט ('+drv.boxOff.map(v=>v.toFixed(1))+' מ״מ)');
ok(drv.nm===2.4&&drv.rpm===223,'בתחרות — המנוע מהקובץ נשאר ('+drv.rpm+', '+drv.nm+' N·m), לא מהקטלוג');
ok(drv.battR===0.09&&drv.battV===13.5,'סוללה: 0.09 אוהם, והמתח מהקובץ נשאר גם בתחרות ('+drv.battV+')');
const vf=223/60*2*Math.PI*0.064, gT=drv.mu*9.81/Math.SQRT2;
ok(drv.fwd.top<vf*13.5/12*0.95&&drv.fwd.top>vf*0.85,'מהירות מרבית קדימה עם הפסדים, מתחת למהירות החופשית ('+drv.fwd.top.toFixed(2)+' מול '+vf.toFixed(2)+')');
ok(near(drv.fwd.top,drv.vTop,0.03),'המהירות שבלוח השלדה = מה שנמדד ('+drv.vTop.toFixed(2)+')');
ok(near(drv.str.top/drv.fwd.top,drv.se,0.03),'סטרייף: גם המהירות המרבית יורדת פי נצילות הסטרייף ('+(drv.str.top/drv.fwd.top).toFixed(2)+')');
const aB=drv.fwd.v0*drv.fwd.v0/(2*drv.fwd.d);
ok(aB<=gT*1.08&&aB>gT*0.7,'בלימה: לא יותר מהאחיזה μg/√2 ('+aB.toFixed(2)+' מול '+gT.toFixed(2)+' מ׳/ש׳²)');
ok(near(drv.wallF,gT*drv.m,gT*drv.m*0.03)&&drv.wallV<0.1,'דחיפה בקיר: הגלגלים עומדים, הכוח = μmg/√2 ('+drv.wallF.toFixed(1)+' ניוטון)');
ok(near(drv.wMax,drv.vTop/0.1825*180/Math.PI,2),'סיבוב מרבי לפי זרועות הגלגלים ('+drv.wMax.toFixed(0)+'°/ש׳)');
// v84: מרכזי גלגלים מפורשים בקובץ (drive.wheel_centers_mm) גוברים על הגלילים
const wc=await page.evaluate(async([d,g])=>{ const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  d.drive.wheel_centers_mm={x:[-150,130],z:[-160,160]}; await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); return __sim.REAL.wheel; },[fakeRobotFull(),G]);
ok(wc&&near(wc.c[0],-10,0.01)&&near(wc.ly,0.14,1e-4)&&near(wc.lx,0.16,1e-4),'מרכזי גלגלים מהקובץ ('+JSON.stringify(wc)+')');

// ── v84: פלטת הרמפה מהתנוחה בקובץ (שיפוע → גלגול בכובד ⅗·g·sinθ; שטוחה → הנחה במוסך), זמן מהסרוו, חשיפת המצלמה, הגרון לפי ההעברה ──
const v84=await page.evaluate(async([d0,g])=>{ const S=__sim, cp=o=>JSON.parse(JSON.stringify(o)), buf=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer, o={};
  const go=async d=>{ await S.realLoadTest(d,buf.slice(0)); S.bldSet(-1,"real"); for(const b of S.BOTS) b.on=false; };
  o.flat=S.REAL.ramp.slope; o.garFlat=/הנחה: הפלטה שטוחה/.test(S.realGarHTML()); o.exp0=S.tagExp();
  const a=cp(d0), h=10*Math.PI/360; for(const p of a.parts) if(p.type==="flr") p.quat_wxyz=[Math.cos(h),0,0,Math.sin(h)];
  Object.assign(a.sim,{ramp_time_s:null,ramp_servo:"axon_max_mk2",ramp_gear_ratio:2,camera_exposure_ms:12,throat_by:"transfer"});
  await go(a); const R=S.REAL.ramp; o.slope=R.slope; o.t=R.t; o.src=R.src; o.gar=/יורדת אל הרובוט/.test(S.realGarHTML()); o.exp=S.tagExp();
  o.thV=S.realThroatV(); o.vTr=S.REAL.info.vTr; o.thT=S.realThroatT();
  /* גלגול בכובד על הפלטה: תאוצה ⅗·g·sinθ לאורך הכיוון אל הגלגלת */
  const f=S.flowers[0]; S.stageMatch(); S.setClip([]); S.allKeysUp();
  for(const b of S.balls.slice()){ if(Math.hypot(S.I(b.body.position.x)-f.x,S.I(b.body.position.z)-f.z)>4) S.removeBall(b); }
  const c=S.P.botL/2+3.5; S.setPose(f.x-f.vx*c,f.z-f.vz*c,Math.atan2(f.vx,f.vz)*180/Math.PI); S.setIntake(true); S.advance(2.5); o.n=S.clip.length+S.REAL.throat.length;
  await go(cp(d0)); o.back=S.tagExp(); return o; },[D,G]);
ok(Math.abs(v84.flat)<0.5&&v84.garFlat,'פלטה שטוחה בקובץ ('+v84.flat+'°) — במוסך: ״הנחה: הפלטה שטוחה״, הגלגלת מושכת');
ok(Math.abs(v84.slope-10)<0.5&&v84.gar,'פלטה מוטה 10° אל הרובוט — שיפוע מהקובץ ('+v84.slope+'°), במוסך: גלגול בכובד');
ok(Math.abs(v84.t-0.4)<1e-9&&v84.src==="servo",'זמן הרמפה מהסרוו: Axon MAX MK2 0.12 שנ׳/60° × 100° × יחס 2 = '+v84.t+' שנ׳');
ok(v84.n>=1,'הפולן מתגלגל בכובד על הפלטה אל האיסוף ('+v84.n+')');
ok(Math.abs(v84.exp0-0.003)<1e-12&&Math.abs(v84.exp-0.012)<1e-12&&Math.abs(v84.back-0.003)<1e-12,'חשיפת המצלמה: 3 מ״ש כברירת מחדל, camera_exposure_ms מהקובץ ('+v84.exp*1000+' מ״ש)');
ok(Math.abs(v84.thV-v84.vTr)<1e-12,'throat_by=transfer: הגרון במהירות של ההעברה ('+v84.thV.toFixed(2)+' מ׳/ש׳, '+v84.thT.toFixed(3)+' שנ׳)');

ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v83_real');
