// v82: הרובוט האמיתי של הקבוצה בצד של האפליקציה (app/sync.js) — בלי רשת: השרת והאחסון מדומים.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { createRequire } from 'module';
import {fakeRobot,fakeGlb} from './v82_fixture.mjs';
const require=createRequire(import.meta.url);
const { Sync, robotCheck, glbOk } = require('../app/sync.js');
let pass=0, fail=0; const fails=[];
const ok=(c,m)=>{ if(c) pass++; else { fail++; fails.push(m); } console.log((c?'  ✓ ':'  ✗ ')+m); };

const D=fakeRobot(), J=JSON.stringify(D), G=fakeGlb(D);
const U='00000000-0000-0000-0000-0000000000c1', V='00000000-0000-0000-0000-0000000000c2', T='00000000-0000-0000-0000-00000000aa01';

// בדיקת הקבצים
ok(glbOk(G)&&!glbOk(Buffer.from('not a glb at all......')),'glb תקין מזוהה, אחר לא');
ok(robotCheck(J,G).ok&&robotCheck(J,G).ver===3,'הקבצים מ־02 עוברים (גרסה 3)');
ok(!robotCheck('{"format":"x"}',G).ok,'פורמט אחר נדחה');
ok(!robotCheck(JSON.stringify(Object.assign({},D,{version:0})),G).ok,'בלי גרסה נדחה');
ok(!robotCheck(J,Buffer.from('xx')).ok&&!robotCheck(J,null).ok,'בלי glb תקין נדחה');
ok(!robotCheck('{'+' '.repeat(600*1024)+'}',G).ok,'ג׳ייסון גדול מדי נדחה');
ok(!robotCheck(JSON.stringify(Object.assign({},D,{parts:[1,2]})),G).ok&&!robotCheck(JSON.stringify(Object.assign({},D,{parts:[null]})),G).ok&&
  !robotCheck(JSON.stringify(Object.assign({},D,{parts:[[1]]})),G).ok&&!robotCheck(JSON.stringify(Object.assign({},D,{parts:"x"})),G).ok,'חלקים שאינם אובייקטים נדחים');

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bb82-'));
const s=new Sync(null,dir,{});
s.sess={access_token:'x',refresh_token:'y',expires_at:Date.now()+3600e3,user:{id:U,email:'o at test'}};
s.team={id:T,team:{id:T,code:'TSTA01',name:'א',num:'90001',owner:U},members:[{uid:U,me:true}],profiles:{},matches:{}};
const calls=[]; let srv=null;
s.rpc=async(fn,a)=>{ calls.push(['rpc',fn,a]);
  if(fn==='bb_team_robot_set'){ srv={team:T,ver:a.p_ver,data:a.p_data,path:a.p_path,size:a.p_size,updated_at:'2026-01-01T00:00:00Z',mine:true}; return srv; }
  if(fn==='bb_team_robot_get') return srv||{team:T,mine:true};
  if(fn==='bb_team_robot_clear'){ srv=null; return null; } };
const store={}; s.robotUpload=async(p,b,m)=>{ calls.push(['up',m,p]); if(m==='DELETE') delete store[p]; else store[p]=b; return {}; };
s.robotDownload=async p=>{ calls.push(['down',p]); return store[p]; };
/* v86: רשימת הקבצים בתיקייה של הקבוצה באחסון */
s.robotList=async()=>{ calls.push(['list']); return Object.keys(store).filter(k=>k.startsWith(T+'/')); };

