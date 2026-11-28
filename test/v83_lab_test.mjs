// v83: מעבדת ההחלטות — השוואה עם זרעים זוגיים, רווח סמך, רגישות, מאיפה המספרים, ושום דבר לא נשמר.
// רובוט דמיוני בלבד (v83_fixture.mjs).
import {open,ok,done,realErrs} from './h.mjs';
import {fakeGlb} from './v82_fixture.mjs';
import {fakeRobotFull} from './v83_fixture.mjs';
const {browser,page,errs}=await open();
await page.waitForTimeout(600);
const D=fakeRobotFull(), G=fakeGlb(D).toString('base64');
await page.evaluate(async([d,g])=>{ localStorage.removeItem("bbReal1"); const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); },[D,G]);
const s0=await page.evaluate(()=>({ls:JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])), opt:JSON.stringify(__sim.REAL.opt), mu:__sim.P.muWheel, slip:__sim.P.slip}));

// 1. פותחים מהמוסך
const ui=await page.evaluate(()=>{ const h=__sim.realGarHTML(); return {btn:/data-lab="open"/.test(h)}; });
ok(ui.btn,'כפתור המעבדה במוסך של הרובוט האמיתי');
const op=await page.evaluate(()=>{ __sim.labOpen(); const b=document.getElementById("labBox"); return {shown:b&&!b.hidden, t:b.textContent}; });
ok(op.shown&&/מעבדת החלטות/.test(op.t)&&/מאיפה המספרים/.test(op.t),'המעבדה נפתחת, עם מקורות המספרים');

// 2. אותו זרע = אותה תוצאה (דטרמיניזם), זרע אחר = פיזור
const det=await page.evaluate(async()=>{ const L=__sim.LAB; L.sc={floor:true,floorSlow:false,flower:true,volley:true,sprint:true,auto:false};
  const run=async seed=>{ __sim.GEN.running=true; const r=await __sim.labSeed(seed,()=>{}); __sim.GEN.running=false; return r; };
  const a=await run(5), b=await run(5), c=await run(6); return {a,b,c}; });
ok(det.a.floorN!=null&&det.a.flowerT!=null&&det.a.volleyT!=null&&det.a.sprintT!=null&&det.a.cycleT!=null,'כל התרחישים מחזירים מדדים ('+JSON.stringify(det.a)+')');
ok(JSON.stringify(det.a)===JSON.stringify(det.b),'אותו זרע — בדיוק אותה תוצאה');
ok(det.a.sprintT>0.5&&det.a.sprintT<5,'נסיעה של 6 רגל בזמן סביר ('+det.a.sprintT+')');
ok(det.a.floorN>=1,'איסוף מהרצפה אוסף ('+det.a.floorN+')');
ok(det.a.flowerT!=null&&det.a.flowerT<8,'איסוף מהפרח מצליח לפני הזמן המרבי ('+det.a.flowerT+')');
ok(det.a.hits>=0&&det.a.volleyT>=0&&det.a.spinT>0,'מטח: זמן עלייה, זמן מטח ופגיעות ('+det.a.spinT+', '+det.a.volleyT+', '+det.a.hits+')');

// 3. סטטיסטיקה: רווח סמך ופסיקה
const st=await page.evaluate(()=>{ const P=__sim.labPair, V=__sim.labVerdict;
  const same=P([1,2,3,4],[1.01,1.99,3.02,3.98]), diff=P([1,1.1,0.9,1.05],[0.5,0.62,0.41,0.55]);
  return {same, diff, vs:V("floorT",same).t, vd:V("floorT",diff).t, vh:V("hits",diff).t, t9:__sim.labTcrit(9)}; });
ok(st.same.lo<0&&st.same.hi>0&&st.vs==="בתוך הרעש",'הפרש קטן מהפיזור — ״בתוך הרעש״');
ok(st.diff.hi<0&&st.vd==="ב׳ עדיף"&&st.vh==="א׳ עדיף",'הפרש ברור — הכיוון לפי המדד (זמן: פחות עדיף, פגיעות: יותר)');
ok(Math.abs(st.t9-2.26)<0.01,'t של סטודנט ל־9 דרגות חופש');

