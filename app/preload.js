/* BIOBUZZ — הגשר בין הסימולטור לאפליקציה.
   לפני שהסימולטור עולה: הנתונים של הנהג הפעיל נכתבים לאחסון של הדף. */
"use strict";
const { contextBridge, ipcRenderer } = require("electron");
/* חלון השידור (מסך שני) הוא דף ריק שהסימולטור מצייר אליו — בלי גשר ובלי נתונים */
if (!/^file:/.test(String(window.location.href))) return;
const KEYRE = /^(bb|biobuzz)/i;
const boot = ipcRenderer.sendSync("bb:boot");
/* v63: התהליך הראשי עונה רק לדף של הסימולטור */
if (!boot || typeof boot !== "object") return;
try {
  const ls = window.localStorage, rm = [];
  for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && KEYRE.test(k)) rm.push(k); }
  rm.forEach(k => ls.removeItem(k));
  for (const k in boot.kv) ls.setItem(k, boot.kv[k]);
} catch (e) { console.error("bbApp preload", e); }

const PID = boot.profile && typeof boot.profile.id === "string" ? boot.profile.id : undefined;
contextBridge.exposeInMainWorld("bbApp", {
  version: boot.version, dataDir: boot.dataDir, firstRun: boot.firstRun, test: !!boot.test,
  /* 1.14 (v73 legal): ההסכמה לתנאים במחשב הזה {v, at} */
  legal: boot.legal && typeof boot.legal === "object" ? { v: String(boot.legal.v || ""), at: +boot.legal.at || 0 } : null,
  legalAck: v => ipcRenderer.invoke("bb:legalAck", String(v || "")),
  /* v63: האסימון לגשר המובנה (חיבור ״sim״/״host״) — חדש בכל הפעלה */
  bridgeTok: String(boot.bridgeTok || ""),
  profile: boot.profile, profilesAtBoot: boot.profiles, backupsAtBoot: boot.backups,
  /* 1.12.5: כל כתיבה עם הנהג שבשבילו הדף נטען (התהליך הראשי זורק כתיבה של דף ישן) */
  kvSet: (k, v) => { if (KEYRE.test(k)) ipcRenderer.send("bb:kvSet", String(k), String(v), PID); },
  kvRemove: k => { if (KEYRE.test(k)) ipcRenderer.send("bb:kvRemove", String(k), PID); },
  kvClear: () => ipcRenderer.send("bb:kvClear", PID),
  flush: () => ipcRenderer.sendSync("bb:flush"),
  bugSend: row => ipcRenderer.invoke("bb:bugSend", row),
  shot: () => ipcRenderer.invoke("bb:shot"),
  ready: () => ipcRenderer.send("bb:ready"),
  profiles: () => ipcRenderer.invoke("bb:profiles"),
  profileAdd: (name, emoji, color, local) => ipcRenderer.invoke("bb:profileAdd", String(name || ""), emoji, color, !!local),
  profileUpdate: (id, patch) => ipcRenderer.invoke("bb:profileUpdate", id, patch),
  profileRemove: id => ipcRenderer.invoke("bb:profileRemove", id),
  profileSwitch: id => ipcRenderer.invoke("bb:profileSwitch", id),
  firstRunDone: () => ipcRenderer.invoke("bb:firstRunDone"),
  matchAdd: m => ipcRenderer.invoke("bb:matchAdd", m, PID),
  matches: id => ipcRenderer.invoke("bb:matches", id),
  /* v74 U6: שידורים חוזרים של הנהג הזה — רק במחשב */
  replayList: () => ipcRenderer.invoke("bb:replayList", PID),
  replayGet: at => ipcRenderer.invoke("bb:replayGet", PID, +at),
  replayPut: rec => ipcRenderer.invoke("bb:replayPut", PID, rec),
  replayStar: (at, on) => ipcRenderer.invoke("bb:replayStar", PID, +at, !!on),
  replayClear: () => ipcRenderer.invoke("bb:replayClear", PID),
  team: () => ipcRenderer.invoke("bb:team"),
  openData: () => ipcRenderer.invoke("bb:openData"),
  backupNow: () => ipcRenderer.invoke("bb:backupNow"),
  teamExport: () => ipcRenderer.invoke("bb:teamExport"),
  teamImport: txt => ipcRenderer.invoke("bb:teamImport", txt),
  importBackup: txt => ipcRenderer.invoke("bb:importBackup", txt),
  bridgeStatus: () => ipcRenderer.invoke("bb:bridgeStatus"),
  saveVideo: (buf, name) => ipcRenderer.invoke("bb:saveVideo", buf, String(name || "")),
  showFile: f => ipcRenderer.invoke("bb:showFile", String(f || "")),
  openVideos: () => ipcRenderer.invoke("bb:openVideos"),
  adbPull: ip => ipcRenderer.invoke("bb:adbPull", String(ip || "")),
  /* חשבון וסנכרון */
  acctStatus: () => ipcRenderer.invoke("bb:acctStatus"),
  acctSignIn: (email, pw) => ipcRenderer.invoke("bb:acctSignIn", String(email || ""), String(pw || "")),
  acctSignUp: (email, pw, meta) => ipcRenderer.invoke("bb:acctSignUp", String(email || ""), String(pw || ""),
    meta && typeof meta === "object" ? { tos_v: String(meta.tos_v || ""), age_bracket: String(meta.age_bracket || ""), guardian_ok: meta.guardian_ok === true } : null),
  /* 1.14 (v73 legal): אישור תנאים מעודכנים, הורדת הנתונים מהענן, מחיקת החשבון, ומחיקה מקומית אחרי מחיקת חשבון */
  /* 1.14 (legalfix): לחשבון מלפני 1.14 — גם טווח הגיל (אותו סינון כמו בהרשמה) */
  acctTos: (v, meta) => ipcRenderer.invoke("bb:acctTos", String(v || ""),
    meta && typeof meta === "object" ? { age_bracket: String(meta.age_bracket || ""), guardian_ok: meta.guardian_ok === true } : null),
  wipeBackups: () => ipcRenderer.invoke("bb:wipeBackups"),
  acctExport: () => ipcRenderer.invoke("bb:acctExport"),
  acctDelete: () => ipcRenderer.invoke("bb:acctDelete"),
  wipeLocal: () => ipcRenderer.invoke("bb:wipeLocal"),
  /* v74: ״לא, להשאיר״ אחרי מחיקת חשבון (P3), וארכיון המשחקים של הנהג באיפוס המלא (P2) */
  keepLocal: () => ipcRenderer.invoke("bb:keepLocal"),
  wipeMatches: () => ipcRenderer.invoke("bb:wipeMatches", PID),
  acctRecover: email => ipcRenderer.invoke("bb:acctRecover", String(email || "")),
  acctSignOut: () => ipcRenderer.invoke("bb:acctSignOut"),
  teamCall: (what, a, b) => ipcRenderer.invoke("bb:teamCall", String(what || ""), String(a || ""), String(b || "")),
  /* v82: הרובוט האמיתי של הקבוצה — קריאה לכל חבר; ייבוא ומחיקה רק לבעלים (השרת בודק) */
  teamRobot: () => ipcRenderer.invoke("bb:teamRobot"),
  teamRobotImport: () => ipcRenderer.invoke("bb:teamRobotImport"),
  teamRobotClear: () => ipcRenderer.invoke("bb:teamRobotClear"),
  teamRobotCal: (cal) => ipcRenderer.invoke("bb:teamRobotCal", cal),
  syncNow: () => ipcRenderer.invoke("bb:syncNow"),
  acctName: n => ipcRenderer.invoke("bb:acctName", String(n || "")),
  /* v78: מצב סקאוטינג — רק למנהלים. scoutAdmin(true) בודק בשרת; בלי — מהמטמון (14 יום, לכל חשבון) */
  scoutAdmin: refresh => ipcRenderer.invoke("bb:scoutAdmin", refresh === true),
  scoutAdmins: () => ipcRenderer.invoke("bb:scoutAdmins"),
  scoutAdminAdd: email => ipcRenderer.invoke("bb:scoutAdminAdd", String(email || "")),
  scoutAdminRemove: uid => ipcRenderer.invoke("bb:scoutAdminRemove", String(uid || "")),
  /* רק בעלים: canInvite / owner — true, false או null (בלי שינוי) */
  scoutAdminSet: (uid, canInvite, owner) => ipcRenderer.invoke("bb:scoutAdminSet", String(uid || ""),
    canInvite === true ? true : canInvite === false ? false : null, owner === true ? true : owner === false ? false : null),
  /* v81: לוח מנהל (רק למנהלים — השרת בודק בכל קריאה), והודעות לכל המשתמשים */
  admin: (op, a) => ipcRenderer.invoke("bb:admin", String(op || ""), a && typeof a === "object" ? a : {}),
  notices: () => ipcRenderer.invoke("bb:notices"),
  /* בינה מלאכותית — המפתח נכנס פעם אחת ולא חוזר לדף */
  aiStatus: () => ipcRenderer.invoke("bb:aiStatus"),
  aiSetKey: k => ipcRenderer.invoke("bb:aiSetKey", String(k || "")),
  aiClear: () => ipcRenderer.invoke("bb:aiClear"),
  aiAck18: on => ipcRenderer.invoke("bb:aiAck18", !!on),
  aiCheck: () => ipcRenderer.invoke("bb:aiCheck"),
  aiDrills: () => ipcRenderer.invoke("bb:aiDrills"),
  aiAsk: (kind, o) => ipcRenderer.invoke("bb:aiAsk", String(kind || ""), o),
  onSync: cb => { ipcRenderer.on("bb:sync", (e, d) => { try { cb(d); } catch (err) {} }); },
  /* עדכונים */
  updCheck: () => ipcRenderer.invoke("bb:updCheck"),
  updInstall: () => ipcRenderer.invoke("bb:updInstall"),
  updState: () => ipcRenderer.invoke("bb:updState"),
  onUpd: cb => { ipcRenderer.on("bb:upd", (e, d) => { try { cb(d); } catch (err) {} }); },
  openUrl: url => ipcRenderer.invoke("bb:openUrl", String(url || ""))
});