// העלאה — רק הבעלים
s.team.team.owner=V;
let r=await s.robotPush(J,G); ok(!r.ok&&/רק מי שפתח/.test(r.why)&&!calls.length,'מי שלא פתח את הקבוצה לא מעלה (ולא פונה לשרת)');
s.team.team.owner=U;
r=await s.robotPush('{"format":"x"}',G); ok(!r.ok&&!calls.length,'קובץ לא נכון לא עולה');
r=await s.robotPush(J,G);
ok(r.ok&&r.ver===3&&r.parts===D.parts.length,'הבעלים מעלה: גרסה 3, '+r.parts+' חלקים');
const cw=calls.filter(c=>!(c[0]==='rpc'&&c[1]==='bb_team_robot_get'));
ok(cw[0][0]==='up'&&cw[0][2]===T+'/robot-v3.glb'&&cw[1][1]==='bb_team_robot_set'&&cw[1][2].p_path===T+'/robot-v3.glb'&&cw[1][2].p_size===G.length,
  'קודם המודל לנתיב של הקבוצה, ואז הנתונים עם אותו נתיב וגודל');
ok(fs.existsSync(path.join(dir,'team-robot','robot.glb'))&&fs.readFileSync(path.join(dir,'team-robot','robot.glb')).equals(G),'נשמר במטמון במחשב');
let st=s.status().robot; ok(st.has&&st.ver===3&&st.mine&&st.srv,'מצב: יש רובוט, גרסה 3, של הבעלים');
let g=s.robotGet(); ok(g.ok&&g.ver===3&&g.glb.equals(G)&&g.data.format==='apollo9662-robot/1','הדף מקבל את הנתונים והמודל');

// גרסה חדשה מחליפה ומוחקת את הישנה
calls.length=0;
r=await s.robotPush(JSON.stringify(Object.assign({},D,{version:4})),G);
ok(r.ok&&calls.some(c=>c[0]==='up'&&c[1]==='DELETE'&&c[2]===T+'/robot-v3.glb'),'גרסה 4 עולה, והקובץ של גרסה 3 נמחק מהאחסון');

// v83: הקובץ הישן נמחק לפי הנתיב שבשרת עכשיו, לא לפי המטמון (מטמון ישן או חסר)
s.robot=Object.assign({},s.robot,{path:T+'/robot-v1.glb'});
calls.length=0; r=await s.robotPush(JSON.stringify(Object.assign({},D,{version:4})),G);
ok(r.ok&&!calls.some(c=>c[0]==='up'&&c[1]==='DELETE'),'אותה גרסה בשרת — לא מוחקים כלום, גם כשהמטמון מצביע על קובץ אחר');
// v86: שגיאה בקריאת הנתיב שבשרת — לא נחשבת ״אין קובץ ישן״; אחרי העלאה מוצלחת כל מודל אחר בתיקייה נמחק
{ const rp=s.rpc, cw0=console.warn, warns=[]; console.warn=(...a)=>warns.push(a.join(' '));
  store[T+'/robot-v1.glb']=G; store[T+'/robot-v2.glb']=G;
  let first=true; s.rpc=async(fn,a)=>{ if(fn==='bb_team_robot_get'&&first){ first=false; const e=new Error('network down'); e.status=0; throw e; } return rp(fn,a); };
  try{ const p0=await s.robotSrvPath(); ok(p0===null&&warns.some(w=>/robotSrvPath/.test(w)),'robotSrvPath: שגיאה → null (לא ״אין קובץ״), ונרשמת ביומן');
    first=true; calls.length=0; r=await s.robotPush(JSON.stringify(Object.assign({},D,{version:8})),G);
    const dels=calls.filter(c=>c[0]==='up'&&c[1]==='DELETE').map(c=>c[2]).sort();
    ok(r.ok&&dels.join()===[T+'/robot-v1.glb',T+'/robot-v2.glb',T+'/robot-v4.glb'].join()&&Object.keys(store).filter(k=>k.startsWith(T+'/')).join()===T+'/robot-v8.glb',
      'אחרי העלאה: כל המודלים הישנים בתיקייה נמחקים, רק החדש נשאר ('+dels.map(x=>x.split('/')[1]).join(', ')+')');
    /* רשימה שנכשלת — ההעלאה עדיין מצליחה */
    const rl=s.robotList; s.robotList=async()=>{ throw new Error('list failed'); }; warns.length=0;
    r=await s.robotPush(JSON.stringify(Object.assign({},D,{version:9})),G); s.robotList=rl;
    ok(r.ok&&warns.some(w=>/robotList/.test(w)),'הרשימה נכשלת — ההעלאה מצליחה, והשגיאה ביומן');
    /* חבר רגיל לא מוחק */
    s.team.team.owner=V; calls.length=0; const n=await s.robotPrune(null); s.team.team.owner=U;
    ok(n===0&&!calls.length,'ניקוי — רק הבעלים');
  } finally { s.rpc=rp; console.warn=cw0; }
  await s.robotPush(JSON.stringify(Object.assign({},D,{version:4})),G); ok(Object.keys(store).filter(k=>k.startsWith(T+'/')).join()===T+'/robot-v4.glb','(חזרה לגרסה 4)'); }
