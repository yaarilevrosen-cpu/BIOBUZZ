// v86: הרובוט האמיתי — עמידות ופרטיות (סבב 2): קובץ באמצע מאץ׳, איסוף מאחור, ערכים שליליים/אפס/מחוץ לטווח,
// מודל שלא מתאים לקובץ, רשימת הערכים שלא התקבלו, מצלמה חסרה, רמפה שלא זזה, קובץ שנכשל לא מפוענח שוב,
// הבחירה במוסך נשמרת כמקום ברשימה, והודעה במשחק משותף. רובוט דמיוני בלבד (v83_fixture.mjs).
import {open,ok,done,realErrs} from './h.mjs';
import {fakeGlb} from './v82_fixture.mjs';
import {fakeRobotFull} from './v83_fixture.mjs';
const {browser,page,errs}=await open();
await page.waitForTimeout(600);
const cp=o=>JSON.parse(JSON.stringify(o));
const D=fakeRobotFull(), G=fakeGlb(D).toString('base64');
await page.evaluate(()=>{ window.__b64=g=>Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer; for(const b of __sim.BOTS) b.on=false; });
const load=(d,g)=>page.evaluate(async([d,g])=>{ const S=__sim; const ok=await S.realLoadTest(d,g?__b64(g):null); if(S.REAL.B) S.bldSet(-1,"real"); return ok; },[d,g||G]);

// 1. ערכים שליליים, אפס ומחוץ לטווח — כאילו אין ערך (ערך המעבדה), לא רצפת הטווח; הכול נרשם ב־REAL.rej
const mk=f=>{ const d=cp(D); f(d); return d; };
const V={neg:mk(d=>{ for(const k in d.sim) if(typeof d.sim[k]==="number") d.sim[k]=-Math.abs(d.sim[k]); d.drive.wheel_d_mm=-128; d.drive.motor_rpm=-223; }),
  zero:mk(d=>{ for(const k in d.sim) if(typeof d.sim[k]==="number") d.sim[k]=0; d.drive.wheel_d_mm=0; d.drive.motor_rpm=0; }),
  huge:mk(d=>{ for(const k in d.sim) if(typeof d.sim[k]==="number"&&!/ramp_(stow|deploy)/.test(k)) d.sim[k]=1e9; })};
const mag=await page.evaluate(([V,D])=>{ const S=__sim, o={};
  const base=S.realDerive(D); o.clean=base.rej.length;
  for(const n in V){ const r=S.realDerive(V[n]), O=r.over;
    o[n]={keys:Object.keys(O).filter(k=>!/^(battR|speed|turn|intakeR|driveNm|intakeF|intakeTime|feedTime|wheelD|intakeH|camPitch|camH|camFwd|camSide|driveGRabs|ratio|muzzle)$/.test(k)),
      nan:Object.keys(O).filter(k=>!isFinite(O[k])), cap:r.B.cap, mass:r.mass, battR:O.battR, rej:r.rej.map(x=>x.key+":"+x.why), wd:O.driveWD, rpm:O.driveRpm, amp:O.driveAmp}; }
  return o; },[V,D]);
ok(mag.clean===0,'הרובוט הדמיוני התקין — אין ערכים שנדחו ('+mag.clean+')');
for(const n of ["neg","zero"]){ const m=mag[n];
  ok(!m.keys.length&&!m.nan.length&&m.wd==null&&m.rpm==null,n+': אף גודל לא נלקח מהקובץ (לא רצפת הטווח) — '+(m.keys.join(",")||"ריק"));
  ok(m.cap===4&&m.mass===8&&m.battR===0.09,n+': קיבולת ברירת מחדל (4, לא 1), משקל מהמשוער, התנגדות 0.09 ('+[m.cap,m.mass,m.battR]+')');
  ok(m.rej.some(x=>/^wheel_d_mm:le0/.test(x))&&m.rej.some(x=>/^drive\.motor_rpm:le0/.test(x))&&m.rej.some(x=>/^capacity:le0/.test(x))&&m.rej.length>=18,n+': נרשמו ב־rej ('+m.rej.length+')'); }
