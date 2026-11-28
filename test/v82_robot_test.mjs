// v82: הרובוט האמיתי של הקבוצה בסימולטור — גזירה מהקובץ, הבנייה במוסך, המודל, רמות הגרפיקה, ומה לא יוצא מהמחשב.
// רובוט דמיוני בלבד (v82_fixture.mjs).
import {open,ok,done,realErrs} from './h.mjs';
import {fakeRobot,fakeGlb} from './v82_fixture.mjs';
const {browser,page,errs}=await open();
await page.waitForTimeout(600);
const D=fakeRobot(), G=fakeGlb(D).toString('base64');
const near=(a,b,e)=>Math.abs(a-b)<=(e||0.02);

// 1. קובץ לא נכון לא נטען
const bad=await page.evaluate(()=>({a:__sim.realOk({format:"other",part_types:{},parts:[{}]}),b:__sim.realOk(null),c:__sim.realOk({format:"apollo9662-robot/1",part_types:{},parts:[]})}));
ok(!bad.a&&!bad.b&&!bad.c,'פורמט אחר, ריק או בלי חלקים — לא נטען');
const before=await page.evaluate(()=>({n:__sim.bldAll().length,has:__sim.bldAll().some(B=>B.id==="real"),angle:__sim.P.angle,muzzle:__sim.P.muzzle,camPitch:__sim.P.camPitch}));
ok(!before.has,'לפני הטעינה אין ״הרובוט האמיתי״ במוסך');

// 2. טעינה
const r=await page.evaluate(async([d,g])=>{ const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  const loaded=await __sim.realLoadTest(d,b); const R=__sim.REAL, B=__sim.bldById("real");
  return {loaded,B,over:R.over,mass:R.mass,shift:R.shift,glb:!!R.glb,prim:!!R.prim,spin:R.spin.map(s=>s.k+":"+s.ax),n:__sim.bldAll().length,
    legal:__sim.bldCheck(B).ok}; },[D,G]);
ok(r.loaded&&r.glb&&r.prim,'נטען: המודל והחלקים הפשוטים');
ok(r.n===before.n+1&&r.B&&r.B.id==="real"&&r.B.real===true,'״הרובוט האמיתי״ נוסף למוסך אחרי הבנייות המוכנות');
ok(r.B.drive==="mecanum"&&r.B.intake==="mecanum"&&r.B.shoot==="hood"&&r.B.xfer==="belt"&&r.B.pollen===true&&r.B.cap===3&&r.B.sides===1,
  'הבנייה מהקובץ: מכאנום, איסוף מכאנום, הוד, רצועה, רק פולן, 3 כדורים ('+JSON.stringify([r.B.drive,r.B.intake,r.B.shoot,r.B.xfer,r.B.pollen,r.B.cap])+')');
ok(near(r.B.l,16.54)&&near(r.B.w,14.96),'המידות בלי רמפת סוף המשחק: '+r.B.w+'×'+r.B.l+' (מצופה 14.96×16.54)');
/* v84: עם גלגלי הנעה בקובץ ראשית הגוף היא מרכז הגלגלים (x=10), לא מרכז התיבה (x=20) — הרובוט מסתובב סביבו, והתיבה זזה ב־boxOff */
ok(near(r.shift[0],-10,0.5)&&near(r.shift[1],0,0.5),'המודל מוזז למרכז הגלגלים ('+r.shift.map(v=>v.toFixed(1))+')');
ok(r.legal,'הבנייה חוקית (מנועים, סרוו, גודל)');
ok(r.over.wheelD===100,'גלגל הירי — הגליל הכי גדול שמסתובב בירי, בלי הגלגלת ('+r.over.wheelD+')');
ok(r.over.camPitch===50&&near(r.over.camH,10,0.01)&&near(r.over.camFwd,3.23,0.01)&&near(r.over.camSide,1.18,0.01),
  'המצלמה מהחלק במערכת המצלמה (בלי העריסה): 50° מעלה, גובה, קדימה וצד ('+[r.over.camPitch,r.over.camH,r.over.camFwd,r.over.camSide]+')');