// v83: גודל הנתונים נבדק בבתים לפני ההעלאה (עברית = שני בתים לתו)
calls.length=0; r=await s.robotPush(JSON.stringify(Object.assign({},D,{version:4,notes:['א'.repeat(300*1024)]})),G);
ok(!r.ok&&/גדול מדי/.test(r.why)&&!calls.some(c=>c[0]==='up'),'נתונים מעל 512 ק״ב בבתים — לא מעלים את המודל ('+(r.why||'')+')');

// משיכה: אותה גרסה — בלי הורדה; גרסה חדשה בשרת — מורידים
calls.length=0; r=await s.robotPull(); ok(r.ok&&r.same&&!calls.some(c=>c[0]==='down'),'אותה גרסה — לא מורידים שוב');
srv=Object.assign({},srv,{ver:5,path:T+'/robot-v5.glb',updated_at:'2026-01-02T00:00:00Z'}); store[T+'/robot-v5.glb']=G;
calls.length=0; r=await s.robotPull(); ok(r.ok&&r.ver===5&&calls.some(c=>c[0]==='down'&&c[1]===T+'/robot-v5.glb')&&s.status().robot.ver===5,'גרסה חדשה בשרת — מורידים ושומרים');
// v84: כיול של הקבוצה — רק הבעלים, רק מספרים, נשמר עם אותו מודל; חברים מקבלים בלי להוריד את המודל שוב
{ const own0=s.team.team.owner; s.team.team.owner=V; calls.length=0;
  r=await s.robotCal({feed_s:0.3}); ok(!r.ok&&!calls.length,'כיול: מי שלא פתח את הקבוצה לא שומר');
  s.team.team.owner=own0;
  r=await s.robotCal({feed_s:'x'}); ok(!r.ok&&!calls.length,'כיול: ערך שאינו מספר נדחה');
  r=await s.robotCal({'Bad-Key':1}); ok(!r.ok&&!calls.length,'כיול: שם שדה לא תקין נדחה');
  r=await s.robotCal({feed_s:0.3,spinup_s:1.1});
  const set=calls.find(c=>c[1]==='bb_team_robot_set');
  ok(r.ok&&set&&set[2].p_ver===5&&set[2].p_path===T+'/robot-v5.glb'&&set[2].p_data.cal.feed_s===0.3&&!calls.some(c=>c[0]==='up'),'כיול: נשמר עם אותה גרסה ואותו מודל, בלי העלאה');
  ok(s.robotGet().data.cal.spinup_s===1.1,'כיול: נשמר גם במחשב');
  srv=Object.assign({},srv,{data:Object.assign({},srv.data,{cal:{feed_s:0.5}}),updated_at:'2026-01-03T00:00:00Z'});
  calls.length=0; r=await s.robotPull(); ok(r.ok&&r.cal&&!calls.some(c=>c[0]==='down')&&s.robotGet().data.cal.feed_s===0.5,'כיול: חבר מקבל את הכיול החדש בלי להוריד את המודל');
  r=await s.robotCal({}); ok(r.ok&&!('cal' in s.robotGet().data),'כיול: חזרה לערכי הקובץ מוחקת את הכיול'); }