ok(mag.huge.keys.filter(k=>!/^drive(WD|Rpm|Amp)$/.test(k)).length===0&&mag.huge.wd===128&&mag.huge.rpm===223&&!mag.huge.nan.length&&mag.huge.cap===4&&mag.huge.rej.filter(x=>/:range$/.test(x)).length>=18,'1e9 — רחוק מהטווח: לא נלקח ('+(mag.huge.keys.join(",")||"ריק")+', '+mag.huge.rej.length+' נדחו)');
const clampR=await page.evaluate(([D])=>{ const S=__sim, d=JSON.parse(JSON.stringify(D)); d.sim.wheel_d_mm=200; d.sim.exit_deg=95; d.sim.capacity=5;
  const r=S.realDerive(d); return {wd:r.over.driveWD,ang:r.over.angle,cap:r.B.cap,rej:r.rej}; },[D]);
ok(clampR.wd===160&&clampR.ang===85&&clampR.cap===4&&clampR.rej.length===3&&clampR.rej.every(x=>x.why==="clamp"&&x.used!=null),'קרוב לטווח — נחתך לטווח, ונרשם עם הערך שנלקח ('+clampR.rej.map(x=>x.key+"→"+x.used).join(", ")+')');
// הרובוט עם הכול שלילי נוסע (לא נתקע ברצפה של הטווח)
const drv=await page.evaluate(async([d,g])=>{ const S=__sim; await S.realLoadTest(d,__b64(g)); S.bldSet(-1,"real"); S.clearBalls(); S.setPose(-30,-30,0);
  S.LAB.cmd=()=>({f:1,r:0,turn:0}); let vmax=0, nan=false; for(let i=0;i<240;i++){ S.advance(1/120,1/120); const v=S.botBody.velocity, s=Math.hypot(v.x,v.z); if(!isFinite(s)) nan=true; vmax=Math.max(vmax,s); }
  S.LAB.cmd=null; const gar=S.realGarHTML(); return {vmax,nan,cap:S.bldCapMe(),rej:S.REAL.rej.length,gar:/ערכים שלא התקבלו מהקובץ/.test(gar)&&/wheel_d_mm/.test(gar),bad:/NaN|undefined|Infinity/.test(gar)}; },[V.neg,G]);
ok(drv.vmax>0.5&&drv.vmax<4.5&&!drv.nan&&drv.cap===4,'קובץ עם ערכים שליליים: הרובוט נוסע ('+drv.vmax.toFixed(2)+' מ׳/ש׳), קיבולת 4');
ok(drv.gar&&!drv.bad&&drv.rej>0,'במוסך: ״ערכים שלא התקבלו מהקובץ״ עם המפתחות');

// 2. intake_reach_mm — עד 2″ (המגע עד 1.5″ מהפגוש); 2000 — רחוק מהטווח, מהגאומטריה
const reach=await page.evaluate(([D])=>{ const S=__sim, f=v=>{ const d=JSON.parse(JSON.stringify(D)); d.sim.intake_reach_mm=v; const r=S.realDerive(d); return {R:r.over.intakeR,reach:r.info.reach,rej:r.rej.map(x=>x.why).join()}; };
  return {a:f(2000),b:f(80),c:f(30),d:f(0),geo:f(null)}; },[D]);
ok(reach.a.reach<=1.5&&reach.a.R<=2&&reach.a.rej==="range"&&reach.a.R===reach.geo.R,'intake_reach_mm=2000 — לא נלקח, המגע מהגאומטריה ('+reach.a.reach+'″)');
ok(reach.b.reach===1.5&&reach.b.R===2&&reach.b.rej==="clamp",'80 מ״מ — נחתך ל־2″ (מגע 1.5″)');
ok(Math.abs(reach.c.reach-0.68)<0.01&&reach.c.rej===""&&reach.d.reach===0&&reach.d.rej==="",'30 מ״מ — כמו שכתוב; 0 מותר');