ok(near(r.over.intakeH,3.54,0.01),'גובה האיסוף מהצירים שמסתובבים ('+r.over.intakeH+')');
ok(r.over.angle===66&&near(r.over.muzzle,12.01,0.01)&&r.over.ratio===1,'מהבלוק sim: זווית, גובה הלוע ותמסורת הירי');
ok(r.over.driveWD===104&&r.over.driveRpm===312&&r.mass===10.5,'הנעה ומסה מהקובץ');
ok(r.spin.filter(s=>/^drive/.test(s)).length===4&&r.spin.some(s=>/^intake/.test(s))&&r.spin.filter(s=>/^fly/.test(s)).length===2&&!r.spin.some(s=>/^undefined/.test(s)),
  'חלקים מסתובבים: 4 גלגלי הנעה, איסוף, 2 בירי; רמפת סוף המשחק לא ('+r.spin.join(",")+')');

// 3. בחירה — הפרמטרים של הרובוט שלי
const s=await page.evaluate(()=>{ __sim.bldSet(-1,"real"); const P=__sim.P, R=__sim.REAL, g=__sim.bot.group;
  const proc=g.children.find(c=>c.name==="procRobot"), hold=g.children.find(c=>c.name==="realRobot"), band=g.children.find(c=>c.userData&&c.userData.allyBand);
  return {P:{botW:P.botW,botL:P.botL,botMass:P.botMass,driveWD:P.driveWD,driveRpm:P.driveRpm,wheelD:P.wheelD,angle:P.angle,muzzle:P.muzzle,camPitch:P.camPitch,camH:P.camH,intakeH:P.intakeH,intakeGap:P.intakeGap,ratio:P.ratio},
    cap:__sim.bldCapMe(),on:R.on,proc:!!proc&&proc.visible===false,hold:!!hold&&hold.visible!==false,band:!!band&&band.visible!==false,
    name:__sim.bldMe().n}; });
ok(s.on&&s.hold&&s.proc,'בשימוש: המודל במקום הרובוט המצויר (המצויר מוסתר, הסמנים נשארים)');
ok(s.band,'פס הברית נשאר גלוי');
ok(near(s.P.botW,14.96)&&near(s.P.botL,16.54)&&near(s.P.botMass,10.5,0.01),'מידות ומסה בפרמטרים ('+[s.P.botW,s.P.botL,s.P.botMass]+')');
ok(s.P.driveWD===104&&s.P.driveRpm===312&&s.P.wheelD===100&&s.P.angle===66&&near(s.P.muzzle,12.01)&&s.P.camPitch===50&&near(s.P.intakeH,3.54)&&s.P.ratio===1,
  'הנעה, ירי, לוע, מצלמה ואיסוף בפרמטרים');
ok(s.P.intakeGap===3&&s.cap===3,'רק פולן (פער גרון צר) ו-3 כדורים במחסנית');

// 4. כיוון: האיסוף מקדימה של הרובוט, הירי מאחור
const dir=await page.evaluate(()=>{ const S=__sim, g=S.bot.group; g.updateMatrixWorld(true);
  const THREE=window.THREE, w=(nm)=>{ let o=null; S.REAL.glb.traverse(x=>{ if(x.name===nm) o=x; }); return o.getWorldPosition(new THREE.Vector3()); };
  const c=g.getWorldPosition(new THREE.Vector3()), f=new THREE.Vector3(Math.sin(S.bot.yaw),0,Math.cos(S.bot.yaw));
  const ri=w("roller#0").sub(c), sh=w("swheel#0").sub(c);
  return {intake:ri.dot(f), shoot:sh.dot(f)}; });
ok(dir.intake>0&&dir.shoot<0,'הכיוון: האיסוף קדימה, גלגל הירי מאחור ('+dir.intake.toFixed(3)+', '+dir.shoot.toFixed(3)+')');

