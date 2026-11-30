// v87 — ההודעות של 04 מ-14.11 עד 21.11.2026: קוד חיבור גרסה 2 (אסימון, sim_read כל דקה), קוד של 6 ספרות (sim_pair),
// bad_token ← ״להקליד 6 ספרות חדשות״, ושדות החוזה החדשים (shoot_balls, current_match, nectar_hive, major_fouls, תקלה/ניתוק, תגיות).
// הענן מדומה מקומית: יירוט בקשות ב-Playwright (page.route) — בלי רשת אמיתית.
import {open,ok,done,realErrs} from './h.mjs';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const EVENT=JSON.parse(fs.readFileSync(path.join(HERE,'fixtures/scout04-event.json'),'utf8'));
const {browser,page,errs}=await open({play:true});
const E=(f,a)=>page.evaluate(f,a);
const CLOUD='https://hfrikgkjkkpnvmxsapbl.supabase.co', MOCK='https://mock-scout.supabase.co';
const TOK='Tok1234567890abcdefghijklmn', TOK2='Tok2234567890abcdefghijklmn';

/* ── ענן מדומה ── */
const SRV={reads:[], pairs:[], other:[], tokens:{[TOK]:1}, pins:{'482913':{token:TOK2,event:'DEMO90001'}}, curMatch:3};
const meta=()=>{ const m=JSON.parse(JSON.stringify(EVENT)); const teams=m.robots.map(r=>r.team);
  return {data:{format:m.format,version:m.version,generated_at:m.generated_at,event:m.event,event_code:'DEMO90001',units:m.units,schedule:m.schedule,teams,current_match:SRV.curMatch},updated_at:new Date().toISOString()}; };
