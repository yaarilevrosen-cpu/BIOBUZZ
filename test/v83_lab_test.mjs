// v83: מעבדת ההחלטות — השוואה עם זרעים זוגיים, א׳ מול א׳ = 0 בדיוק, מכפילים מהבסיס, קבוע במודל, כישלון מצונזר,
// מבחן סימן להצלחה, עולם לא ודאי, רגישות שבודקת היפוך החלטה, שום דבר לא נשמר, החלפת רובוט באמצע והקלטה.
// רובוט דמיוני בלבד (v83_fixture.mjs).
import {open,ok,done,realErrs} from './h.mjs';
import {fakeGlb} from './v82_fixture.mjs';
import {fakeRobotFull} from './v83_fixture.mjs';
const {browser,page,errs}=await open();
page.setDefaultTimeout(0);
await page.waitForTimeout(600);
const D=fakeRobotFull(), G=fakeGlb(D).toString('base64');
const load=()=>page.evaluate(async([d,g])=>{ const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer; await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); },[D,G]);
await page.evaluate(()=>localStorage.removeItem("bbReal1")); await load();
/* מצב התחלה מוגדר: נעילת הכיוון כבויה (כדי ש־P יחזור בדיוק), ושמירת הפרמטרים שכבר ממתינה — נגמרת לפני התמונה */
await page.evaluate(()=>{ __sim.lock=false; }); await page.waitForTimeout(900);
const snap=()=>page.evaluate(()=>{ const S=__sim, ls={}; for(const k of Object.keys(localStorage).sort()) ls[k]=localStorage.getItem(k);
  return {ls:JSON.stringify(ls), P:JSON.stringify(Object.keys(S.P).sort().map(k=>[k,S.P[k]])), opt:JSON.stringify(S.REAL.opt), lock:S.lock, aim:S.aim, intake:S.intake,
    base:JSON.stringify(S.BLD&&S.BLD.base), mu:S.P.muWheel, slip:S.P.slip}; });
const s0=await snap();

// 1. פותחים מהמוסך
const ui=await page.evaluate(()=>{ const h=__sim.realGarHTML(); return {btn:/data-lab="open"/.test(h)}; });
ok(ui.btn,'כפתור המעבדה במוסך של הרובוט האמיתי');
const op=await page.evaluate(()=>{ __sim.labOpen(); const b=document.getElementById("labBox"); return {shown:b&&!b.hidden, t:b.textContent}; });
ok(op.shown&&/מעבדת החלטות/.test(op.t)&&/מאיפה המספרים/.test(op.t)&&/עולם לא ודאי/.test(op.t),'המעבדה נפתחת, עם מקורות המספרים ועולם לא ודאי');
ok(!/mass_kg|wheel_d_mm|intake_gap_mm/.test(op.t.replace(/שמות השדות בקובץ:[^\n]*/g,'')),'המקורות בשמות עבריים — בלי שמות שדות באנגלית בתוך המשפט');

// 2. אותו זרע = אותה תוצאה (דטרמיניזם), זרע אחר = פיזור; הנסיעה בעולם קבוע לא תלויה בזרע
const det=await page.evaluate(async()=>{ const L=__sim.LAB; L.sc={floor:true,floorSlow:false,flower:true,volley:true,sprint:true,auto:false};
  /* כמו במעבדה עצמה: הדגל של ריצה (בלי רענון לוחות לפי שעון הקיר) וריצת חימום שנזרקת */
  const run=async seed=>{ __sim.GEN.running=true; L.running=true; try{ return await __sim.labSeed(seed,()=>{}); } finally{ L.running=false; __sim.GEN.running=false; } };
  await run(4);
  const a=await run(5), b=await run(5), c=await run(6); return {a,b,c,feed:__sim.P.feedTime}; });