srv=Object.assign({},srv,{ver:6,path:'other-team/robot-v6.glb',updated_at:'x'});
r=await s.robotPull(); ok(!r.ok&&s.status().robot.ver===5,'נתיב של קבוצה אחרת לא יורד');
store[T+'/robot-v7.glb']=Buffer.from('broken');
srv=Object.assign({},srv,{ver:7,path:T+'/robot-v7.glb',updated_at:'y'});
r=await s.robotPull(); ok(!r.ok&&/פגום/.test(r.why)&&s.status().robot.ver===5,'מודל פגום לא נשמר');

// חבר רגיל: רואה, לא מוחק
s.team.team.owner=V; st=s.status().robot; ok(st.has&&!st.mine,'חבר רגיל: רואה, לא שלו');
r=await s.robotClear(); ok(!r.ok,'חבר רגיל לא מוחק');
s.team.team.owner=U;

// קבוצה אחרת במטמון — הדף לא מקבל
const tid=s.team.id; s.team.id='00000000-0000-0000-0000-00000000aa02'; ok(!s.robotGet().ok,'החשבון בקבוצה אחרת — הדף לא מקבל את הרובוט מהמטמון'); s.team.id=tid;

// שרת בלי v82_team_robot.sql
const s2=new Sync(null,fs.mkdtempSync(path.join(os.tmpdir(),'bb82b-')),{}); s2.sess=s.sess; s2.team=JSON.parse(JSON.stringify(s.team));
s2.rpc=async()=>{ const e=new Error('Could not find the function public.bb_team_robot_get'); e.status=404; throw e; };
r=await s2.robotPull(); ok(r&&r.missing&&s2.status().robot.srv===false,'שרת בלי הקובץ: ״צריך להריץ את v82_team_robot.sql״');

// v83: חשבון חסום — המטמון נמחק
{ const rp=s.rpc; s.rpc=async fn=>{ const e=new Error('blocked'); e.status=400; throw e; };
  ok(fs.existsSync(path.join(dir,'team-robot','robot.glb')),'(יש מטמון לפני החסימה)');
  r=await s.robotPull(); ok(r&&!r.ok&&r.blocked&&!fs.existsSync(path.join(dir,'team-robot'))&&!s.robotGet().ok,'חשבון חסום: המטמון נמחק מהמחשב');
  s.rpc=rp; srv=Object.assign({},srv,{ver:5,path:T+'/robot-v5.glb',updated_at:'z'}); await s.robotPull(); ok(s.robotGet().ok,'(חזר אחרי שהחסימה הוסרה)'); }

// הרובוט נמחק בשרת — נמחק גם במחשב
srv=null; r=await s.robotPull(); ok(r.ok&&!r.has&&!fs.existsSync(path.join(dir,'team-robot')),'נמחק בשרת — נמחק גם מהמחשב');
// יציאה מהקבוצה / התנתקות — המטמון נמחק
await s.robotPush(J,G); ok(fs.existsSync(path.join(dir,'team-robot','robot.glb')),'(שוב במטמון)');
s.team=null; s.saveTeam(); ok(!fs.existsSync(path.join(dir,'team-robot'))&&!s.robotGet().ok,'בלי קבוצה (יציאה, התנתקות, חשבון אחר) — המטמון נמחק');
// אחרי הפעלה מחדש — המטמון נקרא
s.team={id:T,team:{id:T,owner:U}}; await s.robotPush(J,G);
const s3=new Sync(null,dir,{}); s3.sess=s.sess; s3.team=s.team; ok(s3.robotGet().ok&&s3.status().robot.has,'אחרי הפעלה מחדש: המטמון נטען');

fs.rmSync(dir,{recursive:true,force:true});
console.log(`v82_robot_sync: ${pass} עברו, ${fail} נכשלו`); if(fail){ console.log(fails.join('\n')); process.exit(1); }