const profiles=()=>EVENT.robots.map(r=>({team:r.team,data:Object.assign({},r,{alliance:undefined}),updated_at:new Date().toISOString()}));
const json=(route,status,body)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
for(const base of [CLOUD,MOCK]) await page.route(base+'/**',async route=>{
  const rq=route.request(), u=new URL(rq.url()), h=rq.headers();
  if(rq.method()==='OPTIONS') return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET'}});
  let b={}; try{ b=JSON.parse(rq.postData()||'{}'); }catch(e){}
  if(u.pathname==='/rest/v1/rpc/sim_read'){ SRV.reads.push({base:u.origin,h:{apikey:h.apikey,auth:h.authorization},b});
    if(!SRV.tokens[b.tok]) return json(route,400,{code:'P0001',details:null,hint:null,message:'bad_token'});
    return json(route,200,{meta:meta(),profiles:profiles()}); }
  if(u.pathname==='/rest/v1/rpc/sim_pair'){ SRV.pairs.push({base:u.origin,h:{apikey:h.apikey,auth:h.authorization},b});
    if(b.pin==='222222') return json(route,200,{error:'expired'});
    const p=SRV.pins[b.pin]; if(!p) return json(route,200,{error:'bad_pin'});
    delete SRV.pins[b.pin]; SRV.tokens[p.token]=1; return json(route,200,p); }
  SRV.other.push(u.pathname); return json(route,404,{message:'not found'});
});
await E(()=>{ window.__mk=async(o,v)=>{ const cs=new CompressionStream('deflate-raw'), w=cs.writable.getWriter(); w.write(new TextEncoder().encode(JSON.stringify(o))); w.close();
  const u=new Uint8Array(await new Response(cs.readable).arrayBuffer()); let b=''; for(const x of u) b+=String.fromCharCode(x);
  return 'A9662C:'+(v||2)+':'+btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
  window.__ws=0; const W=window.WebSocket; window.WebSocket=function(...a){ window.__ws++; return new W(...a); }; window.WebSocket.prototype=W.prototype; });
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(f,ms=4000)=>{ const t0=Date.now(); while(Date.now()-t0<ms){ if(await E(f)) return true; await wait(80); } return false; };

/* ── 1. הקוד הציבורי: המפתח שבדף הוא של התפקיד anon (החלטה 03) ── */
const src=fs.readFileSync(path.join(HERE,'../biobuzz-sim.html'),'utf8');
{ const m=/const SCTL_CLOUD=\{url:"([^"]+)",\s*key:"([^"]+)"\}/.exec(src); const pl=m&&JSON.parse(Buffer.from(m[2].split('.')[1],'base64url').toString());
  ok(m&&m[1]===CLOUD&&pl&&pl.role==='anon'&&pl.ref==='hfrikgkjkkpnvmxsapbl','הכתובת והמפתח הציבורי של 04 בדף — המפתח הוא anon ('+(pl&&pl.role)+')');
  ok(!/service_role/.test(src.replace(/\/\*[\s\S]*?\*\//g,'')),'אין בדף מפתח service_role'); }

/* ── 2. קוד חיבור גרסה 2 ── */
let r=await E(async T=>{ const S=__sim, G={url:'https://mock-scout.supabase.co',key:'anon-key',token:T,event:'DEMO90001'};
  const o=await S.sctlConn(' '+await __mk(G)+'\n');
  const bad=[]; for(const [n,x] of [['short token',{...G,token:'short'}],['symbols',{...G,token:'Tok12345678901234567890!!'}],['no token',{...G,token:undefined}],['http',{...G,url:'http://evil.example.test'}],['no key',{...G,key:''}]])
    if(await S.sctlConn(await __mk(x))) bad.push(n);
  const v1=await S.sctlConn(await __mk({url:G.url,key:'k',email:'reader@example.test',pw:'pw',event:'X'},1));
  const v1as2=await S.sctlConn(await __mk({url:G.url,key:'k',email:'reader@example.test',pw:'pw',event:'X'},2));
  return {o,bad,v1,v1as2}; },TOK);
ok(r.o&&r.o.url===MOCK&&r.o.key==='anon-key'&&r.o.token===TOK&&r.o.event==='DEMO90001'&&!('pw' in r.o),'A9662C:2 — מחזיר כתובת, מפתח, אסימון ותחרות (בלי סיסמה)');
ok(!r.bad.length,'גרסה 2 נדחית: אסימון קצר, תווים אסורים, בלי אסימון, http, בלי מפתח'+(r.bad.length?' — עברו: '+r.bad:''));
ok(r.v1&&r.v1.pw==='pw'&&!r.v1as2,'A9662C:1 (עם סיסמה) עדיין עובד; פרטים של גרסה 1 עם הקידומת של 2 — נדחים');

/* בלי הרשאת מנהל — לא קוראים, לא מצמידים */
r=await E(async()=>{ const S=__sim; const a=await S.sctlPair('482913'); return {a,msg:S.SCTL.pinMsg,cfg:localStorage.getItem('a9662-sim-cfg')}; });
ok(!r.a&&/רק למנהל/.test(r.msg)&&!r.cfg&&SRV.pairs.length===0,'בלי הרשאת מנהל סקאוטינג — 6 הספרות לא נשלחות לענן');

/* עם הרשאה: קוד גרסה 2 → sim_read עם האסימון */
r=await E(async T=>{ const S=__sim; S.scoutAdminSet(true); S.sctClear(true); const ok=await S.sctlConnUse(await __mk({url:'https://mock-scout.supabase.co',key:'anon-key',token:T,event:'DEMO90001'}));
  return {ok,cfg:JSON.parse(localStorage.getItem('a9662-sim-cfg')||'null')}; },TOK);
ok(r.ok&&r.cfg&&r.cfg.token===TOK&&!r.cfg.pw,'קוד גרסה 2: נשמרו כתובת, מפתח ואסימון — בלי סיסמה');
await until(()=>__sim.SCT.pack&&__sim.SCTL.src==='poll');
r=await E(()=>({src:__sim.SCTL.src,n:__sim.SCT.pack&&__sim.SCT.pack.n,cur:__sim.SCT.pack&&__sim.SCT.pack.cur,code:__sim.SCT.pack&&__sim.SCT.pack.code,ws:window.__ws,st:__sim.sctlStatusHTML()}));
const rd=SRV.reads[0]||{};
ok(r.src==='poll'&&r.n===EVENT.robots.length&&r.code==='DEMO90001','sim_read: הפרופילים נטענו ('+r.n+' רובוטים, '+r.src+')');
ok(rd.base===MOCK&&rd.h.apikey==='anon-key'&&rd.h.auth==='Bearer anon-key'&&rd.b.tok===TOK&&rd.b.ev==='DEMO90001','sim_read: POST עם apikey ו-Authorization של המפתח הציבורי, והגוף {tok, ev}');
ok(r.cur===3,'current_match מ-sim_meta נקרא (המאץ׳ הנוכחי: '+r.cur+')');
ok(r.ws===0&&/מתעדכן כל דקה/.test(r.st),'עם אסימון אין ערוץ חי — ״מתעדכן כל דקה״ (ניסיונות ערוץ: '+r.ws+')');
ok(SRV.reads.length===1,'רק קריאה אחת בהתחלה (הבאה אחרי דקה) — '+SRV.reads.length);
/* מאץ׳ חדש התחיל: current_match עולה → החתימה משתנה */
SRV.curMatch=5; await E(()=>__sim.sctlPull('poll')); r=await E(()=>__sim.SCT.pack.cur);
ok(r===5,'current_match שהשתנה בענן — נכנס ('+r+')');

/* ── 3. bad_token ── */
await E(()=>{ __sim.SCTL.open=false; __sim.sctOpen(); }); await wait(200);
delete SRV.tokens[TOK]; const n0=SRV.reads.length;
await E(()=>__sim.sctlPull('poll')); await wait(150);
r=await E(()=>{ const S=__sim; S.sctUI(); const pin=document.getElementById('sctlPinIn'), d=document.getElementById('sctCloudD'), msg=document.getElementById('sctlPinMsg');
  return {bad:S.SCTL.badTok,pinMsg:S.SCTL.pinMsg,err:S.SCTL.err,open:!!d&&d.open,pin:!!pin&&pin.getClientRects().length>0,msg:msg&&msg.textContent,cfg:JSON.parse(localStorage.getItem('a9662-sim-cfg')||'null'),pack:!!S.SCT.pack}; });
ok(r.bad&&r.pinMsg==='הסקאוטינג החליף קוד. להקליד 6 ספרות חדשות'&&/להקליד 6 ספרות חדשות/.test(r.msg||''),'bad_token — ״הסקאוטינג החליף קוד. להקליד 6 ספרות חדשות״ ליד השדה');
ok(r.open&&r.pin,'bad_token — החלון של החיבור החי נפתח, ושדה 6 הספרות בו');
ok(r.cfg&&r.cfg.bad===1&&r.pack,'האסימון מסומן כפסול במחשב, והנתונים שכבר טעונים נשארים');
await E(()=>__sim.sctlPull('poll')); await E(()=>{ __sim.sctlStart(); }); await wait(300);
ok(SRV.reads.length===n0+1&&await E(()=>__sim.SCTL.badTok),'אחרי bad_token לא קוראים שוב עם האסימון הישן (גם אחרי פתיחה מחדש)');

/* ── 4. 6 ספרות ── */
r=await E(async()=>{ const S=__sim, out={};
  out.fmt=await S.sctlPair('12345'); out.fmtMsg=S.SCTL.pinMsg;
  out.bad=await S.sctlPair('111111'); out.badMsg=S.SCTL.pinMsg;
  out.exp=await S.sctlPair('222-222'); out.expMsg=S.SCTL.pinMsg;
  out.norm=[S.sctlPinNorm(' 482 913 '),S.sctlPinNorm('482-913'),S.sctlPinNorm('٤٨٢٩١٣'),S.sctlPinNorm('482–913')];
  return out; });
ok(!r.fmt&&/בדיוק 6 ספרות/.test(r.fmtMsg),'חמש ספרות — ״צריך בדיוק 6 ספרות״, בלי פנייה לענן');
ok(!r.bad&&r.badMsg==='הספרות לא נכונות — לבדוק ולהקליד שוב','bad_pin — ״הספרות לא נכונות״');
ok(!r.exp&&/לבקש מהמנהל קוד חדש/.test(r.expMsg),'expired — ״לבקש מהמנהל קוד חדש״');
ok(r.norm.every(x=>x==='482913'),'רווחים, מקפים וספרות ערביות יורדים לפני השליחה ('+r.norm.join(', ')+')');
ok(SRV.pairs.length===2&&SRV.pairs.every(p=>p.base===CLOUD&&p.h.apikey&&p.h.auth==='Bearer '+p.h.apikey)&&SRV.pairs[1].b.pin==='222222','sim_pair: לענן של 04, עם המפתח הציבורי בשתי הכותרות, והגוף {pin} בלי הרווחים והמקפים');
/* הצלחה דרך השדה בחלון (Enter) */
const nr=SRV.reads.length;
await E(()=>{ __sim.SCTL.open=true; __sim.sctUI(); }); await E(()=>{ const i=document.getElementById('sctlPinIn'); i.focus(); i.value='482 913'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})); });
await until(()=>!!JSON.parse(localStorage.getItem('a9662-sim-cfg')||'{}').token&&__sim.SCTL.src==='poll'&&!__sim.SCTL.badTok);
await wait(300);
r=await E(()=>({cfg:JSON.parse(localStorage.getItem('a9662-sim-cfg')||'null'),bad:__sim.SCTL.badTok,msg:__sim.SCTL.pinMsg,pin:(document.getElementById('sctlPinIn')||{}).value}));
ok(r.cfg&&r.cfg.token===TOK2&&r.cfg.event==='DEMO90001'&&r.cfg.url===CLOUD&&!r.cfg.bad,'6 ספרות נכונות (עם רווח, Enter): האסימון והתחרות נשמרו במחשב');
ok(!r.bad&&!r.msg&&r.pin==='','אחרי הצימוד: ההודעה נעלמה והשדה התרוקן');
ok(SRV.reads.length>nr&&SRV.reads[SRV.reads.length-1].b.tok===TOK2&&SRV.reads[SRV.reads.length-1].base===CLOUD,'אחרי הצימוד קוראים מ-sim_read עם האסימון החדש');
r=await E(async()=>{ const S=__sim; const a=await S.sctlPair('482913'); return {a,msg:S.SCTL.pinMsg}; });
ok(!r.a&&/לא נכונות/.test(r.msg),'אותן ספרות פעם שנייה — נדחות (לשימוש אחד)');

/* ── 5. החלון: שדה אחד גדול בראש, כל השאר מקופל ── */
r=await E(()=>{ const d=document.getElementById('sctCloudD'); if(!d) return null; const first=d.querySelector('summary').nextElementSibling;
  const more=document.getElementById('sctMoreD'), conn=document.getElementById('sctlConnIn'), man=document.getElementById('sctManD');
  return {first:first&&first.className, pinInFirst:!!(first&&first.querySelector('#sctlPinIn')), lab:first&&first.querySelector('label')&&first.querySelector('label').textContent,
    more:!!more&&!more.open, connIn:!!conn&&more.contains(conn), man:!!man&&more.contains(man), mode:document.getElementById('sctlPinIn').getAttribute('inputmode'),
    fs:parseFloat(getComputedStyle(document.getElementById('sctlPinIn')).fontSize)}; });
ok(r&&r.first==='sctPin'&&r.pinInFirst&&r.lab==='קוד של 6 ספרות'&&r.mode==='numeric'&&r.fs>=20,'בראש החלון: ״קוד של 6 ספרות״ — שדה גדול ('+(r&&r.fs)+'px) למקלדת ספרות');
ok(r&&r.more&&r.connIn&&r.man,'הקוד הארוך והפרטים הידניים — מקופלים תחת ״עוד דרכים להתחבר״');
await E(()=>{ __sim.sctlForget(); __sim.sctClear(); });

/* ── 6. החוזה: shoot_balls, nectar_hive, השדות החדשים ── */
r=await E(()=>{ const S=__sim, P=x=>S.sctProf(Object.assign({team:90001},x));
  const pol=P({declared:{shoot_balls:'pollen',shooters:1}}), both=P({declared:{shoot_balls:'both'}}), nec=P({declared:{shoot_balls:'nectar'}}), unk=P({declared:{shoot_balls:null}}), junk=P({declared:{shoot_balls:'all'}});
  const Bp=S.sctBuild(pol,0), Bb=S.sctBuild(both,0);
  const sbs=[pol,nec,both].map(p=>S.sbSummary(S.sctBehave(p)).join(' '));
  const hive=P({measured:{nectar_hive:{value:0.4,confidence:0.8,n:4}}}), sbH=S.sctBehave(hive);
  return {b:[pol.balls,both.balls,nec.balls,unk.balls,junk.balls],Bp:Bp.pollen,Bb:!!Bb.pollen,sbs,hive:[sbH.nHive,sbH.k.nHive,sbH.balls],hs:S.sbSummary(sbH).join(' '),fmt:S.sctFmt?null:null}; });
ok(r.b.join()==='pollen,both,nectar,,','declared.shoot_balls: pollen / both / nectar; null או ערך לא מוכר — לא ידוע ('+r.b.join()+')');
ok(r.Bp===true&&r.Bb===false,'״רק פולן״ — גרון של פולן בלבד בבנייה (לא בולע נקטר); ״both״ — רגיל');
ok(/רק פולן/.test(r.sbs[0])&&/רק נקטר/.test(r.sbs[1])&&!/רק /.test(r.sbs[2]),'בשורת הרובוט: ״🌼 רק פולן״ / ״🍯 רק נקטר״');
ok(r.hive[0]===0.4&&r.hive[1]===0.8&&r.hive[2]===null&&/נקטר ב־40%/.test(r.hs),'shoot_balls לא ידוע: measured.nectar_hive נקרא עם הביטחון שלו ('+r.hs+')');
/* המוח: מסנן לפי סוג הכדור */
r=await E(()=>{ const S=__sim, b=S.BOTS[0], keep=b.sbS, mk=k=>({kind:k,body:{position:{x:0,y:0,z:0}},lastBy:''}), out={};
  for(const o of ['pollen','nectar',null]){ b.sbS={only:o}; out[String(o)]=[S.v77b.v77bTakeOk(b,mk('pollen')),S.v77b.v77bTakeOk(b,mk(b.ally)),S.v77b.v77bTakeOk(b,mk(b.ally==='red'?'blue':'red'))].map(Number).join(''); }
  b.sbS=keep; return out; });
ok(r.pollen==='100'&&r.nectar==='011'&&r.null==='111','המוח אוסף רק את מה שהרובוט יורה (פולן: '+r.pollen+', נקטר: '+r.nectar+', לא ידוע: '+r.null+')');
r=await E(()=>{ const S=__sim, P=x=>S.sctProf(Object.assign({team:90002},x));
  const p=P({declared:{tips_per_match:2,shoots_other_side_after_tip:true,auto_adaptable:false},measured:{volley_cycle_s:{value:7.5,confidence:0.5,n:3},balls_per_volley:{value:3,confidence:0.5,n:3},
    minor_fouls:{value:1,confidence:1,n:5},major_fouls:{value:0.6,confidence:1,n:5},breakdown_share:{value:0.2,confidence:1,n:5},disconnect_share:{value:0.1,confidence:1,n:5},
    defended_share:{value:0.5,confidence:1,n:5},points_when_defended:{value:20,confidence:1,n:5},points_when_free:{value:45,confidence:1,n:5},points_sd:{value:9,confidence:1,n:5},points_p25:{value:22,confidence:1,n:5},
    flower_balls:{value:4,confidence:1,n:5},bottom_nectar:{value:1,confidence:1,n:5},garden_balls:{value:2,confidence:1,n:5},cell_balls:{value:3,confidence:1,n:5},
    tips_per_match:{value:1.5,confidence:1,n:5},tags:{pin:{value:0.2,confidence:1,n:5},passive:{value:0,confidence:1,n:5},bogus:{value:1}}}});
  const sb=S.sctBehave(p); return {p:[p.vcyc,p.vb,p.minF,p.majF,p.brk,p.dis,p.defd,p.pDef,p.pFree,p.psd,p.p25,p.flowerB,p.botNec,p.gardenB,p.cellB,p.tips,p.dTips,p.otherSide,p.autoAdapt],tags:p.tags,t:[sb.targets.majF,sb.k.majF,sb.targets.brk,sb.targets.dis],fmt:document.createElement('x')&&null}; });
ok(r.p.join()==='7.5,3,1,0.6,0.2,0.1,0.5,20,45,9,22,4,1,2,3,1.5,2,true,false','20 השדות החדשים נקראים (כולל היפוכים בשברים: 1.5)');
ok(JSON.stringify(r.tags)==='{"pin":0.2,"passive":0}','measured.tags — רק תשע התגיות המוכרות ('+JSON.stringify(r.tags)+')');
ok(r.t[0]===0.6&&r.t[1]===1&&r.t[2]===0.2&&r.t[3]===0.1,'major_fouls, תקלה וניתוק — עוברים למוח של הבוט');
/* חבילה מלאה עם השדות החדשים — נטענת, ושדות לא מוכרים לא מפילים */
r=await E(EV=>{ const S=__sim, o=JSON.parse(JSON.stringify(EV)); o.current_match=2; o.robots[0].declared=Object.assign({},o.robots[0].declared,{shoot_balls:'pollen',intake_side:'both',future_field:{x:1}});
  o.robots[0].measured=Object.assign({},o.robots[0].measured,{nectar_hive:{value:0.5,confidence:0.4,n:2},unknown_new:{value:3}});
  const pk=S.sctPack(o), p=pk.robots[o.robots[0].team]; return {cur:pk.cur,balls:p.balls,side:p.side,hive:p.nHive}; },EVENT);
ok(r.cur===2&&r.balls==='pollen'&&r.side===2&&r.hive===0.5,'חבילה במבנה החדש: current_match, shoot_balls, intake_side both, nectar_hive — ושדות לא מוכרים מתעלמים');

ok(SRV.other.length===0,'אין פניות לענן מחוץ ל-sim_read ו-sim_pair ('+SRV.other.join(',')+')');
ok(realErrs(errs).filter(e=>!/status of 400|status of 404/.test(e)).length===0,'אין שגיאות: '+realErrs(errs).slice(0,2).join(' | '));
await browser.close(); done('v87_scout04');