// 4ב. v83: המצלמה של הסימולטור (camBot) יושבת איפה שהמצלמה במודל — בכמה כיוונים, וגם הסמן
const cm=await page.evaluate(()=>{ const S=__sim, THREE=window.THREE, out=[];
  for(const yaw of [0,90,-135,37]){ S.setPose(10,-20,yaw); S.bot.group.updateMatrixWorld(true);
    let o=null; S.REAL.glb.traverse(x=>{ if(x.name==="cam#0") o=x; }); const w=o.getWorldPosition(new THREE.Vector3());
    const c=new THREE.Vector3().fromArray(S.realCamBotPos()), mk=S.bot.camMark.getWorldPosition(new THREE.Vector3());
    out.push({yaw,d:c.distanceTo(w)/0.0254,dm:mk.distanceTo(w)/0.0254,side:Math.hypot(w.x-c.x,w.z-c.z)/0.0254}); }
  return out; });
ok(cm.every(x=>x.d<=0.3),'המצלמה של הסימולטור במקום של המצלמה במודל, בתוך 0.3 אינץ׳ ('+cm.map(x=>x.yaw+'°:'+x.d.toFixed(2)).join(', ')+')');
ok(cm.every(x=>x.dm<=0.3),'גם הסמן של המצלמה באותו מקום ('+cm.map(x=>x.dm.toFixed(2)).join(', ')+')');

// 4ג. v83: ברשת — רובוט כללי בלבד: הקלאסי ב־18×18, בלי המידות, הקיבולת וההעברה של הרובוט האמיתי
const pk2=await page.evaluate(()=>({pk:__sim.realPackTest(),cl:__sim.bldPack(__sim.bldById("classic"))}));
{ const a=pk2.pk, c=pk2.cl;
  ok(a.id==="custom"&&a.w===18&&a.l===18&&a.n==="רובוט"&&a.note===""&&!a.real,'ברשת: מזהה כללי, 18×18, בלי שם ובלי הסבר ('+JSON.stringify({id:a.id,w:a.w,l:a.l})+')');
  ok(["drive","intake","shoot","cap","xfer","pollen","sides","n2","turret","lift","gear","color"].every(k=>JSON.stringify(a[k])===JSON.stringify(c[k])),
    'ברשת: כל השאר מהקלאסי ('+JSON.stringify({cap:a.cap,xfer:a.xfer,pollen:a.pollen,sides:a.sides,intake:a.intake,shoot:a.shoot})+')'); }