ok(det.a.floorN!=null&&det.a.flowerT!=null&&det.a.volleyT!=null&&det.a.sprintT!=null&&det.a.cycleT!=null,'כל התרחישים מחזירים מדדים ('+JSON.stringify(det.a)+')');
ok(JSON.stringify(det.a)===JSON.stringify(det.b),'אותו זרע — בדיוק אותה תוצאה');
ok(det.a.sprintT===det.c.sprintT,'נסיעה בעולם קבוע — אותו זמן בכל זרע (דטרמיניסטית, רצה פעם אחת לכל הגדרה)');
ok(det.a.sprintT>0.5&&det.a.sprintT<5,'נסיעה של 6 רגל בזמן סביר ('+det.a.sprintT+')');
ok(det.a.floorN>=1,'איסוף מהרצפה אוסף ('+det.a.floorN+')');
ok(det.a.flowerT!=null&&det.a.flowerT<8,'איסוף מהפרח מצליח לפני הזמן המרבי ('+det.a.flowerT+')');
ok(det.a.hits>=0&&det.a.volleyT>=0&&det.a.spinT>0,'מטח: זמן עלייה, זמן מטח ופגיעות ('+det.a.spinT+', '+det.a.volleyT+', '+det.a.hits+')');
ok(det.a.gapMin==null||det.a.gapMin>=det.feed-1e-6,'מטח: הפער הקצר בין יריות לא קצר מזמן ההזנה ('+det.a.gapMin+' ≥ '+det.feed+')');
ok(det.a.volleyT>=(det.a.shotsN-1)*det.feed-1e-6,'מטח: לפחות (n−1)·זמן ההזנה ('+det.a.volleyT+' ≥ '+(det.a.shotsN-1)+'·'+det.feed+')');
ok(det.a.floorFail===0||det.a.floorT===9,'כישלון באיסוף מהרצפה — הזמן מצונזר ל־9 שנ׳ ('+det.a.floorT+')');

// 3. סטטיסטיקה: רווח סמך, קבוע במודל, מבחן סימן
const st=await page.evaluate(()=>{ const P=__sim.labPair, V=__sim.labVerdict, Sg=__sim.labSign, SV=__sim.labSignVerdict;
  const same=P([1,2,3,4],[1.01,1.99,3.02,3.98]), diff=P([1,1.1,0.9,1.05],[0.5,0.62,0.41,0.55]), fx=P([1,2,3],[1.5,2.5,3.5]), z=P([1,2,3],[1,2,3]);
  const s4=Sg([0,0,0,0],[1,1,1,1]), s6=Sg([0,0,0,0,0,0],[1,1,1,1,1,1]), s0=Sg([1,0,1],[1,0,1]);
  return {same, diff, vs:V("floorT",same).t, vd:V("floorT",diff).t, vh:V("hits",diff).t, t9:__sim.labTcrit(9), fx, vfx:V("sprintT",fx), vz:V("sprintT",z).t,
    s4, s6, v4:SV(s4).t, v6:SV(s6).t, v0:SV(s0).t}; });
ok(st.same.lo<0&&st.same.hi>0&&st.vs==="בתוך הרעש",'הפרש קטן מהפיזור — ״בתוך הרעש״');
ok(st.diff.hi<0&&st.vd==="ב׳ עדיף"&&st.vh==="א׳ עדיף",'הפרש ברור — הכיוון לפי המדד (זמן: פחות עדיף, פגיעות: יותר)');
ok(Math.abs(st.t9-2.26)<0.01,'t של סטודנט ל־9 דרגות חופש');
ok(st.fx.sd===0&&st.vfx.t==="קבוע במודל: שונה ב־0.50 שנ׳"&&st.vfx.c==="bad"&&st.vz==="קבוע במודל: זהה",'פיזור 0 — ״קבוע במודל״ בלי רווח סמך ('+st.vfx.t+' / '+st.vz+')');
ok(st.s4.b===4&&st.s4.c===0&&Math.abs(st.s4.p-0.125)<1e-9&&st.v4==="בתוך הרעש",'הצלחה: 4 מול 0 זוגות — מבחן סימן, עוד לא מובהק ('+st.s4.p+')');
ok(Math.abs(st.s6.p-0.03125)<1e-9&&st.v6==="ב׳ עדיף"&&st.v0==="זהה בכל הזוגות",'הצלחה: 6 מול 0 — ב׳ עדיף; בלי זוגות שונים — זהה');

// 4. א׳ מול א׳ בעולם לא ודאי — כל הפרש בזוג הוא 0 בדיוק (שום מצב לא עובר בין ריצות, גם בסדר מתחלף)
const aa=await page.evaluate(async()=>{ const L=__sim.LAB; L.n=2; L.uw=true; L.sc={floor:true,floorSlow:true,flower:true,volley:true,sprint:true,auto:false};
  L.A={im:435,tm:312}; L.B={im:435,tm:312}; const t0=performance.now(); const r=await __sim.labCompare();
  const bad=[]; for(const k in r.A[0]) for(let i=0;i<r.N;i++) if(r.A[i][k]!==r.B[i][k]) bad.push(k+"#"+i+":"+r.A[i][k]+"≠"+r.B[i][k]);
  __sim.labUI(); return {bad, ms:performance.now()-t0, keys:Object.keys(r.A[0]).length, W:r.W, html:document.getElementById("labBox").textContent, A:r.A}; });