// 3. מצלמה עם פחות משלוש קואורדינטות, ורמפה שההמתנה וההורדה שלה כמעט באותה זווית
const cam=await page.evaluate(([D])=>{ const S=__sim, a=JSON.parse(JSON.stringify(D)); a.sim.camera_pos_mm=[1,2];
  const b=JSON.parse(JSON.stringify(D)); delete b.sim.camera_pos_mm; b.parts.find(p=>p.type==="cam").pos=[92];
  const c=JSON.parse(JSON.stringify(D)); c.sim.ramp_stow_deg=5; c.sim.ramp_deploy_deg=0;
  const ra=S.realDerive(a), rb=S.realDerive(b), rc=S.realDerive(c), fin=o=>Object.keys(o).filter(k=>!isFinite(o[k]));
  return {nanA:fin(ra.over),nanB:fin(rb.over),camA:ra.rej.some(x=>x.key==="camera_pos_mm"),camH:ra.over.camH,ramp:rc.ramp,fm:rc.flowerMode,same:rc.rej.some(x=>x.why==="same")}; },[D]);
ok(!cam.nanA.length&&!cam.nanB.length&&cam.camA&&cam.camH>0,'camera_pos_mm עם שני מספרים / חלק מצלמה בלי שלוש קואורדינטות — בלי NaN ('+cam.nanA.concat(cam.nanB).join(",")+')');
ok(cam.ramp===null&&cam.fm==="none"&&cam.same,'המתנה 5° והורדה 0° — כאילו אין רמפה, עם אזהרה');

// 4. איסוף מאחור (intake_side "back")
const back=await page.evaluate(async([D,g])=>{ const S=__sim, d=JSON.parse(JSON.stringify(D)); d.sim.intake_side="back";
  d.parts.find(p=>p.type==="roller").pos[0]=-200;
  await S.realLoadTest(d,__b64(g)); S.bldSet(-1,"real"); const mo=S.bldMouths(), o={s:mo.map(m=>m.s),side:S.REAL.B.side};
  const run=(dir)=>{ S.clearBalls(); S.setClip([]); S.setPose(-30,-30,0); S.botBody.velocity.set(0,0,0);
    const P=S.P, bo=S.REAL.boxOff[0]/25.4, bump=P.botL/2+dir*bo, z=-30+dir*(bump+1.4+0.25);
    S.addBall("pollen",-30,1.4,z); S.setIntake(true); S.advance(2,1/120); S.setIntake(false); return S.clip.length+S.REAL.throat.length; };
  o.behind=run(-1); o.front=run(1); S.clearBalls(); S.setClip([]); return o; },[D,G]);
ok(back.s.join()==="-1"&&back.side===-1,'intake_side "back" — הפתח מאחור ('+back.s+')');
ok(back.behind===1&&back.front===0,'כדור מאחור נאסף, כדור מלפנים לא ('+back.behind+'/'+back.front+')');

// 5. מודל בלי צמתים שמתאימים לחלקים — החלקים הפשוטים נשארים, עם הודעה; מודל תקין — ההודעה נעלמת
const Gx=fakeGlb(Object.assign(cp(D),{parts:D.parts.map(p=>Object.assign({},p,{type:"zz"+p.type}))})).toString('base64');
const mis=await page.evaluate(async([d,gx,g])=>{ const S=__sim, R=S.REAL; await S.realLoadTest(d,__b64(gx)); S.bldSet(-1,"real");
  let vis=0; R.holder&&R.holder.traverseVisible(o=>{ if(o.isMesh) vis++; }); const o={glb:!!R.glb,prim:R.prim&&R.prim.visible,vis,err:R.err,gar:/לא מתאים לקובץ/.test(S.realGarHTML())};
  S.qualSet("high"); o.primHigh=R.prim.visible; await S.realLoadTest(d,__b64(g)); S.bldSet(-1,"real"); o.err2=R.err; o.glb2=!!R.glb; return o; },[D,Gx,G]);