const netB=await page.evaluate(()=>({pk:JSON.stringify(__sim.bldPack(__sim.bldMe()))}));   /* מה שהמארח שולח על הרובוט שלו */
ok(!/14\.96|16\.54|"real"|pollen":true/.test(netB.pk),'מה שנשלח על ״הרובוט שלי״ לא מגלה את המידות או את הבנייה');

// 4ד. v83: את הרובוט האמיתי לא משכפלים ולא עורכים
const dup=await page.evaluate(()=>{ const S=__sim, B=S.BLD, n0=B.custom.length; B.edit="real";
  const r=S.bldDup(); S.bldOpen("real"); const btn=document.querySelector('#bldEdit [data-bopt]'); if(btn) btn.click();
  const tst=(document.getElementById("refToast")||{}).textContent||"";
  const hasDup=!!document.querySelector('#bldEdit [data-bact="dup"]');
  const nw=S.bldDup(true); const n1=B.custom.length; const realLeft=B.custom.some(c=>c.w===14.96||c.l===16.54);
  if(nw){ B.custom.splice(B.custom.indexOf(nw),1); } B.edit=null; S.bldSave(); try{ S.bldClose(); }catch(e){}
  return {r:r===null,n0,n1,btn:!!btn,hasDup,nw:!!nw&&nw.w===16&&nw.l===16,realLeft,sel:B.sel.me}; });
ok(dup.r&&dup.btn&&dup.n1===dup.n0+1&&!dup.realLeft,'שכפול או לחיצה על חלק ברובוט האמיתי — לא נוצר עותק ('+dup.n0+'→'+dup.n1+' עם ״חדש״ בלבד)');
ok(!dup.hasDup,'אין כפתור ״שכפל״ לרובוט האמיתי');
ok(dup.nw,'״רובוט חדש״ כשהרובוט האמיתי נבחר — מתחיל מהקלאסי');
ok(dup.sel==="real",'(הרובוט האמיתי עדיין בשימוש)');

// 4ה. v83: אחרי הפעלה מחדש (ממתינים לרובוט, ap בלי ערכים) — הערכים מוחלים שוב מהקובץ, לא נשארים ערכי המעבדה
const rs=await page.evaluate(async([d,g])=>{ const S=__sim, b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  const base=Object.assign({},S.BLD.base); for(const k in base) if(k in S.P) S.P[k]=base[k];
  S.BLD.ap={sig:S.bldSigOf(S.REAL.B),vals:{}}; S.REAL.wait=true; await S.realLoadTest(d,b);
  return {angle:S.P.angle,muzzle:S.P.muzzle,camSide:S.P.camSide,botW:S.P.botW,baseAngle:base.angle}; },[D,G]);
ok(rs.angle===66&&near(rs.muzzle,12.01)&&near(rs.camSide,1.18)&&near(rs.botW,14.96),'אחרי הפעלה מחדש: הערכים של הרובוט מוחלים מחדש ('+[rs.angle,rs.muzzle,rs.camSide,rs.botW]+')');

// 4ו. v83: צילום המסך של דיווח באג — בלי המודל. v86: כשהרובוט האמיתי טעון — לא מצלמים את כל החלון (bbApp.shot), רק את הזירה
const shot=await page.evaluate(async()=>{ const S=__sim, R=S.REAL, H=R.holder; let app=0, seen=null; const keep=window.bbApp, td=HTMLCanvasElement.prototype.toDataURL;
  window.bbApp=Object.assign({},keep||{},{shot:async()=>{ app++; return "data:app"; }});
  HTMLCanvasElement.prototype.toDataURL=function(...a){ seen=H.visible; return td.apply(this,a); };
  let d1=null, d2=null; const kB=R.B, kD=R.data;
  try{ d1=await S.bugShotTake();
    R.B=null; R.data=null; d2=await S.bugShotTake(); }
  finally{ R.B=kB; R.data=kD; HTMLCanvasElement.prototype.toDataURL=td; if(keep) window.bbApp=keep; else delete window.bbApp; }
  return {app,seen,after:H.visible,canvas:/^data:image\/jpeg/.test(d1||""),d2}; });
ok(shot.canvas&&shot.seen===false&&shot.after===true,'בצילום המסך של דיווח באג רק הזירה, המודל מוסתר ואחר כך חוזר');
ok(shot.app===1&&shot.d2==="data:app",'צילום של כל החלון (עם המוסך, המעבדה ולוח הפרמטרים) רק כשאין רובוט אמיתי טעון ('+shot.app+')');

// 5. רמות גרפיקה
const q=await page.evaluate(()=>{ const R=__sim.REAL, o={};
  __sim.qualSet("fast"); o.fast=[R.glb.visible,R.prim.visible]; __sim.qualSet("mid"); o.mid=[R.glb.visible,R.prim.visible];
  __sim.qualSet("high"); o.high=[R.glb.visible,R.prim.visible]; return o; });
ok(!q.fast[0]&&q.fast[1],'רמה מהירה: החלקים הפשוטים');
ok(q.mid[0]&&!q.mid[1]&&q.high[0]&&!q.high[1],'רמה מאוזנת ומלאה: המודל האמיתי');
const clr=await page.evaluate(()=>{ let n=0,t=0; __sim.REAL.prim.traverse(o=>{ if(o.isMesh){ t++; if(o.material.transparent) n++; } }); return {n,t}; });
ok(clr.n===1&&clr.t>=3,'פוליקרבונט שקוף, השאר אטום ('+clr.n+'/'+clr.t+')');

// 6. סיבוב
const sp=await page.evaluate(async()=>{ const R=__sim.REAL, a0=R.spin.map(s=>s.g.rotation[s.ax]);
  __sim.keys&&(__sim.keys["KeyW"]=true); await new Promise(r=>setTimeout(r,700)); __sim.keys&&(__sim.keys["KeyW"]=false);
  return R.spin.filter((s,i)=>s.k!=="intake"&&s.g.rotation[s.ax]!==a0[i]).length; });
ok(sp>=2,'גלגלי הירי וההנעה מסתובבים ('+sp+')');

// 7. מה לא יוצא מהמחשב: ברשת רק סיכום הבנייה, בלי השם וההסבר; באחסון של הדף — כלום מהקובץ
const leak=await page.evaluate(()=>{ let ls=""; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); ls+=k+"="+localStorage.getItem(k); }
  return {ls:/apollo9662-robot|part_types|swheel|sramp/.test(ls)}; });
