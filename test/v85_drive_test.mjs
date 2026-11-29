// v85: הנעה — אותה פיזיקה בכל קצב תמונות, אותה בלימה לכל מי שנוהג, וסטיק = חזקה (setPower) ברובוט האמיתי.
// רובוט דמיוני בלבד (v83_fixture.mjs).
import {open,ok,done,realErrs} from './h.mjs';
import {fakeGlb} from './v82_fixture.mjs';
import {fakeRobotFull} from './v83_fixture.mjs';
const {browser,page,errs}=await open();
page.setDefaultTimeout(0);
await page.waitForTimeout(600);
const rel=(a,b)=>Math.abs(a-b)/Math.max(1e-9,Math.abs(b));

/* מדידות בפיזיקה המלאה בקצב hz: תאוצה, מרחק בשנייה, מהירות מרבית, בלימה (נהג ומעבדה), דחיפה בקיר */
const measure=hzs=>page.evaluate(hzs=>{ const S=__sim, out={};
  const sp=()=>Math.hypot(S.botBody.velocity.x,S.botBody.velocity.z), pos=()=>[S.botBody.position.x,S.botBody.position.z];
  const cmd=(mode,c)=>{ S.allKeysUp(); S.touch.x=0; S.touch.y=0; S.touch.turn=0; if(S.LAB) S.LAB.cmd=null;
    if(mode==="key") S.key(c,true); else if(mode==="lab") S.LAB.cmd=()=>c; else if(mode==="stick") S.touch.y=c; };
  for(const hz of hzs){ const dt=1/hz, o={};
    const still=(x,z,yaw)=>{ cmd(null); S.setPose2(x,z,yaw); S.botBody.velocity.set(0,0,0); S.advance(0.4,dt); };
    const drive=(mode,c,rel0,x,z,yaw,T)=>{ still(x,z,yaw); const p0=pos(); cmd(mode,c); let t=0, v25=null, v05=null, top=0;
      while(t<T-1e-9){ S.advance(dt,dt); t+=dt; if(v05==null&&t>=0.05-1e-9) v05=sp()*0.05/t; if(v25==null&&t>=0.25-1e-9) v25=sp()*0.25/t; top=Math.max(top,sp()); }
      const p1=pos(), d=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]), v0=sp();
      cmd(mode==="lab"?"lab":null,rel0); let tb=0; while(sp()>0.002&&tb<3){ S.advance(dt,dt); tb+=dt; }
      const p2=pos(); cmd(null); return {v05,v25,d,top,v0,brake:Math.hypot(p2[0]-p1[0],p2[1]-p1[1])}; };
    o.key=drive("key","KeyW",null,-58,-30,90,1.2);
    o.lab=drive("lab",{f:1,r:0,turn:0},{f:0,r:0,turn:0},-58,-30,90,1.2);
    o.str=drive("key","KeyD",null,58,-30,0,1.2);
    o.strLab=drive("lab",{f:0,r:1,turn:0},{f:0,r:0,turn:0},58,-30,0,1.2);
    still(-40,-50,180); cmd("key","KeyW"); S.advance(1.2,dt);
    const W=S.world, f0=W.internalStep, rec=[]; W.internalStep=function(h){ rec.push(Math.hypot(S.botBody.force.x,S.botBody.force.z)); return f0.call(this,h); };
    let tw=0; while(tw<0.5-1e-9){ S.advance(dt,dt); tw+=dt; } W.internalStep=f0; cmd(null);
    o.wall=rec.reduce((a,b)=>a+b,0)/rec.length; o.wallImp=rec.reduce((a,b)=>a+b,0)/120/0.5;   // הדחיפה הממוצעת לשנייה של זמן
    out[hz]=o; }
  return out; },hzs);