ok(!mis.glb&&mis.prim&&mis.primHigh&&mis.vis>0&&/לא מתאים לקובץ/.test(mis.err)&&mis.gar,'מודל שלא מתאים לקובץ — רואים את החלקים הפשוטים, עם הודעה ('+mis.vis+' רשתות)');
ok(mis.err2===""&&mis.glb2,'מודל מתאים אחר כך — ההודעה נעלמת והמודל חוזר');

// 6. קובץ חדש / מחיקה באמצע מאץ׳ — מחכים לסוף המאץ׳ (bldBusy)
const D2=fakeRobotFull({version:6}); D2.sim.capacity=1; D2.sim.wheel_d_mm=60;
const G2=fakeGlb(D2).toString('base64');
const mm=await page.evaluate(async([d1,g1,d2,g2])=>{ const S=__sim; await S.realLoadTest(d1,__b64(g1)); S.bldSet(-1,"real");
  S.MT.cd=0; S.matchStart(); S.advance(0.5,1/120); const o={on:S.MATCH.on,cap0:S.bldCapMe(),wd0:S.P.driveWD};
  await S.realLoadTest(d2,__b64(g2)); o.cap1=S.bldCapMe(); o.wd1=S.P.driveWD; o.pend=!!S.REAL.pend; o.ver1=S.REAL.ver;
  const im0=S.REAL.info.im; S.realOptSet("im",1150); o.optBlocked=S.REAL.info.im===im0;
  S.matchStop(); S.advance(0.1,1/120); o.cap2=S.bldCapMe(); o.wd2=S.P.driveWD; o.pend2=!!S.REAL.pend; o.ver2=S.REAL.ver;
  S.matchStart(); S.advance(0.3,1/120); await S.realLoadTest(null,null); o.me3=S.BLD.sel.me; o.has3=!!S.REAL.B; o.pend3=!!S.REAL.pend;
  S.matchStop(); S.advance(0.1,1/120); o.me4=S.BLD.sel.me; o.has4=!!S.REAL.B;
  return o; },[D,G,D2,G2]);
ok(mm.on&&mm.cap1===mm.cap0&&mm.wd1===mm.wd0&&mm.pend&&mm.ver1===5,'קובץ חדש באמצע מאץ׳ — הרובוט לא משתנה, הקובץ מחכה ('+mm.cap0+'→'+mm.cap1+')');
ok(mm.optBlocked,'בחירת מנוע במוסך באמצע מאץ׳ — לא מוחלת');
ok(mm.cap2===1&&mm.wd2===60&&!mm.pend2&&mm.ver2===6,'בסוף המאץ׳ — הקובץ החדש מוחל ('+mm.cap2+', '+mm.wd2+' מ״מ)');
ok(mm.me3==="real"&&mm.has3&&mm.pend3,'מחיקה באמצע מאץ׳ — הרובוט נשאר עד הסוף');
ok(mm.me4==="classic"&&!mm.has4,'בסוף המאץ׳ — הרובוט נמחק וחוזרים לקלאסי');

// 7. קובץ שהגזירה נכשלת עליו — בסנכרון הבא לא מפענחים שוב את אותה גרסה
const bad=await page.evaluate(async([d,g])=>{ const S=__sim, bd=JSON.parse(JSON.stringify(d)); bd.parts.unshift(null);
  const APP=S.APP, keepApp=window.bbApp, keepOn=APP.on, L=THREE.GLTFLoader.prototype, p0=L.parse; let parses=0, ver=7;
  L.parse=function(...a){ parses++; return p0.apply(this,a); };
  window.bbApp=Object.assign({},keepApp||{},{teamRobot:async()=>({ok:true,data:bd,ver,at:"t"+ver,glb:__b64(g)})}); APP.on=true;
  const o={};
  try{ await S.realBoot(); o.p1=parses; o.B1=!!S.REAL.B; o.err=S.REAL.err; await S.realBoot(); await S.realBoot(); o.p2=parses;
    ver=8; await S.realBoot(); o.p3=parses; }
  finally{ L.parse=p0; APP.on=keepOn; if(keepApp) window.bbApp=keepApp; else delete window.bbApp; }
  return o; },[D,G]);