// 4. השוואה מלאה קטנה: 435 מול 1150 באיסוף, 2 ריצות כל אחת
const cmp=await page.evaluate(async()=>{ const L=__sim.LAB; L.n=2; L.sc={floor:true,floorSlow:false,flower:true,volley:false,sprint:false,auto:false};
  L.A={im:435,tm:312}; L.B={im:1150,tm:312}; const t0=performance.now(); const r=await __sim.labCompare(); __sim.labUI();
  return {ok:!!r, nA:r&&r.A.length, nB:r&&r.B.length, A:r&&r.A, B:r&&r.B, ms:performance.now()-t0, html:document.getElementById("labBox").textContent, opt:JSON.stringify(__sim.REAL.opt), run:L.running, gen:__sim.GEN.running}; });
ok(cmp.ok&&cmp.nA===2&&cmp.nB===2,'השוואה: 2 ריצות לכל הגדרה ('+Math.round(cmp.ms)+' מ״ש)');
ok(/תוצאות/.test(cmp.html)&&/ב׳ פחות א׳/.test(cmp.html),'טבלת התוצאות מוצגת');
ok((cmp.B[0].floorN||0)>=(cmp.A[0].floorN||0)&&(cmp.A[0].floorT==null||cmp.B[0].floorT<=cmp.A[0].floorT+0.05),'איסוף מהיר יותר (1150) לא גרוע מ־435 ('+cmp.A[0].floorT+' / '+cmp.B[0].floorT+')');
ok(!cmp.run&&!cmp.gen,'בסוף — המעבדה לא רצה והסימולציה חוזרת לרוץ');

// 5. שום דבר לא נשמר: הבחירה במוסך, המקדמים והאחסון המקומי חוזרים
const s1=await page.evaluate(()=>({ls:JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])), opt:JSON.stringify(__sim.REAL.opt), mu:__sim.P.muWheel, slip:__sim.P.slip}));
ok(s1.opt===s0.opt,'הבחירה של המנועים במוסך לא השתנתה');
ok(s1.mu===s0.mu&&s1.slip===s0.slip,'המקדמים חזרו');
const leak=await page.evaluate(()=>{ const R=__sim.REAL, SO=__sim.SPECOF||{}, vals=[R.B.w,R.B.l].concat(Object.entries(R.over).filter(([k,v])=>typeof v==="number"&&!(SO[k]&&SO[k].v===v)).map(e=>e[1])).filter(v=>Math.abs(v)>0.5);
  const all=Object.keys(localStorage).map(k=>localStorage.getItem(k)).join("|"); const nums=(all.match(/-?\d+\.\d+/g)||[]).map(Number);
  return vals.filter(v=>!Number.isInteger(v)&&nums.some(n=>Math.abs(n-v)<1e-9)); });
ok(leak.length===0,'שום ערך של הרובוט האמיתי לא נכתב לאחסון המקומי ('+leak.join(",")+')');

// 6. רגישות — קיצור: מקדם אחד, ריצה אחת (הבדיקה המלאה איטית)
const sens=await page.evaluate(async()=>{ const K=__sim.LAB_K, keep=K.splice(1); const r=await __sim.labSensitivity(); K.push(...keep); __sim.labUI();
  return {rows:r&&r.rows.length, k:r&&r.rows[0]&&r.rows[0].K.k, html:document.getElementById("labBox").textContent, mu:__sim.P.muWheel}; });
ok(sens.rows===1&&sens.k==="muWheel"&&/מה הכי משפיע/.test(sens.html)&&/מה למדוד ברובוט/.test(sens.html),'רגישות: שורה למקדם, ומה למדוד');
ok(sens.mu===s0.mu,'אחרי הרגישות — האחיזה חזרה');

// 7. אנגלית — טוענים את הדף מחדש באנגלית
await page.evaluate(()=>localStorage.setItem('bbLang1','en')); await page.reload({timeout:180000}); await page.waitForFunction(()=>window.__sim&&__sim.ready!==false,null,{timeout:120000}).catch(()=>{}); await page.waitForTimeout(800);
await page.evaluate(async([d,g])=>{ const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer; await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); },[D,G]);
const en=await page.evaluate(()=>{ __sim.labOpen(); const t=document.getElementById("labBox").textContent; localStorage.setItem('bbLang1','he'); return t; });
const heb=(en.match(/[\u0590-\u05FF][^ ]*/g)||[]);
ok(heb.length===0&&/Decision lab/.test(en),'במעבדה באנגלית אין עברית ('+heb.slice(0,5).join(' ')+')');
ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v83_lab');