// 0. בנייה מובנית: הבאג של קצב התמונות (כוח שנשאר מפריים בלי תת־צעד) — לכל הרובוטים
const bi=await measure([60,144,240]);
for(const hz of [144,240]){
  ok(rel(bi[hz].key.v25,bi[60].key.v25)<0.03&&rel(bi[hz].key.d,bi[60].key.d)<0.03,
    'בנייה מובנית, '+hz+' מול 60 פריים לשנייה: אותה תאוצה ('+bi[hz].key.v25.toFixed(3)+' מול '+bi[60].key.v25.toFixed(3)+' מ׳/ש׳ ב־0.25 שנ׳) ואותו מרחק ('+bi[hz].key.d.toFixed(3)+' מול '+bi[60].key.d.toFixed(3)+' מ׳)');
  ok(rel(bi[hz].wall,bi[60].wall)<0.03,'בנייה מובנית, '+hz+': אותה דחיפה בקיר לכל תת־צעד ('+bi[hz].wall.toFixed(1)+' מול '+bi[60].wall.toFixed(1)+' ניוטון)');
}

// הרובוט הדמיוני כבנייה ״real״ (עם מסות לחלקים — מומנט ההתמד מהקובץ)
const D=fakeRobotFull(); for(const k in D.part_types) D.part_types[k].mass_g_est=k==="plate"?2400:k==="dwheel"?400:k==="roof"?300:150;
D.sim.com_mm=[20,140,0];
const G=fakeGlb(D).toString('base64');
const load=(d)=>page.evaluate(async([d,g])=>{ localStorage.removeItem("bbReal1"); const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;
  await __sim.realLoadTest(d,b); __sim.bldSet(-1,"real"); __sim.uiSetMode('lab'); __sim.setRealm('comp'); __sim.clearBalls(); for(const o of __sim.BOTS) o.on=false;
  return {kz2:__sim.REAL.kz2, Iz:__sim.drvGeo().Iz, m:__sim.drvGeo().m, W:__sim.P.botW, L:__sim.P.botL}; },[d,G]);
const g=await load(D);
/* מומנט ההתמד הצפוי — מהחלקים, סביב com_mm (מסה נקודתית + תיבה של כל חלק) */
{ let M0=0,I=0; for(const p of D.parts){ const pt=D.part_types[p.type], m=pt.mass_g_est/1000, s=pt.shape;
    const hx=s.type==="box"?s.size[0]/2:s.diameter/2, hz=s.type==="box"?s.size[2]/2:(s.axis_local==="z"?s.length/2:s.diameter/2);
    if(p.type==="cam") continue;   // מסובבת — מחוץ לחשבון הפשוט, קטנה
    M0+=m; I+=m*((p.pos[0]-20)**2+(p.pos[2]-0)**2+(4*hx*hx+4*hz*hz)/12); }
  const k2=I/M0/1e6, box=(g.W*0.0254)**2/12+(g.L*0.0254)**2/12;
  ok(g.kz2>0&&rel(g.kz2,k2)<0.05&&rel(g.Iz,g.m*g.kz2)<1e-6,'מומנט ההתמד מהמסות שבקובץ סביב מרכז הכובד ('+(g.m*g.kz2).toFixed(3)+' ק״ג·מ׳², מצופה בערך '+(g.m*k2).toFixed(3)+'; תיבה אחידה הייתה '+(g.m*box).toFixed(3)+')'); }

