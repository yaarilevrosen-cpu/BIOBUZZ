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
ok(r.P.freeRpm===5800&&r.P.stallNm===0.2&&r.P.nMot===2,'מנועי הירי מהקובץ');
const I=r.P.flyMass*2*Math.pow(r.P.wheelD/2000,2)*r.P.flyK;
ok(near(r.P.flyMass,0.4,0.001)&&near(I,0.0006,0.00002),'מה שמסתובב בירי: המסה וה־I של הקובץ ('+r.P.flyMass+', I='+I.toFixed(5)+')');
ok(near(r.P.intakeH,3.74)&&near(r.P.intakeGap,3.15)&&near(r.hw,3.94),'איסוף: גובה, פער גרון ורוחב מהקובץ');
ok(r.cap===3,'קיבולת מהקובץ (3)');
ok(r.P.driveRpm===312&&r.P.driveNm===2.4&&r.P.driveAmp===9.2&&r.P.nDrive===4&&r.P.driveWD===104,'הנעה: מנוע, מומנט, זרם, מספר מנועים וגלגל');
ok(r.P.battV===13.5,'מתח סוללה מהקובץ');
ok(r.P.camFov===40&&r.P.camPx===800&&r.P.camPitch===50&&near(r.P.camH,10,0.01),'מצלמה: שדה ראייה, רזולוציה, זווית וגובה');
ok(near(r.P.botMass,10.8,0.01),'משקל מ־mass_kg (עדיף על המשוער)');
ok(r.P.speed===before.speed&&r.P.turn===before.turn,'null בקובץ = לא נוגעים (תקרת מהירות וקצב סיבוב נשארים) ('+[r.P.speed,before.speed,r.P.turn,before.turn]+')');
ok(r.info.IM.join()==="435,1150"&&r.info.TM.join()==="312,1150"&&r.info.im===435&&r.info.tm===312,'אפשרויות מנועים: ברירת מחדל 435/1150, או מהקובץ');
ok(near(r.info.beltMm,150,0.01),'רצועה: 30 שיניים × HTD5 = 150 מ״מ לסיבוב');
ok(r.ramp&&r.ramp.t===0.4&&r.ramp.stow===120&&r.piv===2&&r.ang===120,'רמפת הפרח: זמן וזוויות מהקובץ, במצב המתנה בהתחלה, בשני המודלים');

// 435 מול 1150
const cmp=await page.evaluate(()=>{ const P=__sim.P, o={a:{F:P.intakeF,feed:P.feedTime}};
  __sim.realOptSet("im",1150); __sim.realOptSet("tm",1150); o.b={F:P.intakeF,feed:P.feedTime};
  o.saved=localStorage.getItem("bbReal1"); __sim.realOptSet("im",999); o.bad=__sim.REAL.opt.im; return o; });
ok(cmp.b.F>cmp.a.F*1.8&&cmp.b.feed<cmp.a.feed,'1150 מושך חזק יותר ומזין מהר יותר ('+cmp.a.F+'→'+cmp.b.F+', '+cmp.a.feed+'→'+cmp.b.feed+')');
ok(/"im":1150/.test(cmp.saved)&&!/part|apollo/.test(cmp.saved),'רק הבחירה נשמרת');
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
ok(priv.lsEqBase&&priv.memAngle===66,'בפרמטרים השמורים — ערכי המעבדה; בזיכרון — של הרובוט');
ok(priv.red===null,'תכן A מהרובוט האמיתי לא נשמר');

// רמפת הפרח: יורדת מול פרח עם איסוף פועל, עולה כשמתרחקים
const ramp=await page.evaluate(async()=>{ const S=__sim, f=S.flowers[0], out={};
  const L=Math.hypot(f.x,f.z)||1, ux=-f.x/L, uz=-f.z/L, back=S.P.botL/2+1.2+2.5;
  const go=()=>{ S.setPose(f.x+ux*back, f.z+uz*back, Math.atan2(-ux,-uz)*180/Math.PI); S.setClip([]); };
  go(); out.ahead=!!S.realFlowerAhead();
  /* רמפה איטית מאוד: בזמן שהיא עוד לא למטה — לא נאסף שום כדור מהפרח */
  const t0=S.REAL.ramp.t; S.REAL.ramp.t=3; S.setIntake(true); S.advance(0.4); out.slowAng=S.REAL.rampAng; out.slowMag=S.bot.mag;
  S.setIntake(false); S.REAL.ramp.t=t0; S.advance(1.5); go();
  S.setIntake(true); S.advance(0.5); out.down=S.REAL.rampAng; out.isDown=S.realRampDown(); out.mag=S.bot.mag;
  S.setIntake(false); S.advance(1.0); out.up=S.REAL.rampAng; return out; });
ok(ramp.ahead,'החרטום מול פרח');
ok(ramp.slowAng>8&&ramp.slowMag===0,'הרמפה עוד לא למטה — לא אוספים מהפרח ('+ramp.slowAng.toFixed(0)+'°, '+ramp.slowMag+' כדורים)');
ok(ramp.isDown&&ramp.down<=8,'איסוף פועל מול פרח: הרמפה למטה ('+ramp.down.toFixed(1)+'°)');
ok(ramp.mag>=1,'עם הרמפה למטה הפולן מתגלגל אל האיסוף ('+ramp.mag+' כדורים בחצי שנייה)');
ok(ramp.up>=119,'איסוף כבוי: הרמפה חוזרת למצב המתנה ('+ramp.up.toFixed(1)+'°)');

// חיווי מצלמה
const cam=await page.evaluate(async()=>{ __sim.uiSetMode('play'); await new Promise(r=>setTimeout(r,800)); const el=document.getElementById("realCam"); return {hidden:el.hidden,t:el.textContent,c:el.className}; });
ok(!cam.hidden&&/📷/.test(cam.t)&&/ok|no/.test(cam.c),'חיווי המצלמה מוצג במשחק ('+cam.t+')');

ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v83_real');