ok(!leak.ls,'באחסון של הדף אין שום דבר מהקובץ');
const pk=await page.evaluate(()=>__sim.realPackTest());
ok(pk&&pk.n==="רובוט"&&pk.note===""&&!/part|glb|apollo/i.test(JSON.stringify(pk)),'ברשת: בלי השם ובלי ההסבר ('+JSON.stringify(pk&&{n:pk.n,note:pk.note})+')');

// 7ב. v83: קובץ שהגזירה נכשלת עליו — כאילו אין רובוט, עם הודעה
const badD=await page.evaluate(async([d])=>{ const S=__sim, x=JSON.parse(JSON.stringify(d)); x.parts.push(null);
  const r=await S.realLoadTest(x,null); const o={r,B:!!S.REAL.B,err:S.REAL.err,sel:S.BLD.sel.me,has:S.bldAll().some(B=>B.id==="real")};
  S.REAL.err=""; return o; },[D]);
ok(!badD.r&&!badD.B&&!badD.has&&badD.sel==="classic"&&/לא תקין/.test(badD.err),'קובץ פגום: לא נטען, חוזרים לקלאסי, ויש הודעה ('+badD.err+')');
await page.evaluate(async([d,g])=>{ const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer; await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); },[D,G]);

// 8. הרובוט נמחק (יצאנו מהקבוצה) — חוזרים לקלאסי והפרמטרים חוזרים
const gone=await page.evaluate(async()=>{ await __sim.realLoadTest(null); const P=__sim.P, g=__sim.bot.group;
  return {sel:__sim.BLD.sel.me, has:__sim.bldAll().some(B=>B.id==="real"), on:__sim.REAL.on, hold:g.children.some(c=>c.name==="realRobot"), angle:P.angle, muzzle:P.muzzle, camPitch:P.camPitch}; });
ok(gone.sel==="classic"&&!gone.has&&!gone.on&&!gone.hold,'אחרי מחיקה: קלאסי, בלי המודל, ולא במוסך');
ok(gone.angle===before.angle&&gone.muzzle===before.muzzle&&gone.camPitch===before.camPitch,'הפרמטרים חזרו לערכי המעבדה ('+[gone.angle,gone.muzzle,gone.camPitch]+')');

// 9. חלונית החשבון (בלי אפליקציה — מצב מדומה)
const html=await page.evaluate(async([d,g])=>{ const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer; await __sim.realLoadTest(d,b);
  const A=__sim.ACC, o={}, st=x=>{ A.st=Object.assign({loggedIn:true,team:{code:"X",members:2}},x); return __sim.realAccHTML(); };
  o.ownNo=st({robot:{srv:true,has:false,mine:true}}); o.memNo=st({robot:{srv:true,has:false,mine:false}});
  o.ownSql=st({robot:{srv:false,mine:true}}); o.memSql=st({robot:{srv:false,mine:false}});
  o.ownHas=st({robot:{srv:true,has:true,mine:true,ver:3}}); o.memHas=st({robot:{srv:true,has:true,mine:false,ver:3}});
  o.noTeam=st({team:null,robot:{has:true}}); A.st={}; return o; },[D,G]);
ok(/robotImp/.test(html.ownNo)&&!/robotImp/.test(html.memNo)&&/בעל הקבוצה מעלה/.test(html.memNo),'בלי רובוט: רק הבעלים רואה ״ייבוא״');
ok(/v82_team_robot\.sql/.test(html.ownSql)&&html.memSql==="",'השרת לא מוכן: רק הבעלים רואה שצריך להריץ את הקובץ');
ok(/robotImp/.test(html.ownHas)&&/robotDel/.test(html.ownHas)&&/גרסה: 3/.test(html.ownHas),'יש רובוט, בעלים: החלף ומחק');
ok(!/robotImp|robotDel/.test(html.memHas)&&/robotUse|בשימוש/.test(html.memHas),'יש רובוט, חבר: רק ״השתמש בו״');
ok(html.noTeam==="",'בלי קבוצה: אין שורה');

ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v82_robot');