// 1. אותה פיזיקה בכל קצב תמונות
const rr=await measure([30,60,120,144,240]);
const b=rr[60];
for(const hz of [30,120,144,240]){ const a=rr[hz];
  ok(rel(a.key.v25,b.key.v25)<0.03&&rel(a.key.d,b.key.d)<0.03&&rel(a.key.top,b.key.top)<0.01,
    hz+' מול 60 פריים לשנייה: תאוצה '+a.key.v25.toFixed(3)+'/'+b.key.v25.toFixed(3)+' · מרחק בשנייה וחומש '+a.key.d.toFixed(3)+'/'+b.key.d.toFixed(3)+' · מרבית '+a.key.top.toFixed(3)+'/'+b.key.top.toFixed(3));
  ok(Math.abs(a.key.brake-b.key.brake)<0.02&&Math.abs(a.lab.brake-b.lab.brake)<0.02,hz+': אותה בלימה (נהג '+(a.key.brake*100).toFixed(1)+' ס״מ, מעבדה '+(a.lab.brake*100).toFixed(1)+' מול '+(b.key.brake*100).toFixed(1)+')');
  ok(rel(a.wall,b.wall)<0.03&&rel(a.wallImp,b.wallImp)<0.05,hz+': אותה דחיפה בקיר ('+a.wall.toFixed(1)+' מול '+b.wall.toFixed(1)+' ניוטון)');
}
// 2. אותה בלימה לנהג, למעבדה (וכך גם להרצה ולאוטונומי — אותו כלל)
ok(Math.abs(b.key.brake-b.lab.brake)<0.01,'בלימה קדימה: נהג '+(b.key.brake*100).toFixed(1)+' ס״מ = מעבדה '+(b.lab.brake*100).toFixed(1)+' ס״מ');
ok(Math.abs(b.str.brake-b.strLab.brake)<0.01,'בלימה בסטרייף: נהג '+(b.str.brake*100).toFixed(1)+' ס״מ = מעבדה '+(b.strLab.brake*100).toFixed(1)+' ס״מ');
const ph=await page.evaluate(()=>({mu:__sim.P.muWheel,se:__sim.P.strafeEff,coul:__sim.DRV_COUL}));
{ const aB=b.key.v0**2/(2*b.key.brake), gT=ph.mu*9.81/Math.SQRT2;
  ok(aB<gT*1.02&&aB>gT*0.5,'בלימה: המנועים ב־BRAKE עם החיכוך הקבוע, לא יותר מהאחיזה ('+aB.toFixed(2)+' מול '+gT.toFixed(2)+' מ׳/ש׳²)'); }
// 5. סטרייף: ההחלקה פעם אחת — מהירות ×se, תאוצה מעמידה כמו קדימה
ok(rel(b.str.top/b.key.top,ph.se)<0.03,'סטרייף: המהירות המרבית ×se ('+(b.str.top/b.key.top).toFixed(3)+' מול '+ph.se+')');
ok(rel(b.str.v05,b.key.v05)<0.03,'סטרייף: מעמידה (50 מ״ש ראשונים) אותה תאוצה כמו קדימה — האחיזה מגבילה ('+(b.str.v05/0.05).toFixed(2)+' מול '+(b.key.v05/0.05).toFixed(2)+' מ׳/ש׳²)');

// 4+6. חצי סטיק = setPower(0.5) במתח הטעון; לוח השלדה = מה שנמדד
const hs=await page.evaluate(()=>{ const S=__sim, dt=1/120, sp=()=>Math.hypot(S.botBody.velocity.x,S.botBody.velocity.z), pos=()=>[S.botBody.position.x,S.botBody.position.z];
  const st=(y)=>{ S.allKeysUp(); S.touch.y=0; S.setPose2(-58,-30,90); S.botBody.velocity.set(0,0,0); S.advance(0.4,dt); S.touch.y=y; S.advance(1.5,dt);
    const v=sp(), duty=S.CH.duty.slice(), vb=S.CH.vBus; S.touch.y=0; S.advance(1,dt); return {v,duty,vb}; };
  const o={half:st(0.5), full:st(1), predHalf:S.drvTopAt(0.5), predFull:S.drvTopAt(1), speed:S.P.speed, CH:{v:S.CH.vMaxFwd,t:S.CH.tCross,w:S.CH.wMaxDeg,se:S.CH.vMaxSide}};
  /* 8 רגל מעמידה בסטיק מלא (12 לא נכנסות בזירה) — מול אותו מודל שלוח השלדה מחשב בו את 12 הרגל */
  S.allKeysUp(); S.setPose2(-58,-50,90); S.botBody.velocity.set(0,0,0); S.advance(0.4,dt); const p0=pos(); S.key('KeyW',true); let t=0;
  while(t<4){ S.advance(dt,dt); t+=dt; const p=pos(); if(Math.hypot(p[0]-p0[0],p[1]-p0[1])>=96*0.0254) break; } S.allKeysUp(); S.advance(1,dt); o.t8=t;
  o.m8=S.calDrive1D(96,false).t; o.m12=S.calDrive1D(144,false).t;
  /* סיבוב במקום */
  S.setPose2(-30,-30,0); S.botBody.velocity.set(0,0,0); S.advance(0.4,dt); S.key('KeyE',true); let w=0; for(let i=0;i<180;i++){ S.advance(dt,dt); w=Math.max(w,Math.abs(S.CH.yawDeg)); } S.allKeysUp(); S.advance(1,dt); o.turn=w;
  /* 7. זרם בבלימה חלקית: במהירות מלאה הסטיק יורד ל־0.3 — המנוע בולם (מחזיר), לא מושך מהסוללה */
  S.setPose2(-58,-30,90); S.botBody.velocity.set(0,0,0); S.advance(0.4,dt); S.touch.y=1; S.advance(1.5,dt); const aTop=S.CH.amp; S.touch.y=0.3; S.advance(1/120,dt); o.ampRegen=S.CH.amp; o.ampTop=aTop; S.touch.y=0; S.advance(1,dt);
  return o; });