ok(aa.keys>10&&aa.bad.length===0,'א׳ מול א׳: כל ההפרשים 0 בדיוק ('+aa.keys+' מדדים, '+Math.round(aa.ms)+' מ״ש'+(aa.bad.length?' · '+aa.bad.slice(0,4).join(' '):'')+')');
ok(aa.W[0].battV>=12.4&&aa.W[0].battV<=13.8&&aa.W[0].vD>=30&&aa.W[0].vD<=60&&aa.W[0].battV!==aa.W[1].battV,'עולם לא ודאי: סוללה 12.4–13.8 ומרחק 30–60, משתנה בין זרעים');
ok(/קבוע במודל: זהה/.test(aa.html)&&/המדד הראשי/.test(aa.html)&&aa.html.indexOf("המדד הראשי")<aa.html.indexOf("מדדים משניים"),'א׳ מול א׳ מוצג ״קבוע במודל: זהה״, והמדד הראשי ראשון');

// 5. השוואה אמיתית: 435 מול 1150 באיסוף. בזרע השני א׳ רץ אחרי ב׳ (החלפת הגדרה) — ועדיין זהה לא׳ של א׳ מול א׳
const cmp=await page.evaluate(async()=>{ const L=__sim.LAB; L.n=2; L.uw=true; L.A={im:435,tm:312}; L.B={im:1150,tm:312}; L.trace=[];
  const t0=performance.now(); const r=await __sim.labCompare(); const tr=L.trace; L.trace=null; __sim.labUI();
  return {ok:!!r, nA:r&&r.A.length, nB:r&&r.B.length, A:r&&r.A, B:r&&r.B, ms:performance.now()-t0, html:document.getElementById("labBox").textContent,
    order:tr.filter(x=>x.id==="floor").map(x=>x.cfg), run:L.running, gen:__sim.GEN.running}; });
ok(cmp.ok&&cmp.nA===2&&cmp.nB===2,'השוואה: 2 ריצות לכל הגדרה ('+Math.round(cmp.ms)+' מ״ש)');
ok(JSON.stringify(cmp.order)===JSON.stringify(["435/312","1150/312","1150/312","435/312"]),'הסדר מתחלף: א׳ ב׳, ב׳ א׳ ('+cmp.order.join(' ')+')');
ok(JSON.stringify(cmp.A)===JSON.stringify(aa.A),'א׳ אחרי החלפת הגדרה — בדיוק כמו בא׳ מול א׳ (בלי דליפה של מצב או של כיוונון)');
ok(/תוצאות/.test(cmp.html)&&/ב׳ פחות א׳/.test(cmp.html)&&/מהעולמות/.test(cmp.html)&&/זמן ריצה/.test(cmp.html),'טבלת התוצאות: הפרש, חלק העולמות וזמן הריצה');
ok(/כולל:/.test(cmp.html)&&/לא כולל:/.test(cmp.html)&&/תלוי ב:/.test(cmp.html),'המדד הראשי מפרט מה כלול ומה לא, ולכל מדד ״תלוי ב״');
ok(cmp.A.every((a,i)=>cmp.B[i].floorN>=a.floorN),'איסוף מהיר יותר (1150) לא אוסף פחות מ־435 ('+cmp.A.map(a=>a.floorN)+' / '+cmp.B.map(b=>b.floorN)+')');
ok(!cmp.run&&!cmp.gen,'בסוף — המעבדה לא רצה והסימולציה חוזרת לרוץ');
const fl=await page.evaluate(()=>{ const L=__sim.LAB, R=JSON.parse(JSON.stringify(L.res)); L.res.A.forEach(r=>{ r.floorFail=1; r.floorT=9; }); __sim.labUI();
  const t=document.getElementById("labBox").textContent; L.res=R; __sim.labUI(); return t; });
ok(/א׳ נכשל 2\/2/.test(fl),'כישלון מוצג ״א׳ נכשל 2/2״');

