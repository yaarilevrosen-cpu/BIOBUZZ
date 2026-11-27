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
/* v84: תקרה null = הפיזיקה מגבילה — התקרה בתוכנה פי 1.15 מהמהירות החופשית (312 סל״ד, 104 מ״מ → 1.70 מ׳/ש׳), והסיבוב לפי מרכזי הגלגלים */
ok(near(r.P.speed,1.95,0.011)&&r.P.speed>before.speed*0+1.9,'null בתקרת המהירות = מעל מה שהשלדה יכולה ('+r.P.speed+')');
ok(Math.abs(r.P.turn-350)<=2,'null בקצב הסיבוב = מעל הגבול הפיזיקלי של זרועות הגלגלים ('+r.P.turn+'°/ש׳)');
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
ok(drv.wheel&&near(drv.wheel.c[0],10,0.01)&&near(drv.wheel.c[1],0,0.01)&&near(drv.wheel.ly,0.15,1e-4)&&near(drv.wheel.lx,0.17,1e-4),'מרכזי הגלגלים מהגלילים של מערכת ההנעה ('+JSON.stringify(drv.wheel)+')');
ok(near(drv.shift[0],-10,0.01)&&near(drv.shift[1],0,0.01),'REAL.shift = מרכז הגלגלים — הרובוט מסתובב סביבו ('+drv.shift+')');
ok(near(drv.off[1],drv.boxOff[0]/1000,1e-6)&&near(drv.off[0],-drv.boxOff[1]/1000,1e-6)&&Math.abs(drv.boxOff[0])>1,'תיבת ההתנגשות זזה כדי לכסות את הרובוט ('+drv.boxOff.map(v=>v.toFixed(1))+' מ״מ)');
ok(drv.nm===2.4&&drv.rpm===312,'בתחרות — המנוע מהקובץ נשאר ('+drv.rpm+', '+drv.nm+' N·m), לא מהקטלוג');
ok(drv.battR===0.09&&drv.battV===13.5,'סוללה: 0.09 אוהם, והמתח מהקובץ נשאר גם בתחרות ('+drv.battV+')');
const vf=312/60*2*Math.PI*0.052, gT=drv.mu*9.81/Math.SQRT2;
ok(drv.fwd.top<vf*13.5/12*0.95&&drv.fwd.top>vf*0.85,'מהירות מרבית קדימה עם הפסדים, מתחת למהירות החופשית ('+drv.fwd.top.toFixed(2)+' מול '+vf.toFixed(2)+')');
ok(near(drv.fwd.top,drv.vTop,0.03),'המהירות שבלוח השלדה = מה שנמדד ('+drv.vTop.toFixed(2)+')');
ok(near(drv.str.top/drv.fwd.top,drv.se,0.03),'סטרייף: גם המהירות המרבית יורדת פי נצילות הסטרייף ('+(drv.str.top/drv.fwd.top).toFixed(2)+')');
const aB=drv.fwd.v0*drv.fwd.v0/(2*drv.fwd.d);
ok(aB<=gT*1.08&&aB>gT*0.7,'בלימה: לא יותר מהאחיזה μg/√2 ('+aB.toFixed(2)+' מול '+gT.toFixed(2)+' מ׳/ש׳²)');
ok(near(drv.wallF,gT*drv.m,gT*drv.m*0.03)&&drv.wallV<0.1,'דחיפה בקיר: הגלגלים עומדים, הכוח = μmg/√2 ('+drv.wallF.toFixed(1)+' ניוטון)');
ok(near(drv.wMax,drv.vTop/0.32*180/Math.PI,2),'סיבוב מרבי לפי זרועות הגלגלים ('+drv.wMax.toFixed(0)+'°/ש׳)');
// v84: מרכזי גלגלים מפורשים בקובץ (drive.wheel_centers_mm) גוברים על הגלילים
const wc=await page.evaluate(async([d,g])=>{ const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  d.drive.wheel_centers_mm={x:[-150,130],z:[-160,160]}; await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); return __sim.REAL.wheel; },[fakeRobotFull(),G]);
ok(wc&&near(wc.c[0],-10,0.01)&&near(wc.ly,0.14,1e-4)&&near(wc.lx,0.16,1e-4),'מרכזי גלגלים מהקובץ ('+JSON.stringify(wc)+')');

ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v83_real');