ok(bad.p1===1&&!bad.B1&&/לא תקין/.test(bad.err),'קובץ שנכשל — הודעה, בלי רובוט');
ok(bad.p2===1&&bad.p3===2,'אותה גרסה שנכשלה לא מפוענחת שוב בכל סנכרון ('+bad.p2+'), גרסה חדשה כן ('+bad.p3+')');

// 8. הבחירה במוסך נשמרת כמקום ברשימה; הפורמט הישן (סל״ד) מומר
await load(D);
const opt=await page.evaluate(async([d,g])=>{ const S=__sim, R=S.REAL, o={};
  S.realOptSet("tm",1150); o.saved=localStorage.getItem("bbReal1");
  localStorage.setItem("bbReal1",JSON.stringify({im:1150,tm:312})); Object.assign(R.opt,{im:1150,tm:312,ii:null,ti:null,old:true});
  await S.realLoadTest(d,__b64(g)); o.im=R.info.im; o.tm=R.info.tm; o.mig=localStorage.getItem("bbReal1");
  /* אחרי טעינה מחדש של הדף: רק המקום ברשימה */
  Object.assign(R.opt,{im:0,tm:0,ii:1,ti:0,old:false}); await S.realLoadTest(d,__b64(g)); o.im2=R.info.im; o.tm2=R.info.tm;
  localStorage.removeItem("bbReal1"); Object.assign(R.opt,{im:0,tm:0,ii:null,ti:null,old:false}); return o; },[D,G]);
ok(/^\{"ii":\d,"ti":1\}$/.test(opt.saved)&&!/1150|312|435/.test(opt.saved),'הבחירה נשמרת כמקום ברשימה ('+opt.saved+')');
ok(opt.im===1150&&opt.tm===312&&opt.mig==='{"ii":1,"ti":0}','פורמט ישן (סל״ד) — נקרא ומומר ('+opt.mig+')');
ok(opt.im2===1150&&opt.tm2===312,'מקום ברשימה → המנוע הנכון');

// 9. במשחק משותף — הודעה במוסך שהרובוט של הקבוצה לא נשלח
const net=await page.evaluate(()=>{ const S=__sim, N=S.NET, m0=N.mode; const a=/רובוט כללי/.test(S.realGarHTML()); N.mode="host"; const b=/רובוט כללי — הרובוט של הקבוצה לא נשלח/.test(S.realGarHTML()); N.mode=m0; return {a,b}; });
ok(!net.a&&net.b,'במשחק משותף — ״שאר השחקנים רואים רובוט כללי״ (רק כשמארחים או מצטרפים)');

// 10. התרגום: ההודעות החדשות באנגלית
await page.evaluate(()=>{ __sim.setLang("en"); }).catch(()=>{});
await page.waitForTimeout(2500);
await page.waitForFunction(()=>window.__sim&&window.__sim.botBody&&window.__sim.BOTS.length,null,{timeout:60000});
await page.evaluate(()=>{ window.__b64=g=>Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer; });
await load(D);
const en=await page.evaluate(()=>{ const S=__sim, N=S.NET, m0=N.mode; N.mode="host"; S.REAL.rej=[{key:"wheel_d_mm",fileValue:-5,used:null,why:"le0"},{key:"exit_deg",fileValue:95,used:85,why:"clamp"}];
  S.REAL.err="המודל לא מתאים לקובץ הנתונים — רואים את החלקים הפשוטים";
  const g=S.realGarHTML().replace(/<[^>]+>/g," "); N.mode=m0; S.REAL.rej=[]; S.REAL.err=""; return {lang:document.documentElement.lang,heb:g.match(/[\u0590-\u05FF][^<>]{0,30}/g)||[]}; });