ok(rel(hs.half.v,hs.predHalf)<0.03,'חצי סטיק = setPower(0.5): '+hs.half.v.toFixed(3)+' מ׳/ש׳ מול '+hs.predHalf.toFixed(3)+' (מודל החזקה במתח הטעון), לא 0.5×התקרה ('+(hs.speed/2).toFixed(3)+')');
ok(hs.half.duty.every(d=>Math.abs(d-0.5)<0.011)&&hs.full.duty.every(d=>Math.abs(d-1)<0.011),'החזקה לגלגלים: '+hs.half.duty.join(',')+' / '+hs.full.duty.join(','));
ok(rel(hs.full.v,hs.CH.v)<0.015,'לוח השלדה: מהירות מרבית '+hs.CH.v.toFixed(3)+' = נמדד '+hs.full.v.toFixed(3));
ok(rel(hs.t8,hs.m8)<0.03&&Math.abs(hs.CH.t-hs.m12)<1e-6,'לוח השלדה: 12 רגל '+hs.CH.t.toFixed(2)+' שנ׳ מאותו מודל שנותן 8 רגל ב־'+hs.m8.toFixed(2)+' (נמדד '+hs.t8.toFixed(2)+')');
ok(rel(hs.turn,hs.CH.w)<0.02,'לוח השלדה: סיבוב מרבי '+hs.CH.w.toFixed(0)+'°/ש׳ = נמדד '+hs.turn.toFixed(0));
ok(hs.ampRegen<hs.ampTop*0.5,'סטיק יורד במהירות: המנוע בולם ולא מושך זרם ('+hs.ampRegen.toFixed(1)+' מול '+hs.ampTop.toFixed(1)+' אמפר)');

// sim.drive_mode="velocity" — הסטיק הוא מהירות מבוקשת (בקר), כמו קודם
const D2=JSON.parse(JSON.stringify(D)); D2.sim.drive_mode="velocity"; await load(D2);
const hv=await page.evaluate(()=>{ const S=__sim, dt=1/120; S.allKeysUp(); S.touch.y=0; S.setPose2(-58,-30,90); S.botBody.velocity.set(0,0,0); S.advance(0.4,dt);
  S.touch.y=0.5; S.advance(1.5,dt); const v=Math.hypot(S.botBody.velocity.x,S.botBody.velocity.z); S.touch.y=0; S.advance(1,dt); return {v,want:Math.min(S.P.speed*0.5,S.drvTopAt(1))}; });
ok(rel(hv.v,hv.want)<0.03,'drive_mode="velocity": חצי סטיק = חצי התקרה ('+hv.v.toFixed(3)+' מול '+hv.want.toFixed(3)+')');

ok(realErrs(errs).length===0,'אין שגיאות: '+realErrs(errs).slice(0,3).join(' | '));
await browser.close(); done('v85_drive');