// 6. שום דבר לא נשמר: כל P, הנעילה, הכיוון, הבסיס של הבנייה והאחסון המקומי — בדיוק כמו בהתחלה
await page.waitForTimeout(900);
const s1=await snap();
ok(s1.opt===s0.opt,'הבחירה של המנועים במוסך לא השתנתה');
ok(s1.P===s0.P,'כל P חזר בדיוק');
ok(s1.lock===s0.lock&&s1.aim===s0.aim&&s1.intake===s0.intake,'נעילת הכיוון, הכוורת והאיסוף חזרו');
ok(s1.base===s0.base,'הבסיס של הבנייה חזר');
ok(s1.ls===s0.ls,'האחסון המקומי זהה בייט בבייט');
const leak=await page.evaluate(()=>{ const R=__sim.REAL, SO=__sim.SPECOF||{}, vals=[R.B.w,R.B.l].concat(Object.entries(R.over).filter(([k,v])=>typeof v==="number"&&!(SO[k]&&SO[k].v===v)).map(e=>e[1])).filter(v=>Math.abs(v)>0.5);
  const all=Object.keys(localStorage).map(k=>localStorage.getItem(k)).join("|"); const nums=(all.match(/-?\d+\.\d+/g)||[]).map(Number);
  return vals.filter(v=>!Number.isInteger(v)&&nums.some(n=>Math.abs(n-v)<1e-9)); });
ok(leak.length===0,'שום ערך של הרובוט האמיתי לא נכתב לאחסון המקומי ('+leak.join(",")+')');

// 7. רגישות — קיצור: שני מקדמים (אחיזה, ומקדם של המודל של הרובוט), שתי ריצות, בלי חצי סטיק.
// בכל ריצה P[k] = בסיס × מכפיל (בדיוק, לא מצטבר), ולכל מקדם גם א׳ וגם ב׳ — ״יכול להפוך את ההחלטה״
const sens=await page.evaluate(async()=>{ const S=__sim, L=S.LAB, K=S.LAB_K, keep=K.splice(0); K.push(keep.find(x=>x.k==="muWheel"),keep.find(x=>x.info==="throatMm"));
  L.uw=false; L.A={im:435,tm:312}; L.B={im:1150,tm:312}; L.trace=[];
  const t0=performance.now(); const r=await S.labSensitivity({N:2,sc:{floorSlow:false}}); const tr=L.trace; L.trace=null; K.splice(0); K.push(...keep); S.labUI();
  const ratios={}, bases={}, info={};
  for(const x of tr){ const m=x.mult&&x.mult.muWheel!=null?x.mult.muWheel:1; (ratios[m]=ratios[m]||new Set()).add(+(x.P.muWheel/x.base.muWheel).toFixed(12));
    (bases[x.cfg]=bases[x.cfg]||new Set()).add(x.base.muWheel);
    const mi=x.mult&&x.mult.throatMm!=null?x.mult.throatMm:1; (info[mi]=info[mi]||new Set()).add(+(x.info/x.binfo).toFixed(12)); }
  const cfgs=new Set(tr.map(x=>x.mult&&JSON.stringify(x.mult)+"|"+x.cfg));
  return {rows:r&&r.rows.length, keys:r&&r.rows.map(x=>x.K.k||x.K.info), flips:r&&r.rows.map(x=>x.flip), html:document.getElementById("labBox").textContent, mu:S.P.muWheel, ms:performance.now()-t0,
    ratios:Object.fromEntries(Object.entries(ratios).map(([k,v])=>[k,[...v]])), bases:Object.fromEntries(Object.entries(bases).map(([k,v])=>[k,[...v]])),
    info:Object.fromEntries(Object.entries(info).map(([k,v])=>[k,[...v]])), ncfg:cfgs.size, bv:r&&r.bv&&r.bv.t}; });
ok(sens.rows===2&&sens.flips.every(f=>typeof f==="boolean"),'רגישות: שורה לכל מקדם, עם ״יכול להפוך״ ('+sens.keys+' · '+sens.flips+' · בסיס: '+sens.bv+', '+Math.round(sens.ms)+' מ״ש)');
ok(JSON.stringify(sens.ratios)===JSON.stringify({"1":[1],"0.8":[0.8],"1.2":[1.2]}),'P[k]/בסיס = המכפיל בדיוק, בכל ריצה ('+JSON.stringify(sens.ratios)+')');
ok(Object.values(sens.bases).every(v=>v.length===1),'הבסיס לא זז בין ריצות — המכפילים לא מצטברים ('+JSON.stringify(sens.bases)+')');
ok(JSON.stringify(sens.info)===JSON.stringify({"1":[1],"0.8":[0.8],"1.2":[1.2]}),'מקדם של המודל (הדרך בגרון) — בסיס × מכפיל ('+JSON.stringify(sens.info)+')');
ok(sens.ncfg===10,'כל מקדם וכל כיוון רץ גם בא׳ וגם בב׳ ('+sens.ncfg+' צירופים)');
ok(/מה יכול להפוך את ההחלטה/.test(sens.html)&&/יכול להפוך את ההחלטה: (כן|לא)/.test(sens.html)&&/מה למדוד ברובוט/.test(sens.html),'רגישות מוצגת: היפוך ההחלטה ומה למדוד');
ok(sens.mu===JSON.parse(s0.P).find(e=>e[0]==="muWheel")[1],'אחרי הרגישות — האחיזה חזרה');
const s2=await snap();
ok(s2.P===s0.P&&s2.ls===s0.ls,'אחרי הרגישות — כל P והאחסון המקומי בדיוק כמו בהתחלה');