ok(en.lang==='en'&&!en.heb.length,'באנגלית — בלי עברית בחלונית הרובוט במוסך ('+en.heb.slice(0,3).join(" | ")+')');

// v84: כפתור ״רמפת הפרח״ במיפוי השלט — הנהג מוריד ומרים; בלי לחיצה — אוטומטית
const rp=await page.evaluate(async([d,g])=>{ const S=__sim, R=S.REAL; await S.realLoadTest(d,__b64(g)); S.bldSet(-1,"real"); S.clearBalls(); S.setPose(-30,-30,0); S.setIntake(false);
  const A=S.PADACT.ramp, o={has:!!A&&A.kind==="bool", auto:R.rampCmd==null};
  A.set(true); S.advance(1.2,1/120); o.down=S.realRampDown(); o.get=A.get();
  A.set(false); S.advance(1.2,1/120); o.up=!S.realRampDown(); R.rampCmd=null; return o; },[D,G]);
ok(rp.has&&rp.auto&&rp.down&&rp.get&&rp.up,'כפתור רמפת הפרח: למטה בלחיצה, למעלה בלחיצה שנייה, ואוטומטית בלי לחיצה ('+JSON.stringify(rp)+')');

// v84: לוח הכיול — ערך בכיול גובר על הקובץ, תצוגה מקדימה בזיכרון, ושום ערך לא נכתב למחשב
const cal=await page.evaluate(async([d,g])=>{ const S=__sim, R=S.REAL; await S.realLoadTest(d,__b64(g)); S.bldSet(-1,"real");
  const o={f0:S.P.feedTime}; const ls0=JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]));
  S.calOpen(); const box=document.getElementById("calBox"); o.open=!!box&&!box.hidden&&/כיול הרובוט|calibration/i.test(box.textContent)&&box.querySelectorAll("[data-calk]").length>=10;
  const inp=box.querySelector('[data-calk="feed_s"]'); inp.value="0.777"; inp.dispatchEvent(new Event("change",{bubbles:true}));
  o.prev=S.P.feedTime; o.saveBtn=!!box.querySelector('[data-cal="save"]');
  box.querySelector('[data-cal="undo"]').click(); o.undo=S.P.feedTime;
  R.data=Object.assign({},R.data,{cal:{feed_s:0.555,ramp_time_s:0.9,bogus:5}}); const m=S.realCalMerge(R.data);
  o.src=/measured/.test(m.sim_src.feed_s)&&!("bogus" in m.sim); const dd=S.realDerive(R.data); o.saved=dd.over.feedTime; o.rampT=dd.ramp&&dd.ramp.t;
  const ls1=JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])); o.ls=ls0===ls1&&!/0\.777|0\.555/.test(ls1);
  box.querySelector('[data-cal="close"]').click(); return o; },[D,G]);
ok(cal.open&&!cal.saveBtn,'לוח הכיול נפתח עם השדות (ובדפדפן אין כפתור שמירה — רק הבעלים באפליקציה)');
ok(Math.abs(cal.prev-0.777)<1e-6&&Math.abs(cal.undo-cal.f0)<1e-6,'שינוי בלוח נראה מיד, ו״בטל שינויים״ מחזיר ('+cal.f0+' → '+cal.prev+' → '+cal.undo+')');
ok(Math.abs(cal.saved-0.555)<1e-6&&Math.abs(cal.rampT-0.9)<1e-6&&cal.src,'כיול שמור גובר על הקובץ ונחשב נמדד; שדה לא מוכר נזרק');
ok(cal.ls,'שום ערך של הכיול לא נכתב לאחסון המקומי');

ok(!realErrs(errs).length,'אין שגיאות בדף ('+realErrs(errs).slice(0,3).join(' | ')+')');
await browser.close(); done('v86_robust');