// 8. החלפת הרובוט באמצע ריצה: המעבדה נעצרת, הדגלים יורדים, התוצאה נמחקת, וההחלפה קורית בסוף
const sw=await page.evaluate(async()=>{ const S=__sim, L=S.LAB; L.n=4; L.uw=true; L.A={im:435,tm:312}; L.B={im:1150,tm:312}; L.res=null;
  /* בלי setTimeout: בדף ברקע הוא מואט לפעם בדקה. MessageChannel — כמו החלקים של המעבדה */
  const tick=()=>new Promise(r=>{ const c=new MessageChannel(); c.port1.onmessage=()=>r(); c.port2.postMessage(0); });
  const p=S.labCompare(); let w=0; while(!(L.running&&L.prog>0)&&w++<200000) await tick();
  const was=L.running; S.realSet(null); const mid={B:!!S.REAL.B, stop:L.stop};
  const r=await p; return {was, mid, r, run:L.running, gen:S.GEN.running, B:!!S.REAL.B, msg:L.msg, res:L.res}; });
ok(sw.was&&sw.mid.B&&sw.mid.stop,'בזמן ריצה — ההחלפה מחכה והמעבדה מתבקשת לעצור');
ok(sw.r===null&&sw.res===null&&!sw.run&&!sw.gen,'המעבדה נעצרה: אין תוצאה, ושני הדגלים ירדו');
ok(!sw.B&&/הרובוט הוחלף/.test(sw.msg),'ההחלפה קרתה בסוף, עם הודעה ('+sw.msg+')');
await load();
const rec=await page.evaluate(async()=>{ const S=__sim; S.REC.on=true; const why=S.labCan(); const r=await S.labCompare(); S.REC.on=false; return {why, r, run:S.LAB.running}; });
ok(/מקליטים/.test(rec.why)&&rec.r===false&&!rec.run,'בזמן הקלטה המעבדה לא רצה');

// 9. אנגלית — טוענים את הדף מחדש באנגלית
await page.evaluate(()=>localStorage.setItem('bbLang1','en')); await page.reload({timeout:180000}); await page.waitForFunction(()=>window.__sim&&__sim.ready!==false,null,{timeout:120000}).catch(()=>{}); await page.waitForTimeout(800);
await load();
const en=await page.evaluate(()=>{ const L=__sim.LAB; L.res={A:[{cycleT:5,floorT:9,floorFail:1,floorOk:0,sprintT:1}, {cycleT:5.2,floorT:9,floorFail:1,floorOk:0,sprintT:1}],B:[{cycleT:4,floorT:2,floorFail:0,floorOk:1,sprintT:1},{cycleT:4.1,floorT:2.2,floorFail:0,floorOk:1,sprintT:1}],N:2,uw:true,cfgA:{im:435,tm:312},cfgB:{im:1150,tm:312},ms:1000};
  L.sens={base:null,rows:[{K:__sim.LAB_K[0],lo:{d:-1},hi:{d:-0.9},flip:false},{K:__sim.LAB_K[9],lo:{d:0.2},hi:{d:-1},flip:true}],N:2,uw:true,bp:{d:-1},bv:{c:"good",t:"ב׳ עדיף"},ms:1000};
  __sim.labOpen(); const t=document.getElementById("labBox").textContent; L.res=null; L.sens=null; localStorage.setItem('bbLang1','he'); return t; });
const heb=(en.match(/[֐-׿][^ ]*/g)||[]);
ok(heb.length===0&&/Decision lab/.test(en)&&/A failed 2\/2/.test(en)&&/Could flip the decision/.test(en),'במעבדה באנגלית אין עברית ('+heb.slice(0,5).join(' ')+')');
ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v83_lab');
