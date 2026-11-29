/* BIOBUZZ — סנכרון בין מחשבים דרך Supabase (Auth + PostgREST), בלי ספריות חיצוניות.
   חשבון אחד (למשל של הקבוצה) = אותם נהגים, הגדרות ומאצ׳ים בכל מחשב שמתחבר.
   כללים:
   • נהג (שם/סמל/צבע) והגדרות — מי שהשתנה אחרון מנצח (meta_at / kv_at).
   • מאצ׳ים — איחוד: כל מאץ׳ שקיים באחד הצדדים מגיע לשני (מזהה = נהג + זמן).
   • מחיקת נהג — עוברת לכל המחשבים (deleted=true).
   • בלי אינטרנט הכול ממשיך לעבוד; הסנכרון הבא משלים. */
"use strict";
const fs = require("fs");
const path = require("path");
const { writeAtomic, readJSON, validId, KVAT } = require("./store");

const DEFAULT_CLOUD = {
  url: "https://somhwsjbhanyxzrxkyer.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvbWh3c2piaGFueXh6cnhreWVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA0MzAyNjUsImV4cCI6MjEwNjAwNjI2NX0.xwEQUo_RXVyMJ9_UJ7FJzKq5CHMIN5EuLM25UEaFIiE"
};
/* דף האישור באינטרנט — לשם מגיעים מהמייל (אישור חשבון, סיסמה חדשה) */
const SITE = "https://yaarilevrosen-cpu.github.io/BIOBUZZ/";
const HEB = {
  "Invalid login credentials": "המייל או הסיסמה לא נכונים",
  "Email not confirmed": "צריך לאשר את המייל קודם — חפשו מייל מ-Supabase (גם בספאם)",
  "User already registered": "כבר יש חשבון עם המייל הזה — התחברו",
  "Password should be at least 6 characters.": "הסיסמה צריכה להיות לפחות 6 תווים",
  "Unable to validate email address: invalid format": "כתובת המייל לא תקינה",
  "User is banned": "החשבון נחסם על ידי מנהל — אפשר לפנות אלינו בדיווח על באג"   /* v81 */
};
/* v60: שם החשבון שמור בשרת (user_metadata.name) — אותו שם בכל מחשב */
function userName(u) { const m = u && (u.user_metadata || u.meta); return m && typeof m.name === "string" ? m.name.trim().slice(0, 40) : ""; }
/* 1.14 (v73 legal): איזו גרסת תנאים החשבון אישר (user_metadata.tos_v). בלי תאריך לידה — רק טווח גיל בהרשמה */
const TOSV = /^\d{4}-\d\d-\d\d$/;
function userTos(u) { const m = u && (u.user_metadata || u.meta); return m && typeof m.tos_v === "string" && TOSV.test(m.tos_v) ? m.tos_v : ""; }
/* 1.14 (legalfix): טווח הגיל שנבחר בהרשמה (או באישור התנאים, לחשבון מלפני 1.14) — ״13-17״ מסתיר את הבינה המלאכותית */
const AGES = ["13-17", "18+"];
function userAge(u) { const m = u && (u.user_metadata || u.meta); return m && AGES.includes(m.age_bracket) ? m.age_bracket : ""; }
/* הפונקציה עוד לא קיימת בשרת (v73_privacy.sql לא הורץ) — PostgREST מחזיר 404 / PGRST202 */
function noFn(e) { const m = String(e && e.message || "") + " " + JSON.stringify(e && e.body || ""); return !!e && (e.status === 404 || /PGRST202|Could not find the function/i.test(m)); }
const TOS_WAIT = "עדכנו את תנאי השימוש ומדיניות הפרטיות — הסנכרון מושהה עד שמאשרים בחלונית החשבון";
/* מה שנשלח בהרשמה — רק השדות האלה, ורק בצורה הזו */
function signupMeta(meta) {
  meta = meta && typeof meta === "object" ? meta : {};
  const v = typeof meta.tos_v === "string" && TOSV.test(meta.tos_v) ? meta.tos_v : "";
  if (!v) return { why: "צריך לאשר את תנאי השימוש ומדיניות הפרטיות לפני פתיחת חשבון" };
  const age = meta.age_bracket;
  if (age === "u13") return { why: "חשבון בענן פתוח מגיל 13 — אפשר להשתמש בסימולטור בלי חשבון" };
  if (age !== "13-17" && age !== "18+") return { why: "צריך לאשר את תנאי השימוש ומדיניות הפרטיות לפני פתיחת חשבון" };
  if (age === "13-17" && meta.guardian_ok !== true) return { why: "מתחת לגיל 18 צריך הסכמה של הורה או אפוטרופוס" };
  return { data: { tos_v: v, tos_at: new Date().toISOString(), age_bracket: age, guardian_ok: age === "13-17" ? true : null } };
}
/* 1.12.4: מה שהשרת ידחה בכל מקרה (v63_security.sql) — מסננים לפני השליחה, ושורה שבכל זאת נדחתה לא תוקעת את כל הסנכרון */
const MATCH_MAX = 250000;            /* bb_matches_size_ok: pg_column_size(data) <= 262144 */
const KV_MAX = 1400000;              /* bb_profiles_size_ok: pg_column_size(kv) <= 1500000 (1.12.5, v72_security.sql; לפני כן 2000000) */
const AT_MAX = 4102444800000;        /* שנת 2100 — at הוא bigint; 1e300 נכשל */
const cut = (v, n) => typeof v === "string" ? Array.from(v).slice(0, n).join("") : null;
function cleanColor(c) { return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : null; }
function matchOk(m) { return !!m && typeof m === "object" && isFinite(m.at) && +m.at > 0 && +m.at < AT_MAX; }
/* הנתונים של מאץ׳ לענן: גדול מדי — בלי מסלול הירי והכדורים (sh/bl); עדיין גדול — לא עולה */
function matchData(m) {
  let j = JSON.stringify(m); if (Buffer.byteLength(j) <= MATCH_MAX) return m;
  const o = Object.assign({}, m); delete o.sh; delete o.bl; j = JSON.stringify(o);
  return Buffer.byteLength(j) <= MATCH_MAX ? o : null;
}
/* דחייה של השרת (לא תקלת רשת / אסימון) — השורה עצמה לא תקינה */
/* v74 (P8): כמה פעמים מנסים מחיקת נהג שהשרת דוחה לפני שמוותרים */
const TOMB_TRIES = 5;
const rejected = e => e && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 408 && e.status !== 429;
/* שדות הסיכום של מאץ׳ של חבר קבוצה (store.summarize) — לא את כל המאץ׳ */
/* 1.13: גם סוג המשחק (תרגיל/אתגר לא נספרים בסיכום), רמת הבוטים, ושיא תרגיל (drill + dv) */
const TEAM_FIELDS = ["win", "my", "shots", "hits", "avgCycle", "fouls", "park", "autoPts", "kind", "skill", "drill", "dv"];
const TEAM_PAGE = 500;               /* לכל חבר בכל סנכרון; הבא ממשיך מאיפה שעצר */
/* 1.12.5: הודעת השרת כשהחשבון הגיע לתקרת האחסון (v72_security.sql) */
const QUOTA = /bb quota/i;
/* v78: מצב ״סקאוטינג״ — רק לחשבונות שהם מנהלי סקאוטינג (supabase/v78_scout_admins.sql).
   התשובה של השרת נשמרת במחשב לכל חשבון (uid) בנפרד, כדי שהמצב יעבוד גם בלי אינטרנט בתחרות:
   תקפה 14 יום מהבדיקה המוצלחת האחרונה. חשבון אחר לא יורש אותה; התנתקות / החלפת חשבון / מחיקת חשבון — נמחקת.
   זה גבול של גישה ונוחות (מי רואה את המצב), לא הגנה על הנתונים — אותם שומר חשבון הקריאה של 04. */
const SCOUT_TTL = 14 * 864e5;
const SCOUT_SQL = "צריך להריץ את v78_scout_admins.sql בשרת";
const SCOUT_IN = "צריך להתחבר לחשבון קודם";
const UUIDRE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NETRE = /fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|network|timeout/i;
const offline = e => !!e && !e.status && NETRE.test(String(e.message || ""));
/* v78: הודעה ברורה לכל תשובה של פונקציות המנהלים */
function scoutWhy(e) {
  const m = String(e && e.message || "") + " " + JSON.stringify(e && e.body || "");
  if (noFn(e)) return SCOUT_SQL;
  if (/already_admin/.test(m)) return "החשבון הזה כבר מנהל";   /* v81 */
  if (/no_account/.test(m)) return "אין חשבון עם המייל הזה — קודם פותחים חשבון באפליקציה, ואז מוסיפים";
  if (/last_owner/.test(m)) return "אי אפשר להסיר את הבעלים האחרון או להפוך אותו למנהל רגיל";
  if (/last_admin/.test(m)) return "אי אפשר להסיר את המנהל האחרון — קודם מוסיפים מנהל אחר";
  if (/not_allowed_remove/.test(m)) return "אפשר להסיר רק מנהלים שהוספת בעצמך";
  if (/not_allowed/.test(m)) return "רק הבעלים או מי שקיבל הרשאה יכולים להוסיף מנהלים";
  if (/not_owner/.test(m)) return "רק הבעלים יכולים לשנות הרשאות של מנהלים";
  if (/not_found/.test(m)) return "החשבון הזה כבר לא ברשימת המנהלים";
  if (/not_admin/.test(m)) return "רק מנהל סקאוטינג יכול לעשות את זה";
  if (/not signed in/.test(m)) return SCOUT_IN;
  if (offline(e)) return "אין חיבור לאינטרנט — ניהול המנהלים צריך רשת";
  return heb(e && e.message);
}
/* v81: לוח מנהל (supabase/v81_admin.sql) — הודעה ברורה לכל תשובה של הפונקציות */
const ADMIN_SQL = "צריך להריץ את v81_admin.sql בשרת";
const BLOCKED = "החשבון נחסם על ידי מנהל";
function adminWhy(e) {
  const m = String(e && e.message || "") + " " + JSON.stringify(e && e.body || "");
  if (noFn(e)) return ADMIN_SQL;
  if (/not_owner/.test(m)) return "רק הבעלים יכולים לעשות את זה";
  if (/not_admin/.test(m)) return "רק מנהל יכול לעשות את זה";
  if (/is_admin/.test(m)) return "החשבון הזה מנהל — קודם מסירים אותו מרשימת המנהלים";
  if (/\bself\b/.test(m)) return "אי אפשר לעשות את זה על החשבון של עצמך";
  if (/not_found/.test(m)) return "לא נמצא — אולי כבר נמחק";
  if (/bad_text/.test(m)) return "ההודעה ריקה או ארוכה מדי (עד 400 תווים)";
  if (/not signed in/.test(m)) return SCOUT_IN;
  if (offline(e)) return "אין חיבור לאינטרנט — לוח המנהל צריך רשת";
  return heb(e && e.message);
}
const aStr = (v, n) => typeof v === "string" ? v.slice(0, n) : "";
const aTime = v => typeof v === "string" && v.length < 40 ? v : "";
const aInt = v => isFinite(v) ? Math.max(0, Math.round(+v)) : 0;
function heb(msg) {
  msg = String(msg || "שגיאה");
  for (const k in HEB) if (msg.indexOf(k) >= 0) return HEB[k];
  if (/rate limit/i.test(msg)) return "יותר מדי ניסיונות — נסו שוב בעוד כמה דקות";
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|network|timeout/i.test(msg)) return "אין חיבור לאינטרנט — הסנכרון יחכה";
  return msg;
}

/* ── v82: הרובוט האמיתי של הקבוצה — בדיקות ── */
const ROBOT_MAX = 12 * 1024 * 1024, ROBOT_JSON_MAX = 512 * 1024, ROBOT_FMT = "apollo9662-robot/1";
const ROBOT_SQL = "צריך להריץ את v82_team_robot.sql בשרת";
function glbOk(b) { return !!b && b.length >= 20 && b.length <= ROBOT_MAX && b.readUInt32LE(0) === 0x46546c67 && b.readUInt32LE(4) === 2; }
function robotPathOk(p, team) { return typeof p === "string" && UUIDRE.test(String(team || "")) && new RegExp("^" + team + "/robot-v[0-9]{1,6}\\.glb$").test(p); }
function robotCheck(json, glb) {
  let o = null;
  if (typeof json !== "string" || json.length > ROBOT_JSON_MAX) return { ok: false, why: "קובץ הנתונים גדול מדי או חסר" };
  try { o = JSON.parse(json); } catch (e) { return { ok: false, why: "קובץ הנתונים לא תקין" }; }
  if (!o || typeof o !== "object" || o.format !== ROBOT_FMT) return { ok: false, why: "זה לא קובץ רובוט מ־02 (צריך robot-apollo9662.json)" };
  const ver = Math.round(+o.version);
  if (!(ver >= 1 && ver <= 100000)) return { ok: false, why: "אין מספר גרסה תקין בקובץ הנתונים" };
  /* v83: כל חלק הוא אובייקט, ו־part_types אובייקט — אחרת הדף לא יודע מה לצייר */
  if (!Array.isArray(o.parts) || !o.parts.length || o.parts.some(p => !p || typeof p !== "object" || Array.isArray(p))
      || !o.part_types || typeof o.part_types !== "object" || Array.isArray(o.part_types))
    return { ok: false, why: "רשימת החלקים בקובץ הנתונים לא תקינה" };
  if (!o.summary || !Array.isArray(o.summary.size_mm) || o.summary.size_mm.length !== 3 || !o.summary.size_mm.every(v => isFinite(v) && v > 50 && v < 1200))
    return { ok: false, why: "חסרות מידות הרובוט בקובץ הנתונים" };
  if (!Buffer.isBuffer(glb)) return { ok: false, why: "חסר קובץ המודל (robot-apollo9662.glb)" };
  if (!glbOk(glb)) return { ok: false, why: glb.length > ROBOT_MAX ? "המודל גדול מ־12 מ״ב" : "קובץ המודל לא תקין (צריך glb)" };
  return { ok: true, ver, data: o, parts: o.parts.length };
}
/* v84: כיול — אובייקט של עד 40 מספרים סופיים, שמות שדה באותיות לטיניות קטנות */
function calCheck(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) return null;
  const o = {}, ks = Object.keys(c);
  if (ks.length > 40) return null;
  for (const k of ks) { const v = c[k]; if (!/^[a-z][a-z0-9_]{0,39}$/.test(k) || typeof v !== "number" || !isFinite(v) || Math.abs(v) > 1e6) return null; o[k] = v; }
  return o;
}
function robotCheckData(d) { return !!(d && typeof d === "object" && d.format === ROBOT_FMT); }
function robotRead(dir) {
  const m = readJSON(path.join(dir, "robot.json"), null);
  if (!m || typeof m !== "object" || !UUIDRE.test(String(m.team || "")) || !(m.ver >= 1) || !robotPathOk(m.path, m.team) || !m.data || m.data.format !== ROBOT_FMT) return null;
  let ok = false; try { const st = fs.statSync(path.join(dir, "robot.glb")); ok = st.size > 20 && st.size <= ROBOT_MAX; } catch (e) {}
  m.glbOk = ok; return m;
}
function robotWhy(e) {
  const m = String(e && e.message || "") + " " + JSON.stringify(e && e.body || "");
  if (noFn(e) || /bucket not found/i.test(m)) return ROBOT_SQL;
  if (/not_owner/.test(m)) return "רק מי שפתח את הקבוצה מעלה את הרובוט";
  if (/no_team/.test(m)) return "צריך להיות בקבוצה";
  if (/blocked/.test(m)) return BLOCKED;
  if (/bad_robot/.test(m)) return "השרת דחה את הקבצים — בדקו שזה הקובץ מ־02";
  if (/row-level security|Unauthorized|403/.test(m)) return "אין הרשאה — רק מי שפתח את הקבוצה מעלה את הרובוט";
  if (/payload too large|413|exceeded the maximum/i.test(m)) return "המודל גדול מדי לשרת (עד 12 מ״ב)";
  return heb(e && e.message);
}
class Sync {
  /* enc/dec: הצפנה של אסימון ההתחברות (safeStorage של Windows), אם יש */
  constructor(store, dir, opt) {
    opt = opt || {};
    this.store = store; this.dir = dir;
    /* v57: חשבון אחד לכל אדם. הקבוצה = קבוצה שמצטרפים אליה בקוד (bb_teams) */
    this.kind = "main";
    this.cloud = Object.assign({}, DEFAULT_CLOUD, readJSON(path.join(dir, "cloud.json"), {}) || {}, opt.cloud || {});
    /* 1.12.4: שרת אחר לבדיקות, בלי לגעת בייצור */
    if (process.env.BIOBUZZ_CLOUD_URL) this.cloud.url = process.env.BIOBUZZ_CLOUD_URL;
    if (process.env.BIOBUZZ_CLOUD_KEY) this.cloud.key = process.env.BIOBUZZ_CLOUD_KEY;
    this.enc = opt.enc || (s => Buffer.from(s, "utf8").toString("base64"));
    this.dec = opt.dec || (s => Buffer.from(s, "base64").toString("utf8"));
    /* v63: בלי הצפנה אמיתית (לינוקס בלי מחזיק מפתחות) — ההתחברות נשמרת רק בזיכרון, עד היציאה */
    this.canPersist = opt.canEnc || (() => true);
    this.file = path.join(dir, "account.json");
    /* v63: האם כבר התחבר מישהו במחשב הזה (בשביל ״של מי הנהגים״ בהתחברות הבאה) */
    this.hadAcct = ["account.json", "account-team.json", "account-personal.json"].some(f => fs.existsSync(path.join(dir, f)));
    this.migrated = "";
    /* 1.2–1.3 שמרו שני חשבונות (קבוצה/אישי). נשאר אחד: הקבוצה אם יש, אחרת האישי */
    if (!fs.existsSync(this.file)) {
      const t = path.join(dir, "account-team.json"), pr = path.join(dir, "account-personal.json");
      const has = f => { try { const o = readJSON(f, null); return !!(o && o.blob); } catch (e) { return false; } };
      try {
        if (has(t)) { fs.renameSync(t, this.file); if (has(pr)) { fs.renameSync(pr, pr.replace(/\.json$/, ".old.json")); this.migrated = "personal-dropped"; } }
        else if (has(pr)) fs.renameSync(pr, this.file);
      } catch (e) {}
    }
    /* 1.14 (legalfix): גרסת המסמכים המשפטיים (legal/VERSION) שהחשבון צריך לאשר; ריק = לא בודקים */
    this.tosNeed = typeof opt.tosNeed === "string" && TOSV.test(opt.tosNeed) ? opt.tosNeed : "";
    this.teamRpc = undefined;
    this.sess = null; this.busy = null; this.lastSync = 0; this.lastError = ""; this.lastResult = null; this.refreshing = null; this.viewerSwitched = false;
    this.teamFile = path.join(dir, "team-cache.json");
    this.team = readJSON(this.teamFile, null) || null;
    /* v82: הרובוט האמיתי של הקבוצה — מטמון במחשב (team-robot/robot.json + robot.glb). לא בגיבוי, לא בסנכרון, לא בדיווח באג */
    this.robotDir = path.join(dir, "team-robot");
    this.robot = robotRead(this.robotDir);
    this.robotSrv = undefined;   /* false = v82_team_robot.sql עוד לא רץ בשרת */
    /* v78: מנהל סקאוטינג — {uid, admin, at}; כל דבר אחר בקובץ = אין */
    this.scoutFile = path.join(dir, "scout-admin.json");
    { const c = readJSON(this.scoutFile, null); this.scout = c && typeof c === "object" && typeof c.uid === "string" && UUIDRE.test(c.uid) && typeof c.admin === "boolean" && isFinite(c.at) && +c.at > 0 ? { uid: c.uid, admin: c.admin, at: +c.at } : null; }
    try { const o = readJSON(this.file, null); if (o && o.blob) this.sess = JSON.parse(this.dec(o.blob)); if (o) this.lastSync = o.lastSync || 0; } catch (e) { this.sess = null; }
    if (this.sess && !(this.sess.user && this.sess.user.id)) this.sess = null;
    this.sessAtBoot = !!this.sess;
    /* אסימון גלוי מגרסה קודמת, ועכשיו אין הצפנה — נשאר בזיכרון ונמחק מהדיסק */
    if (this.sess && !this.canPersist()) this.saveSess();
    if (this.store && this.store.setViewer) this.store.setViewer(this.uid() || null);
  }
  saveSess() {
    const o = { lastSync: this.lastSync };
    if (this.sess && this.canPersist()) { const b = this.enc(JSON.stringify(this.sess)); if (b) o.blob = b; }
    try { writeAtomic(this.file, JSON.stringify(o)); } catch (e) {}
  }
  /* נהגים של חשבון אחר במחשב הזה (לא מוצגים ולא עולים) */
  viewer(uid) { if (this.store && this.store.setViewer && this.store.setViewer(uid || null)) this.viewerSwitched = true; }
  uid() { return this.sess && this.sess.user && this.sess.user.id || ""; }
  status() {
    const t = this.team && this.team.team;
    return { kind: this.kind, loggedIn: !!this.sess, name: this.label(), parked: this.store && this.store.parked ? this.store.parked() : 0, persist: !!this.canPersist(), team: t ? { code: t.code, name: t.name, num: t.num, owner: t.owner === this.uid(), members: (this.team.members || []).length } : null, email: this.sess && this.sess.user && this.sess.user.email || "",
      lastSync: this.lastSync, lastError: this.lastError, busy: !!this.busy, cloud: !!this.cloud.url,
      tos: this.sess && this.sess.user && this.sess.user.tos_v || "",
      /* 1.14 (legalfix): גרסת המסמכים הנוכחית; כשהחשבון לא אישר אותה — הסנכרון והקבוצה מושהים (המחיקה וההורדה עובדות) */
      tosNeed: this.tosNeed || "", tosWait: this.tosWait(), age: this.sess && this.sess.user && this.sess.user.age || "",
      scoutAdmin: this.scoutAdmin(),   /* v78 */
      /* v81: לוח מנהל — null או { owner }; חסימה — null או { reason } */
      admin: this.scoutAdmin() && this.adminInfo ? { owner: !!this.adminInfo.owner } : null, blocked: this.sess && this.blocked || null,
      robot: this.robotState() };   /* v82 */
  }
  /* v74 (P4): ״ישן יותר מ־״ ולא ״שונה מ־״ — גרסת אפליקציה ישנה לא נתקעת (ולא מורידה את ההסכמה) כשהחשבון אישר גרסה חדשה יותר. ISO — השוואה מילונית */
  tosWait() { return !!(this.sess && this.tosNeed && (this.sess.user.tos_v || "") < this.tosNeed); }
  /* ── רשת ── */
  async http(method, url, body, headers, timeoutMs) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs || 20000);
    try {
      const r = await fetch(url, { method, headers: Object.assign({ apikey: this.cloud.key, "Content-Type": "application/json" }, headers || {}),
        body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
      if (!r.ok) { const m = j && (j.msg || j.message || j.error_description || j.error) || ("HTTP " + r.status); const e = new Error(m); e.status = r.status; e.body = j; throw e; }
      return { data: j, headers: r.headers };
    } catch (e) { if (e.name === "AbortError") throw new Error("timeout"); throw e; }
    finally { clearTimeout(t); }
  }
  setSession(d) {
    const prev = this.uid(), nid = d.user && d.user.id || "";
    /* תיקון: ממלאים חסרים מהחיבור הקודם רק כשזה אותו משתמש (רענון). חשבון אחר — בלי השם/ההסכמה/הגיל/הקבוצה של הקודם */
    const old = prev && prev === nid && this.sess.user || {};
    if (prev && prev !== nid) { this.team = null; this.saveTeam(); this.lastSync = 0; this.lastError = ""; }
    /* v78: חשבון אחר (גם אחרי שהחיבור נפל) — בלי הסטטוס של מנהל הסקאוטינג של הקודם */
    if (this.scout && this.scout.uid !== nid) this.scoutSave(null);
    /* v63: התוקף לפי השעון של המחשב הזה (expires_in), לא לפי expires_at של השרת — שעון שזז לא מנתק */
    const ttl = +d.expires_in > 0 ? +d.expires_in : 3600;
    this.sess = { access_token: d.access_token, refresh_token: d.refresh_token,
      expires_at: Date.now() + ttl * 1000,
      user: { id: nid, email: d.user && d.user.email, name: userName(d.user) || old.name || "",
        tos_v: userTos(d.user) || old.tos_v || "", age: userAge(d.user) || old.age || "" } };
    this.saveSess();
    if (this.uid() !== prev) this.viewer(this.uid());
  }
  /* v63: רענון אחד בכל רגע (שתי בקשות במקביל לא שורפות את אסימון הרענון) */
  async token(force) {
    if (!this.sess) throw new Error("לא מחוברים");
    if (!force && Date.now() < this.sess.expires_at - 60000) return this.sess.access_token;
    if (!this.refreshing) this.refreshing = this._refresh().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }
  async _refresh() {
    const s = this.sess;
    try {
      const { data } = await this.http("POST", this.cloud.url + "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token });
      if (this.sess !== s) throw new Error("לא מחוברים");
      this.setSession(data); return this.sess.access_token;
    } catch (e) {
      if ((e.status === 400 || e.status === 401) && this.sess === s) { this.sess = null; this.saveSess(); this.viewer(null); throw new Error("צריך להתחבר מחדש"); }
      throw e;
    }
  }
  /* בקשה עם אסימון; 401 = האסימון פג (למשל השעון זז) — רענון אחד ועוד ניסיון */
  async authed(method, url, body, headers, timeoutMs) {
    const go = tok => this.http(method, url, body, Object.assign({ Authorization: "Bearer " + tok }, headers || {}), timeoutMs);
    const tok = await this.token();
    try { return await go(tok); }
    catch (e) {
      if (e.status !== 401 || !this.sess) throw e;
      return go(await this.token(true));
    }
  }
  async rest(method, pathq, body, extraHeaders) {
    return this.authed(method, this.cloud.url + "/rest/v1/" + pathq, body, extraHeaders, 30000);
  }
  /* דיווח על באג — מותר רק להוסיף; מחובר = נרשם עם המשתמש, אחרת אנונימי */
  async bugSend(row) {
    const clean = {}; for (const k of ["what", "steps", "contact", "ver", "lang", "platform", "sys", "errors", "shot"]) if (row && row[k] != null) clean[k] = row[k];
    let auth = "Bearer " + this.cloud.key; try { if (this.sess) auth = "Bearer " + await this.token(); } catch (e) {}
    try { await this.http("POST", this.cloud.url + "/rest/v1/bb_bugs", clean, { Authorization: auth, Prefer: "return=minimal" }, 30000); return { ok: true }; }
    catch (e) { return { ok: false, why: e.message === "timeout" ? "אין תשובה מהשרת" : /fetch failed|ENOTFOUND|ECONN/.test(e.message) ? "אין חיבור לאינטרנט" : heb(e.message) }; }
  }
  /* ── חשבון ── */
  async signIn(email, password) {
    try {
      const { data } = await this.http("POST", this.cloud.url + "/auth/v1/token?grant_type=password", { email: String(email).trim(), password: String(password) });
      this.setSession(data); this.lastError = ""; return { ok: true, email: this.sess.user.email };
    } catch (e) { return { ok: false, why: heb(e.message) }; }
  }
  /* 1.14 (v73 legal): בלי הסכמה לתנאים וטווח גיל (13+, ומתחת ל-18 עם הורה) — אין חשבון. ההסכמה נשמרת בחשבון (user_metadata) */
  async signUp(email, password, meta) {
    const m = signupMeta(meta);
    if (!m.data) return { ok: false, why: m.why };
    try {
      const { data } = await this.http("POST", this.cloud.url + "/auth/v1/signup?redirect_to=" + encodeURIComponent(SITE), { email: String(email).trim(), password: String(password), data: m.data });
      if (data && data.access_token) { this.setSession(data); return { ok: true, email: this.sess.user.email }; }
      /* v76: מייל שכבר רשום — השרת עונה ״הצלחה״ עם identities ריק ולא שולח מייל. אומרים את זה במקום ״נשלח מייל״ */
      const u = data && (data.user || data);
      if (u && Array.isArray(u.identities) && u.identities.length === 0) return { ok: false, exists: true, why: "כבר יש חשבון עם המייל הזה — מתחברים במקום להירשם (או ״שכחתי סיסמה״)" };
      return { ok: true, confirm: true };
    } catch (e) { return { ok: false, why: heb(e.message) }; }
  }
  async recover(email) {
    try { await this.http("POST", this.cloud.url + "/auth/v1/recover?redirect_to=" + encodeURIComponent(SITE), { email: String(email).trim() }); return { ok: true }; }
    catch (e) { return { ok: false, why: heb(e.message) }; }
  }
  async signOut() {
    this.team = null; this.saveTeam();
    try { if (this.sess) await this.http("POST", this.cloud.url + "/auth/v1/logout", {}, { Authorization: "Bearer " + this.sess.access_token }, 8000); } catch (e) {}
    this.sess = null; this.lastSync = 0; this.saveSess(); this.viewer(null); this.scoutSave(null); return { ok: true };   /* v78: גם מנהל הסקאוטינג */
  }
  /* ── סנכרון ── */
  syncNow() {
    if (!this.sess) return Promise.resolve({ ok: false, why: "לא מחוברים" });
    if (this.busy) return this.busy;
    this.busy = this._sync().then(r => { this.lastError = ""; this.lastSync = Date.now(); this.saveSess(); this.lastResult = r; return r; },
      e => { this.lastError = heb(e.message); return e.needTos ? { ok: false, why: this.lastError, needTos: true } : { ok: false, why: this.lastError }; })
      .finally(() => { this.busy = null; });
    return this.busy;
  }
  async remoteAll(table, select, filter) {
    const out = []; const page = 1000;
    for (let from = 0; ; from += page) {
      const { data } = await this.rest("GET", table + "?select=" + select + (filter ? "&" + filter : "") + "&order=" + (table === "bb_matches" ? "at" : "id"),
        undefined, { "Range-Unit": "items", Range: from + "-" + (from + page - 1) });
      if (!Array.isArray(data)) break;            /* 1.12.4: תשובה שאינה מערך — לולאה אינסופית */
      out.push.apply(out, data);
      if (data.length < page || from > 2e6) break;
    }
    return out;
  }
  /* v63: רק נהגים של החשבון המחובר (לא מקומיים, ולא של חשבון אחר שהתחבר קודם במחשב הזה) */
  mine(p) { return !!p && !p.local && !!p.owner && p.owner === this.uid(); }
  own() { return "owner=eq." + encodeURIComponent(this.uid()); }
  async _sync() {
    const S = this.store; S.flushKv(); const K = this.kind; const uid = this.uid();
    const res = { ok: true, changedActive: false, profilesChanged: false, pushedMatches: 0, pulledMatches: 0, pushedProfiles: 0, pulledProfiles: 0, skipped: [] };
    if (this.viewerSwitched) { this.viewerSwitched = false; res.changedActive = true; }
    const activeBefore = S.meta.active;
    try { await this.namePull(await this.myTeamLabel()); } catch (e) {}
    /* 1.14 (legalfix): תנאים מעודכנים שהחשבון עוד לא אישר — שום דבר לא עולה ולא יורד עד שמאשרים (מקומית הכול ממשיך) */
    if (this.tosWait()) { const e = new Error(TOS_WAIT); e.needTos = true; throw e; }
    /* v81: חשבון שמנהל חסם — לא מסנכרנים (השרת ממילא לא מחזיר ולא מקבל כלום); מקומית הכול ממשיך */
    if (await this.blockCheck()) throw new Error(BLOCKED + (this.blocked.reason ? " — " + this.blocked.reason : ""));
    const rows = (await this.remoteAll("bb_profiles", "id,name,emoji,color,created,meta_at,kv_at,deleted", this.own())).filter(r => r && validId(r.id));
    const R = new Map(rows.map(r => [r.id, r]));
    if (this.uid() !== uid) throw new Error("לא מחוברים");
    /* v63: של מי הנהגים. במחשב שעוד לא התחבר אליו אף חשבון (או שהחשבון הזה כבר היה מחובר בו כשעדכנו) — כל הנהגים הם של החשבון.
       אחרת — רק נהג שכבר קיים בחשבון הזה, או שנוצר בזמן שהחשבון הזה מחובר. */
    const claimAll = !S.meta.acctSeen && (this.sessAtBoot || !this.hadAcct);
    let claimed = false;
    for (const p of S.meta.list) if (!p.local && !p.owner && (claimAll || R.has(p.id))) { p.owner = uid; claimed = true; }
    for (const t of S.meta.tombs) if (!t.owner && claimAll) { t.owner = uid; claimed = true; }
    if (!S.meta.acctSeen || claimed) { S.meta.acctSeen = true; S.saveMeta(); }
    /* התקנה חדשה עם נהג ריק אחד, מול חשבון עם נהגים — הנהג הריק מפנה את מקומו */
    const live = rows.filter(r => !r.deleted);
    const vis = S.vis();
    if (live.length && vis.length === 1 && this.mine(vis[0]) && !R.has(vis[0].id) && S.isBlank(vis[0].id)) {
      const blank = vis[0].id;
      S.applyRemoteMeta(live[0], K); S.meta.active = live[0].id; S.saveMeta();
      S.removeProfile(blank, { noTomb: true }); S.loadKv(); res.profilesChanged = true;
    }
    /* מחיקות מקומיות → לענן (רק של החשבון הזה; של חשבון אחר מחכות לו) */
    for (const t of S.meta.tombs.slice()) {
      if (t.owner && t.owner !== uid) continue;
      const r = R.get(t.id);
      /* 1.12.5: נהג שלא הגיע לענן אף פעם — אין מה למחוק שם (ושורת מחיקה הייתה נספרת בתקרת הנהגים).
         מחיקה שהשרת דוחה — לא תוקעת את כל הסנכרון */
      if (t.owner && r && !r.deleted) {
        try { await this.rest("POST", "bb_profiles?on_conflict=owner,id", [{ id: t.id, deleted: true, kv: {}, meta_at: t.at, kv_at: t.at, name: "" }],
          { Prefer: "resolution=merge-duplicates,return=minimal" }); r.deleted = true; }
        catch (e) { if (!rejected(e)) throw e; res.skipped.push({ id: t.id, why: "tomb: " + String(e.message || e.status).slice(0, 100) });
          /* v74 (P8): השרת דחה — הרשומה נשארת ומנסים שוב בסנכרון הבא (עד TOMB_TRIES פעמים), כדי שהנהג לא ״יקום לתחייה״ */
          t.fails = (+t.fails || 0) + 1;
          if (t.fails < TOMB_TRIES) continue;
          res.skipped.push({ id: t.id, why: "tomb: gave up after " + t.fails }); }
      }
      S.meta.tombs = S.meta.tombs.filter(x => x.id !== t.id);
    }
    S.saveMeta();
    /* מחיקות מהענן → כאן */
    for (const r of rows) if (r.deleted) { if (S.meta.list.some(p => p.id === r.id && this.mine(p))) { if (S.removeFromRemote(r.id)) res.profilesChanged = true; } }
    /* נהגים שיש רק בענן → כאן */
    /* v74 (P8): נהג עם מחיקה ממתינה (השרת דחה) — לא חוזר מהענן; וגם מחיקה שעלתה עכשיו (r.deleted) לא חוזרת באותו סנכרון */
    const pendTomb = new Set(S.meta.tombs.map(t => t.id));
    for (const r of live) if (!r.deleted && !S.meta.list.some(p => p.id === r.id) && !pendTomb.has(r.id)) { if (S.applyRemoteMeta(r, K)) { res.profilesChanged = true; res.pulledProfiles++; } }
    /* השוואה אחד מול אחד. ההגדרות — איחוד לפי מפתח (v63) */
    const push = [];
    for (const p of S.meta.list.filter(q => this.mine(q))) {
      const r = R.get(p.id);
      if (r && r.deleted) continue;
      const pm = p.metaAt || 0, rm = r ? r.meta_at || 0 : -1, rk = r ? +r.kv_at || 0 : -1;
      if (r && rm > pm) { S.applyRemoteMeta(r, K); res.profilesChanged = true; }
      let kvPush = !r;
      if (r && rk > 0 && rk !== (p.kvSeen || 0)) {
        const { data } = await this.rest("GET", "bb_profiles?select=kv,kv_at&" + this.own() + "&id=eq." + encodeURIComponent(p.id));
        const q = S.meta.list.find(x => x.id === p.id);
        if (q && data && data[0]) {
          const at = +data[0].kv_at || rk;
          const m = S.mergeRemoteKv(p.id, data[0].kv || {}, at);
          q.kvSeen = at;
          if (m.changed) { if (p.id === S.meta.active) res.changedActive = true; res.pulledProfiles++; }
          if (m.needPush) kvPush = true;
        }
      }
      const q = S.meta.list.find(x => x.id === p.id); if (!q) continue;
      if ((q.kvAt || 0) > (q.kvDone || 0)) kvPush = true;
      const pushMeta = !r || pm > rm;
      if (pushMeta || kvPush) {
        const row = { id: q.id, name: cut(q.name, 60) || "נהג", emoji: cut(q.emoji, 16), color: cleanColor(q.color), created: isFinite(q.created) && q.created > 0 && q.created < AT_MAX ? Math.round(q.created) : null,
          meta_at: isFinite(q.metaAt) && q.metaAt >= 0 && q.metaAt < AT_MAX ? Math.round(q.metaAt) : 0, deleted: false };
        let done = null;
        if (kvPush) {
          const at = Math.max(Date.now(), rk + 1); done = q.kvAt || 0;
          row.kv = S.kvSynced(q.id); row.kv[KVAT] = JSON.stringify({ k: at, t: S.katSynced(q.id) }); row.kv_at = at;
          if (Buffer.byteLength(JSON.stringify(row.kv)) > KV_MAX) { res.skipped.push({ id: q.id, why: "kv-size" }); delete row.kv; row.kv_at = r ? r.kv_at : 0; done = null; if (!pushMeta) continue; }
        } else { row.kv_at = r.kv_at; }
        push.push({ row, done });
      }
    }
    S.saveMeta();
    /* שורה אחת לכל נהג (שורות בלי kv לא יכולות להיות באותה בקשה עם שורות עם kv) */
    for (const { row, done } of push) {
      try { await this.rest("POST", "bb_profiles?on_conflict=owner,id", [row], { Prefer: "resolution=merge-duplicates,return=minimal" }); }
      catch (e) { if (!rejected(e)) throw e; res.skipped.push({ id: row.id, why: String(e.message || e.status).slice(0, 120) }); continue; }
      const q = S.meta.list.find(x => x.id === row.id);
      if (q && row.kv) { q.kvSeen = row.kv_at; q.kvDone = Math.max(q.kvDone || 0, done); }
      res.pushedProfiles++;
    }
    S.saveMeta();
    /* מאצ׳ים — איחוד */
    const remoteM = await this.remoteAll("bb_matches", "profile_id,at", this.own());
    const rset = new Map();
    for (const m of remoteM) { if (!validId(m.profile_id)) continue; if (!rset.has(m.profile_id)) rset.set(m.profile_id, new Set()); rset.get(m.profile_id).add(+m.at); }
    /* 1.14 (legalfix): נהג שנמחק (כאן או במחשב אחר) — גם המאצ׳ים שלו נמחקים מהענן. נשארת רק המצבה (מזהה + זמן, בלי שם) */
    res.deletedMatches = 0;
    for (const [pid, ats] of rset) {
      const pr = R.get(pid); if (!pr || !pr.deleted || !ats.size) continue;
      try { await this.rest("DELETE", "bb_matches?" + this.own() + "&profile_id=eq." + encodeURIComponent(pid), undefined, { Prefer: "return=minimal" }); res.deletedMatches += ats.size; rset.delete(pid); }
      catch (e) { if (!rejected(e)) throw e; res.skipped.push({ id: pid, why: "del-matches: " + String(e.message || e.status).slice(0, 100) }); }
    }
    let quota = false;
    for (const p of S.meta.list.filter(q => this.mine(q))) {
      /* 1.12.5: נהג שנמחק בענן — המאצ׳ים שלו לא עולים */
      const pr = R.get(p.id); if (pr && pr.deleted) continue;
      const local = S.matches(p.id); const lset = new Set(local.map(m => Math.round(+m.at)));
      const rs = rset.get(p.id) || new Set();
      const up = [];
      for (const m of local) { if (!isFinite(m.at) || rs.has(Math.round(+m.at))) continue;
        const d = matchOk(m) ? matchData(m) : null;
        if (d) up.push({ profile_id: p.id, at: Math.round(+m.at), data: d }); else res.skipped.push({ id: p.id, at: m.at, why: "match" }); }
      const post = rows => this.rest("POST", "bb_matches?on_conflict=owner,profile_id,at", rows, { Prefer: "resolution=ignore-duplicates,return=minimal" });
      for (let i = 0; i < up.length && !quota; i += 200) {
        const chunk = up.slice(i, i + 200);
        try { await post(chunk); res.pushedMatches += chunk.length; }
        catch (e) {
          if (!rejected(e)) throw e;
          /* 1.12.5: החשבון הגיע לתקרת האחסון (v72_security.sql) — לא מנסים אחד־אחד; מה שלא עלה נשאר מקומי */
          if (QUOTA.test(String(e.message))) { quota = true; res.quota = true; res.skipped.push({ id: p.id, why: "quota" }); break; }
          /* חבילה נדחתה — אחד־אחד, ומה שנדחה נשאר מקומי בלי לעצור את השאר */
          for (const row of chunk) {
            try { await post([row]); res.pushedMatches++; }
            catch (e2) { if (!rejected(e2)) throw e2;
              if (QUOTA.test(String(e2.message))) { quota = true; res.quota = true; res.skipped.push({ id: p.id, why: "quota" }); break; }
              res.skipped.push({ id: p.id, at: row.at, why: String(e2.message || e2.status).slice(0, 120) }); }
          }
        }
      }
      const down = [...rs].filter(a => isFinite(a) && !lset.has(a));
      for (let i = 0; i < down.length; i += 100) {
        const ats = down.slice(i, i + 100);
        const { data } = await this.rest("GET", "bb_matches?select=at,data&" + this.own() + "&profile_id=eq." + encodeURIComponent(p.id) + "&at=in.(" + ats.join(",") + ")");
        const got = (data || []).map(x => x.data).filter(m => m && typeof m === "object" && isFinite(m.at)).sort((a, b) => a.at - b.at);
        res.pulledMatches += S.appendMatches(p.id, got);
      }
    }
    if (S.meta.active !== activeBefore) res.changedActive = true;
    try { res.team = await this.teamPull(); } catch (e) { res.teamError = heb(e.message); }
    return res;
  }
  /* ── קבוצה: קוד הצטרפות, חברים, ומה שהחברים שיחקו (קריאה בלבד) ── */
  async rpc(fn, args) { const { data } = await this.rest("POST", "rpc/" + fn, args || {}); return data; }
  saveTeam() { if (this.team) writeAtomic(this.teamFile, JSON.stringify(this.team)); else { try { fs.unlinkSync(this.teamFile); } catch (e) {} this.robotWipe(); } }
  /* שם החשבון — אחד לכל חשבון, שמור בשרת. לא תלוי בנהג הפעיל (עד v59 היה, ולכן כל מחשב הציג שם אחר) */
  label() { const u = this.sess && this.sess.user || {}; return u.name || String(u.email || "").split("@")[0]; }
  /* מושך את השם מהשרת; אם עוד אין (חשבון מלפני v60) — קובע פעם אחת: השם שכבר מופיע בקבוצה, אחרת הנהג הפעיל, אחרת תחילת המייל */
  async namePull(teamLabel) {
    if (!this.sess) return "";
    const { data } = await this.authed("GET", this.cloud.url + "/auth/v1/user", undefined, {});
    let n = userName(data);
    { const tv = userTos(data), ag = userAge(data); if (tv !== (this.sess.user.tos_v || "") || ag !== (this.sess.user.age || "")) { this.sess.user.tos_v = tv; this.sess.user.age = ag; this.saveSess(); } }   /* 1.14 */
    if (!n) {
      const a = this.store.meta.list.find(p => p.id === this.store.meta.active);
      n = String(teamLabel || (a && !/^נהג( \d+)?$/.test(a.name || "") && a.name) || "").trim().slice(0, 40) || String(this.sess.user.email || "").split("@")[0];
      try { await this.nameSet(n, true); } catch (e) {}
    }
    if (n && this.sess.user.name !== n) { this.sess.user.name = n; this.saveSess(); }
    return n;
  }
  async nameSet(n, quiet) {
    if (!this.sess) return { ok: false, why: "לא מחוברים" };
    n = String(n || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!n) return { ok: false, why: "צריך שם" };
    try {
      await this.authed("PUT", this.cloud.url + "/auth/v1/user", { data: { name: n } }, {});
      this.sess.user.name = n; this.saveSess();
      if (this.team && this.team.members) { try { await this.rpc("bb_team_label", { p_label: n }); this.team.members.forEach(x => { if (x.me) x.label = n; }); this.saveTeam(); } catch (e) {} }
      return { ok: true, name: n };
    } catch (e) { if (quiet) throw e; return { ok: false, why: heb(e.message) }; }
  }
  /* ── 1.14 (v73 legal): זכויות על הנתונים ── */
  /* אישור תנאים מעודכנים — לחשבון קיים. 1.14 (legalfix): עד שמאשרים הסנכרון מושהה.
     חשבון בלי טווח גיל (מלפני 1.14) עונה עכשיו גם על הגיל: מתחת ל-13 — אין חשבון; 13–17 — עם הסכמת הורה */
  async tosAccept(v, meta) {
    if (!this.sess) return { ok: false, why: "לא מחוברים" };
    v = String(v || ""); if (!TOSV.test(v)) return { ok: false, why: "?" };
    /* v74 (P4): לא מורידים רישום הסכמה לגרסה ישנה יותר ממה שהחשבון כבר אישר */
    if (v < (this.sess.user.tos_v || "")) return { ok: true, tos: this.sess.user.tos_v, kept: true };
    const data = { tos_v: v, tos_at: new Date().toISOString() };
    if (!this.sess.user.age) {
      const m = signupMeta(Object.assign({}, meta && typeof meta === "object" ? meta : {}, { tos_v: v }));
      if (!m.data) return { ok: false, needAge: true, u13: !!(meta && meta.age_bracket === "u13"), why: meta && meta.age_bracket ? m.why : "בחרו את טווח הגיל" };
      data.age_bracket = m.data.age_bracket; data.guardian_ok = m.data.guardian_ok;
    }
    try {
      await this.authed("PUT", this.cloud.url + "/auth/v1/user", { data }, {});
      this.sess.user.tos_v = v; if (data.age_bracket) this.sess.user.age = data.age_bracket; this.saveSess(); return { ok: true, tos: v };
    } catch (e) { return { ok: false, why: heb(e.message) }; }
  }
  /* כל מה ששמור עליי בענן, כ-JSON: החשבון, הנהגים (עם ההגדרות), המאצ׳ים, והחברות בקבוצה */
  async exportMine() {
    if (!this.sess) return { ok: false, why: "לא מחוברים" };
    try {
      const uid = this.uid();
      const { data: user } = await this.authed("GET", this.cloud.url + "/auth/v1/user", undefined, {});
      const profiles = await this.remoteAll("bb_profiles", "*", this.own());
      const matches = await this.remoteAll("bb_matches", "*", this.own());
      const { data: mem } = await this.rest("GET", "bb_team_members?select=*&uid=eq." + encodeURIComponent(uid));
      let team = null;
      if (Array.isArray(mem) && mem[0] && /^[0-9a-f-]{36}$/i.test(String(mem[0].team_id))) {
        const { data: tt } = await this.rest("GET", "bb_teams?select=id,code,name,num,owner,created_at&id=eq." + mem[0].team_id);
        team = Array.isArray(tt) && tt[0] || null;
      }
      /* v80: דרגת מנהל הסקאוטינג (bb_scout_admins — רואים רק את השורה של עצמנו). בלי הטבלה בשרת — null */
      let scoutAdmin = null, scoutNote = "";
      try { const { data: sa } = await this.rest("GET", "bb_scout_admins?select=role,can_invite,added_at,added_by&user_id=eq." + encodeURIComponent(uid)); scoutAdmin = Array.isArray(sa) && sa[0] || null; }
      catch (e) { scoutAdmin = null; if (!(e && (e.status === 404 || /42P01|PGRST205|does not exist/.test(String(e.message) + JSON.stringify(e.body || ""))))) scoutNote = "could not read the scouting admin role (" + (e && e.message || "error") + ") — try again"; }
      const u = user && typeof user === "object" ? user : {}, md = u.user_metadata && typeof u.user_metadata === "object" ? u.user_metadata : {};
      /* 1.14 (legalfix): הדיווחים שלי — דרך bb_my_bugs() (את bb_bugs אי אפשר לקרוא ישירות). בלי הפונקציה בשרת — הערה במקום */
      let bugs = null, bugsNote = "";
      try { const b = await this.rpc("bb_my_bugs"); bugs = Array.isArray(b) ? b : []; }
      catch (e) { if (!noFn(e)) throw e; bugsNote = "bug reports are not available for download yet (server update pending) — ask us on GitHub"; }
      return { ok: true, data: { app: "BIOBUZZ", kind: "cloud-export", exported_at: new Date().toISOString(),
        account: { id: u.id || uid, email: u.email || this.sess.user.email || "", name: typeof md.name === "string" ? md.name : "",
          created_at: u.created_at || null, last_sign_in_at: u.last_sign_in_at || null,
          age_bracket: md.age_bracket || null, guardian_ok: md.guardian_ok == null ? null : md.guardian_ok, tos_v: md.tos_v || null, tos_at: md.tos_at || null,
          user_metadata: md },
        profiles, matches, team: { membership: Array.isArray(mem) ? mem : [], team }, scouting_admin: scoutAdmin, ...(scoutNote ? { scouting_admin_note: scoutNote } : {}), bug_reports: bugs, ...(bugsNote ? { bug_reports_note: bugsNote } : {}) } };
    } catch (e) { return { ok: false, why: heb(e.message) }; }
  }
  /* מחיקת החשבון וכל הנתונים בענן (bb_delete_me — supabase/v73_privacy.sql), ואז התנתקות במחשב הזה */
  async deleteMe() {
    if (!this.sess) return { ok: false, why: "לא מחוברים" };
    const uid = this.uid();
    try { await this.rpc("bb_delete_me"); }
    catch (e) {
      const m = String(e.message || "") + " " + JSON.stringify(e.body || "");
      /* הפונקציה עוד לא קיימת בשרת (v73_privacy.sql לא הורץ) */
      if (noFn(e) || /bb_delete_me/i.test(m))
        return { ok: false, missing: true, why: "מחיקה אוטומטית עוד לא זמינה בשרת — כתבו לנו בגיטהאב ונמחק את החשבון ידנית", contact: "https://github.com/yaarilevrosen-cpu/BIOBUZZ/issues" };
      return { ok: false, why: heb(e.message) };
    }
    /* המשתמש כבר לא קיים בשרת — לא צריך /logout; מנקים כאן */
    this.team = null; this.saveTeam();
    this.sess = null; this.lastSync = 0; this.saveSess(); this.viewer(null); this.scoutSave(null);   /* v78 */
    return { ok: true, uid };
  }
  async teamCall(what, a, b) {
    if (!this.sess) return { ok: false, why: "צריך להתחבר לחשבון קודם" };
    if (this.tosWait()) return { ok: false, needTos: true, why: TOS_WAIT };   /* 1.14 (legalfix) */
    try {
      if (what === "create") await this.rpc("bb_team_create", { p_name: a || "", p_num: b || "", p_label: this.label() });
      else if (what === "join") {
        /* v63: קוד שגוי מחזיר null (כדי שהשרת יספור ניסיונות), ולא שגיאה */
        const t = await this.rpc("bb_team_join", { p_code: String(a || "").trim().toUpperCase(), p_label: this.label() });
        if (!t || (Array.isArray(t) && !t.length) || (typeof t === "object" && !Array.isArray(t) && !t.id)) return { ok: false, why: "אין קבוצה עם הקוד הזה — בדקו שוב" };
      }
      else if (what === "leave") await this.rpc("bb_team_leave");
      else if (what === "update") await this.rpc("bb_team_update", { p_name: a || "", p_num: b || "" });
      /* v63: רק מי שפתח את הקבוצה — הוצאת חבר והחלפת קוד */
      else if (what === "kick") await this.rpc("bb_team_kick", { p_uid: String(a || "") });
      else if (what === "rotate") await this.rpc("bb_team_rotate_code");
      else return { ok: false, why: "?" };
      /* 1.12.5: שינוי שם / קוד חדש לא זורקים את היסטוריית המאצ׳ים של החברים (3000 → 500) — רק הצטרפות/יצירה/יציאה/הוצאה */
      if (what === "create" || what === "join" || what === "leave" || what === "kick") { this.team = null; this.saveTeam(); }
      await this.teamPull();
      return { ok: true, team: this.status().team };
    } catch (e) {
      const m = String(e.message || "");
      return { ok: false, why: /code not found/.test(m) ? "אין קבוצה עם הקוד הזה — בדקו שוב"
        : /too many/.test(m) ? "יותר מדי ניסיונות עם קוד שגוי — נסו שוב בעוד שעה"
        : /only the team owner|not the owner/.test(m) ? "רק מי שפתח את הקבוצה יכול לעשות את זה"
        : /bb quota/i.test(m) ? "החשבון הגיע לתקרת האחסון בענן" : heb(m) };
    }
  }
  /* ── v81: חסימה, הודעות לכולם ולוח מנהל (supabase/v81_admin.sql) ── */
  /* האם החשבון המחובר חסום. בלי הפונקציה בשרת או בלי רשת — נשאר מה שהיה ידוע */
  async blockCheck() {
    if (!this.sess) { this.blocked = null; return false; }
    const uid = this.uid();
    try { const d = await this.rpc("bb_my_block"); if (this.uid() !== uid) return false;
      this.blocked = d && typeof d === "object" && d.blocked === true ? { reason: aStr(d.reason, 300) } : null; }
    catch (e) { if (noFn(e)) this.blocked = null; }
    return !!this.blocked;
  }
  /* הודעות לכל המשתמשים — גם בלי חשבון (המפתח הציבורי). בלי הפונקציה בשרת — רשימה ריקה */
  async notices() {
    try {
      /* תמיד עם המפתח הציבורי, גם כשמחוברים — הבקשה לא מזהה את החשבון (כך כתוב במדיניות הפרטיות) */
      const { data } = await this.http("POST", this.cloud.url + "/rest/v1/rpc/bb_notices_active", {}, { Authorization: "Bearer " + this.cloud.key }, 15000);
      return { ok: true, list: (Array.isArray(data) ? data : []).filter(r => r && isFinite(r.id) && typeof r.text_he === "string").slice(0, 5)
        .map(r => ({ id: +r.id, he: aStr(r.text_he, 400), en: aStr(r.text_en, 400), at: aTime(r.created_at), until: aTime(r.until) })) };
    } catch (e) { return { ok: false, list: [], offline: offline(e) }; }
  }
  async adminMe() {
    if (!this.sess) { this.adminInfo = null; return { ok: false, why: SCOUT_IN }; }
    const uid = this.uid();
    try { const d = await this.rpc("bb_admin_me"); if (this.uid() !== uid) return { ok: false, why: SCOUT_IN };
      this.adminInfo = d && typeof d === "object" && typeof d.role === "string" ? { owner: d.owner === true } : null;
      return { ok: true, admin: !!this.adminInfo, owner: !!(this.adminInfo && this.adminInfo.owner) }; }
    catch (e) { if (!offline(e)) this.adminInfo = null; return { ok: false, why: adminWhy(e), missing: noFn(e), offline: offline(e) }; }
  }
  /* פעולה אחת של לוח המנהל. השרת בודק את הדרגה בכל קריאה — כאן רק סינון של מה שנשלח ומה שחוזר */
  async adminCall(op, a) {
    if (!this.sess) return { ok: false, why: SCOUT_IN };
    a = a && typeof a === "object" ? a : {};
    const uid = this.uid(), id = v => isFinite(v) && +v > 0 && +v < 9e15 ? Math.round(+v) : null, tf = v => v === true ? true : v === false ? false : null;
    const user = v => typeof v === "string" && UUIDRE.test(v) ? v : null;
    try {
      let out;
      if (op === "me") return this.adminMe();
      else if (op === "bugs") {
        const d = await this.rpc("bb_admin_bugs", { p_state: a.state === "open" || a.state === "done" ? a.state : "all", p_before: id(a.before), p_limit: Math.max(1, Math.min(aInt(a.limit) || 50, 200)) });
        out = { list: (Array.isArray(d) ? d : []).filter(r => r && isFinite(r.id)).slice(0, 200).map(r => ({ id: +r.id, at: aTime(r.created_at), ver: aStr(r.ver, 40), lang: aStr(r.lang, 8), platform: aStr(r.platform, 200),
          what: aStr(r.what, 4000), steps: aStr(r.steps, 4000), contact: aStr(r.contact, 200), shot: r.has_shot === true, errors: aInt(r.n_errors), signedIn: r.signed_in === true, email: aStr(r.email, 320),
          done: r.done === true, doneAt: aTime(r.done_at), note: aStr(r.note, 1000) })) };
      } else if (op === "bug") {
        if (!id(a.id)) return { ok: false, why: "?" };
        const r = await this.rpc("bb_admin_bug", { p_id: id(a.id) });
        if (!r || typeof r !== "object") return { ok: false, why: adminWhy(new Error("not_found")) };
        /* צילום המסך — רק תמונה מוטמעת (data:image), לא כתובת חיצונית */
        const shot = typeof r.shot === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.shot) && r.shot.length <= 800000 ? r.shot : "";
        let sys = "", errors = ""; try { sys = r.sys ? JSON.stringify(r.sys, null, 1).slice(0, 20000) : ""; } catch (e) {}
        try { errors = Array.isArray(r.errors) ? r.errors.slice(-20).map(x => typeof x === "string" ? x : x && typeof x.m === "string" ? x.m : JSON.stringify(x)).join("\n").slice(0, 20000) : ""; } catch (e) {}
        out = { bug: { id: +r.id, at: aTime(r.created_at), ver: aStr(r.ver, 40), lang: aStr(r.lang, 8), platform: aStr(r.platform, 200), what: aStr(r.what, 4000), steps: aStr(r.steps, 4000),
          contact: aStr(r.contact, 200), sys, errors, shot, signedIn: r.signed_in === true, email: aStr(r.email, 320), done: r.done === true, doneAt: aTime(r.done_at), note: aStr(r.note, 1000) } };
      } else if (op === "bugSet") {
        if (!id(a.id)) return { ok: false, why: "?" };
        await this.rpc("bb_admin_bug_set", { p_id: id(a.id), p_done: tf(a.done), p_note: typeof a.note === "string" ? a.note.slice(0, 1000) : null }); out = {};
      } else if (op === "bugDelete") {
        if (!id(a.id)) return { ok: false, why: "?" };
        await this.rpc("bb_admin_bug_delete", { p_id: id(a.id) }); out = {};
      } else if (op === "users") {
        const d = await this.rpc("bb_admin_users", { p_q: aStr(a.q, 80), p_limit: Math.max(1, Math.min(aInt(a.limit) || 50, 200)), p_offset: aInt(a.offset) });
        const L = (Array.isArray(d) ? d : []).filter(r => r && user(r.user_id)).slice(0, 200);
        out = { total: L.length ? aInt(L[0].total) : 0, list: L.map(r => ({ uid: r.user_id, email: aStr(r.email, 320), at: aTime(r.created_at), seen: aTime(r.last_sign_in_at),
          team: aStr(r.team_name, 40), num: aStr(r.team_num, 6), profiles: aInt(r.n_profiles), matches: aInt(r.n_matches), lastMatch: aTime(r.last_match), bugs: aInt(r.n_bugs),
          blocked: r.blocked === true, reason: aStr(r.block_reason, 300), role: r.admin_role === "owner" ? "owner" : r.admin_role === "admin" ? "admin" : "", me: r.user_id === uid })) };
      } else if (op === "block") {
        if (!user(a.uid)) return { ok: false, why: "?" };
        await this.rpc("bb_admin_block", { p_user: a.uid, p_block: a.block !== false, p_reason: aStr(a.reason, 300) }); out = {};
      } else if (op === "deleteUser") {
        if (!user(a.uid)) return { ok: false, why: "?" };
        await this.rpc("bb_admin_delete_user", { p_user: a.uid }); out = {};
      } else if (op === "notices") {
        const d = await this.rpc("bb_admin_notices");
        out = { list: (Array.isArray(d) ? d : []).filter(r => r && isFinite(r.id)).slice(0, 30).map(r => ({ id: +r.id, at: aTime(r.created_at), he: aStr(r.text_he, 400), en: aStr(r.text_en, 400), until: aTime(r.until), live: r.live === true })) };
      } else if (op === "noticeAdd") {
        const he = aStr(a.he, 400).trim(); if (he.length < 2) return { ok: false, why: adminWhy(new Error("bad_text")) };
        await this.rpc("bb_admin_notice_add", { p_he: he, p_en: aStr(a.en, 400).trim(), p_days: Math.max(1, Math.min(aInt(a.days) || 7, 60)) }); out = {};
      } else if (op === "noticeOff") {
        if (!id(a.id)) return { ok: false, why: "?" };
        await this.rpc("bb_admin_notice_off", { p_id: id(a.id) }); out = {};
      } else if (op === "stats") {
        const d = await this.rpc("bb_admin_stats"), o = d && typeof d === "object" ? d : {}, st = {};
        for (const k of ["users", "users_7d", "users_30d", "active_1d", "active_7d", "active_30d", "blocked", "teams", "profiles", "matches", "matches_7d", "bugs", "bugs_open", "bugs_7d"]) st[k] = aInt(o[k]);
        st.days = (Array.isArray(o.days) ? o.days : []).slice(-30).map(x => ({ d: aStr(x && x.d, 12), matches: aInt(x && x.matches), players: aInt(x && x.players), users: aInt(x && x.users), bugs: aInt(x && x.bugs) }));
        st.vers = (Array.isArray(o.bug_vers) ? o.bug_vers : []).slice(0, 8).map(x => ({ ver: aStr(x && x.ver, 40), n: aInt(x && x.n) }));
        out = { stats: st };
      } else if (op === "log") {
        const d = await this.rpc("bb_admin_log_list", { p_limit: 100 });
        out = { list: (Array.isArray(d) ? d : []).filter(r => r && isFinite(r.id)).slice(0, 100).map(r => ({ id: +r.id, at: aTime(r.at), by: aStr(r.by_email, 320), action: aStr(r.action, 40), target: aStr(r.target, 80), detail: aStr(r.detail, 400) })) };
      } else return { ok: false, why: "?" };
      if (this.uid() !== uid) return { ok: false, why: SCOUT_IN };   /* החשבון התחלף באמצע */
      return Object.assign({ ok: true }, out);
    } catch (e) {
      const r = { ok: false, why: adminWhy(e) };
      if (noFn(e)) r.missing = true; else if (offline(e)) r.offline = true;
      else if (/not_admin/.test(String(e && e.message || ""))) { r.notAdmin = true; this.adminInfo = null; }
      return r;
    }
  }
  /* ── v78: מנהלי סקאוטינג (supabase/v78_scout_admins.sql) ── */
  /* מהמטמון, בלי רשת: אותו חשבון, ״כן״, ובתוך 14 יום מהבדיקה האחרונה (שעון שחזר אחורה יותר מיום — לא תקף) */
  scoutAdmin() {
    const c = this.scout, me = this.uid(), now = Date.now();
    return !!(c && me && c.uid === me && c.admin === true && now - c.at < SCOUT_TTL && c.at < now + 864e5);
  }
  scoutState() { return { admin: this.scoutAdmin(), at: this.scout && this.scout.uid === this.uid() ? this.scout.at : 0 }; }
  scoutSave(c) {
    this.scout = c || null;
    if (!c || !c.admin) this.adminInfo = null;   /* v81: לא מנהל — אין לוח מנהל */
    if (c) { try { writeAtomic(this.scoutFile, JSON.stringify(c)); } catch (e) {} }
    else { try { fs.unlinkSync(this.scoutFile); } catch (e) {} }
  }
  /* שגיאה מהשרת: הפונקציה חסרה — אין מנהלים בכלל; ״not_admin״ — כבר לא מנהל (מעדכנים את המטמון מיד) */
  scoutFail(e, uid) {
    const r = { ok: false, why: scoutWhy(e) };
    if (noFn(e)) { r.missing = true; if (this.scout) this.scoutSave(null); }
    else if (/not_admin/.test(String(e && e.message || "")) && uid && uid === this.uid()) { r.notAdmin = true; this.scoutSave({ uid, admin: false, at: Date.now() }); }
    else if (offline(e)) r.offline = true;
    r.admin = this.scoutAdmin();
    return r;
  }
  /* בודק בשרת ושומר. בלי רשת — התשובה מהמטמון (admin), עם offline: true */
  async scoutIsAdmin() {
    if (!this.sess) return { ok: false, admin: false, why: SCOUT_IN };
    const uid = this.uid();
    try {
      const d = await this.rpc("bb_scout_is_admin");
      if (this.uid() !== uid) return { ok: false, admin: this.scoutAdmin(), why: SCOUT_IN };   /* החשבון התחלף באמצע */
      const admin = d === true || (Array.isArray(d) && !!d[0] && d[0].bb_scout_is_admin === true);
      this.scoutSave({ uid, admin, at: Date.now() });
      if (admin) { try { await this.adminMe(); } catch (e) {} }   /* v81 */
      return { ok: true, admin };
    } catch (e) { return this.scoutFail(e, uid); }
  }
  async scoutAdmins() {
    if (!this.sess) return { ok: false, why: SCOUT_IN };
    const uid = this.uid();
    try {
      const d = await this.rpc("bb_scout_admins_list");
      const list = (Array.isArray(d) ? d : []).filter(r => r && typeof r.user_id === "string" && UUIDRE.test(r.user_id)).slice(0, 200)
        .map(r => ({ uid: r.user_id, email: typeof r.email === "string" ? r.email.slice(0, 320) : "",
          /* v78: שלוש דרגות — בעלים / מנהל שיכול להוסיף / מנהל */
          role: r.role === "owner" ? "owner" : "admin", canInvite: r.role === "owner" || r.can_invite === true,
          addedBy: typeof r.added_by === "string" && UUIDRE.test(r.added_by) ? r.added_by : "",
          addedByEmail: typeof r.added_by_email === "string" ? r.added_by_email.slice(0, 320) : "",
          at: typeof r.added_at === "string" && r.added_at.length < 40 ? r.added_at : "", me: r.user_id === uid }));
      /* השרת ענה לרשימה — כלומר אני מנהל */
      if (this.uid() === uid) this.scoutSave({ uid, admin: true, at: Date.now() });
      return { ok: true, list };
    } catch (e) { return this.scoutFail(e, uid); }
  }
  async scoutAdminAdd(email) {
    if (!this.sess) return { ok: false, why: SCOUT_IN };
    const em = String(email || "").trim().toLowerCase();
    if (em.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return { ok: false, why: "צריך מייל תקין" };
    const uid = this.uid();
    try { await this.rpc("bb_scout_admin_add", { p_email: em }); }
    catch (e) { return this.scoutFail(e, uid); }
    const l = await this.scoutAdmins();
    return { ok: true, list: l.ok ? l.list : null };
  }
  async scoutAdminRemove(user) {
    if (!this.sess) return { ok: false, why: SCOUT_IN };
    user = String(user || "");
    if (!UUIDRE.test(user)) return { ok: false, why: "המנהל לא נמצא ברשימה — רעננו את הרשימה" };
    const uid = this.uid();
    try { await this.rpc("bb_scout_admin_remove", { p_user: user }); }
    catch (e) { return this.scoutFail(e, uid); }
    /* הסרתי את עצמי — בודקים מיד, כדי שהמצב ייסגר */
    if (user === uid) { await this.scoutIsAdmin(); return { ok: true, list: null, admin: this.scoutAdmin() }; }
    const l = await this.scoutAdmins();
    return { ok: true, list: l.ok ? l.list : null, admin: this.scoutAdmin() };
  }
  /* רק בעלים: ״יכול להוסיף מנהלים״ (canInvite) ו/או בעלים (owner). null = בלי שינוי בשדה הזה */
  async scoutAdminSet(user, canInvite, owner) {
    if (!this.sess) return { ok: false, why: SCOUT_IN };
    user = String(user || "");
    if (!UUIDRE.test(user)) return { ok: false, why: "המנהל לא נמצא ברשימה — רעננו את הרשימה" };
    const b = v => v === true ? true : v === false ? false : null;
    const uid = this.uid();
    try { await this.rpc("bb_scout_admin_set", { p_user: user, p_can_invite: b(canInvite), p_owner: b(owner) }); }
    catch (e) { return this.scoutFail(e, uid); }
    const l = await this.scoutAdmins();
    return { ok: true, list: l.ok ? l.list : null, admin: this.scoutAdmin() };
  }
  async myTeamLabel() {
    if (this.sess && this.sess.user && this.sess.user.name) return "";
    try { const { data } = await this.rest("GET", "bb_team_members?select=label&uid=eq." + encodeURIComponent(this.uid())); return data && data[0] && data[0].label || ""; } catch (e) { return ""; }
  }
  async teamPull() {
    if (!this.sess) return null;
    const me = this.uid();
    const { data: mem } = await this.rest("GET", "bb_team_members?select=team_id,uid,label");
    if (!mem || !mem.length) { if (this.team) { this.team = null; this.saveTeam(); } return null; }
    const tid = mem[0].team_id;
    const { data: tt } = await this.rest("GET", "bb_teams?select=id,code,name,num,owner&id=eq." + tid);
    if (!this.team || this.team.id !== tid) this.team = { id: tid, profiles: {}, matches: {}, since: "" };
    const T = this.team; T.team = tt && tt[0] || null; T.members = mem.map(m => ({ uid: m.uid, label: m.label, me: m.uid === me }));
    /* השם שלי בקבוצה = שם החשבון (אחד בכל המחשבים) */
    const mine = mem.find(m => m.uid === me), want = String(this.label() || "").slice(0, 40);
    if (mine && want && mine.label !== want) { try { await this.rpc("bb_team_label", { p_label: want }); mine.label = want; T.members.forEach(x => { if (x.me) x.label = want; }); } catch (e) {} }
    const others = mem.filter(m => m.uid !== me).map(m => m.uid).filter(u => /^[0-9a-f-]{36}$/i.test(String(u)));
    const alive = new Set(others);
    for (const k of Object.keys(T.profiles)) if (!alive.has(T.profiles[k].owner)) { delete T.profiles[k]; delete T.matches[k]; }
    /* v63: ״מאיפה להמשיך״ לכל חבר בנפרד — חבר חדש מקבל את כל ההיסטוריה שלו */
    if (!T.sinceBy || typeof T.sinceBy !== "object") T.sinceBy = {};
    delete T.since;
    for (const k of Object.keys(T.sinceBy)) if (!alive.has(k)) delete T.sinceBy[k];
    if (others.length) {
      /* 1.14 (legalfix): דרך הפונקציות של v73_privacy.sql (רק שם/סמל/צבע ושדות הסיכום). שרת בלי הפונקציות — השאילתות הישנות */
      let profs = null; this.teamRpc = false;
      try { const d = await this.rpc("bb_team_profiles"); if (Array.isArray(d)) { profs = d.filter(r => r && alive.has(r.owner)); this.teamRpc = true; } }
      catch (e) { if (!noFn(e)) throw e; }
      if (!profs) profs = await this.remoteAll("bb_profiles", "owner,id,name,emoji,color,deleted", "owner=in.(" + others.join(",") + ")");
      for (const r of profs) if (r && validId(r.id)) T.profiles[r.owner + "/" + r.id] = r;
      let pulled = 0;
      /* 1.12.4: רק שדות הסיכום (לא כל המאץ׳ עם sh/bl), עד TEAM_PAGE לכל חבר בכל סנכרון, ותקרה לכל נהג —
         חבר עם הרבה מאצ׳ים גדולים לא ממלא את הזיכרון והדיסק של כולם */
      const sel = "owner,profile_id,at,created_at," + TEAM_FIELDS.map(f => f + ":data->" + f).join(",");
      const num = v => (typeof v === "number" && isFinite(v) ? v : typeof v === "boolean" ? v : typeof v === "string" && /^[a-z]{1,12}$/.test(v) ? v : null);   /* 1.13: kind/drill — מילה קצרה בלבד */
      for (const u of others) {
        const since = T.sinceBy[u] || "";
        const { data: ms } = this.teamRpc ? { data: await this.rpc("bb_team_matches", { p_owner: u, p_since: since || null, p_limit: TEAM_PAGE }) }
          : await this.rest("GET", "bb_matches?select=" + sel + "&owner=eq." + u + (since ? "&created_at=gte." + encodeURIComponent(since) : "") + "&order=created_at.asc&limit=" + TEAM_PAGE);
        for (const m of Array.isArray(ms) ? ms : []) {
          if (!m || !validId(m.profile_id) || !isFinite(m.at)) continue;
          const k = m.owner + "/" + m.profile_id; if (!T.profiles[k]) continue;
          const l = T.matches[k] || (T.matches[k] = []);
          if (!l.some(x => +x.at === +m.at)) { const o = { at: +m.at }; for (const f of TEAM_FIELDS) { const v = num(m[f]); if (v != null) o[f] = v; } l.push(o); pulled++; }
          if (typeof m.created_at === "string" && m.created_at.length < 40 && (!T.sinceBy[u] || m.created_at > T.sinceBy[u])) T.sinceBy[u] = m.created_at;
        }
      }
      /* מטמון ישן (לפני 1.12.4) עם מאצ׳ים מלאים — מצמצמים לשדות הסיכום */
      for (const k in T.matches) { let l = T.matches[k]; if (!Array.isArray(l)) { delete T.matches[k]; continue; }
        if (l.length > 3000) l = l.slice(-3000);
        T.matches[k] = l.filter(x => x && isFinite(x.at)).map(x => { const o = { at: +x.at }; for (const f of TEAM_FIELDS) { const v = num(x[f]); if (v != null) o[f] = v; } return o; }); }
      T.pulled = pulled;
    }
    this.saveTeam();
    /* v82: הרובוט האמיתי של הקבוצה — רק כשהגרסה בשרת השתנתה מורידים את המודל */
    let robot = null; try { robot = await this.robotPull(); } catch (e) { robot = { ok: false, why: robotWhy(e) }; }
    return { members: T.members.length, pulled: T.pulled || 0, robot };
  }

  /* ══════ v82: הרובוט האמיתי של הקבוצה ══════
     הבעלים של הקבוצה מעלה את הקבצים מ־02 (robot-apollo9662.json + robot-apollo9662.glb); כל חבר מוריד ושומר במחשב.
     הנתונים: bb_team_robot דרך bb_team_robot_get/set/clear. המודל: הדלי הפרטי team-robots/<team>/robot-v<ver>.glb */
  robotState() {
    const r = this.robot, t = this.team && this.team.team;
    return { srv: this.robotSrv !== false, has: !!(r && r.ver && r.glbOk), ver: r && r.ver || 0, mine: !!(t && t.owner === this.uid()),
      at: r && r.updated_at || "", name: r && r.data && typeof r.data.version !== "undefined" ? "v" + r.data.version : "" };
  }
  robotWipe() { this.robot = null; try { fs.rmSync(this.robotDir, { recursive: true, force: true }); } catch (e) {} }
  robotSave(meta, glb) {
    fs.mkdirSync(this.robotDir, { recursive: true });
    if (glb) writeAtomic(path.join(this.robotDir, "robot.glb"), glb);
    const m = { team: meta.team, ver: meta.ver, path: meta.path, size: meta.size, updated_at: meta.updated_at || "", data: meta.data };
    writeAtomic(path.join(this.robotDir, "robot.json"), JSON.stringify(m));
    this.robot = robotRead(this.robotDir);
  }
  /* מה שהדף מקבל: הנתונים והמודל, רק של הקבוצה שהחשבון המחובר חבר בה עכשיו */
  robotGet() {
    const r = this.robot, t = this.team && this.team.id;
    if (!this.sess || !r || !r.glbOk || !t || r.team !== t) return { ok: false };
    let glb = null; try { glb = fs.readFileSync(path.join(this.robotDir, "robot.glb")); } catch (e) { return { ok: false }; }
    return { ok: true, ver: r.ver, data: r.data, glb, at: r.updated_at || "" };
  }
  async robotPull() {
    if (!this.sess || !this.team || !this.team.id) { if (this.robot) this.robotWipe(); return null; }
    let d;
    try { d = await this.rpc("bb_team_robot_get"); this.robotSrv = true; }
    catch (e) {
      if (noFn(e)) { this.robotSrv = false; return { ok: false, missing: true }; }
      /* v83: חשבון חסום — גם מה שכבר במחשב נמחק */
      if (/blocked/.test(String(e && e.message || "") + " " + JSON.stringify(e && e.body || ""))) { this.robotWipe(); return { ok: false, blocked: true, why: BLOCKED }; }
      throw e; }
    if (!d || typeof d !== "object" || d.team !== this.team.id || !d.ver) { if (this.robot) this.robotWipe(); return { ok: true, has: false }; }
    const r = this.robot;
    if (r && r.glbOk && r.team === d.team && r.ver === d.ver && r.path === d.path && r.updated_at === d.updated_at) return { ok: true, has: true, same: true };
    /* v84: רק הנתונים השתנו (כיול של הקבוצה) — אותו מודל, בלי להוריד אותו שוב */
    if (r && r.glbOk && r.team === d.team && r.ver === d.ver && r.path === d.path && +r.size === +d.size && robotCheckData(d.data)) { this.robotSave(d, null); return { ok: true, has: true, ver: d.ver, cal: true }; }
    if (!robotPathOk(d.path, d.team) || !(+d.size > 0 && +d.size <= ROBOT_MAX)) return { ok: false, why: "המודל בשרת לא תקין" };
    const glb = await this.robotDownload(d.path);
    if (!glbOk(glb)) return { ok: false, why: "המודל שהורד פגום" };
    this.robotSave(d, glb);
    return { ok: true, has: true, ver: d.ver };
  }
  async robotDownload(p) {
    const go = async tok => {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 120000);
      try {
        const r = await fetch(this.cloud.url + "/storage/v1/object/authenticated/team-robots/" + p.split("/").map(encodeURIComponent).join("/"),
          { headers: { apikey: this.cloud.key, Authorization: "Bearer " + tok }, signal: ctl.signal });
        if (!r.ok) { const e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length > ROBOT_MAX) throw new Error("too big");
        return b;
      } catch (e) { if (e.name === "AbortError") throw new Error("timeout"); throw e; }
      finally { clearTimeout(tm); }
    };
    const tok = await this.token();
    try { return await go(tok); } catch (e) { if (e.status !== 401 || !this.sess) throw e; return go(await this.token(true)); }
  }
  async robotUpload(p, buf, method) {
    const go = async tok => {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 180000);
      try {
        const r = await fetch(this.cloud.url + "/storage/v1/object/team-robots/" + p.split("/").map(encodeURIComponent).join("/"),
          { method: method || "POST", headers: { apikey: this.cloud.key, Authorization: "Bearer " + tok, "Content-Type": "model/gltf-binary", "x-upsert": "true", "cache-control": "no-cache" },
            body: method === "DELETE" ? undefined : buf, signal: ctl.signal });
        const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
        if (!r.ok) { const e = new Error(j && (j.message || j.error) || "HTTP " + r.status); e.status = r.status; e.body = j; throw e; }
        return j;
      } catch (e) { if (e.name === "AbortError") throw new Error("timeout"); throw e; }
      finally { clearTimeout(tm); }
    };
    const tok = await this.token();
    try { return await go(tok); } catch (e) { if (e.status !== 401 || !this.sess) throw e; return go(await this.token(true)); }
  }
  /* v83: הנתיב של המודל שבשרת עכשיו (לא מהמטמון — הוא יכול להיות ישן או חסר). אין מודל — ריק.
     v86: שגיאה (רשת, שרת) — null, לא ״אין קובץ ישן״: לא מוחקים לפיה, רק רושמים ביומן. הניקוי אחרי ההעלאה (robotPrune) תופס את מה שנשאר */
  async robotSrvPath() {
    try { const d = await this.rpc("bb_team_robot_get");
      return d && typeof d === "object" && d.team === this.team.id && robotPathOk(d.path, this.team.id) ? d.path : ""; }
    catch (e) { console.warn("[robot] robotSrvPath:", e && e.message || e); return null; }
  }
  /* v86: כל המודלים בתיקייה של הקבוצה באחסון (רק robot-v<n>.glb) */
  async robotList() {
    const team = this.team && this.team.id; if (!team) return [];
    const go = async tok => {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
      try {
        const r = await fetch(this.cloud.url + "/storage/v1/object/list/team-robots",
          { method: "POST", headers: { apikey: this.cloud.key, Authorization: "Bearer " + tok, "Content-Type": "application/json" },
            body: JSON.stringify({ prefix: team, limit: 1000, offset: 0 }), signal: ctl.signal });
        const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
        if (!r.ok) { const e = new Error(j && (j.message || j.error) || "HTTP " + r.status); e.status = r.status; throw e; }
        return Array.isArray(j) ? j : [];
      } catch (e) { if (e.name === "AbortError") throw new Error("timeout"); throw e; }
      finally { clearTimeout(tm); }
    };
    const tok = await this.token();
    let a; try { a = await go(tok); } catch (e) { if (e.status !== 401 || !this.sess) throw e; a = await go(await this.token(true)); }
    return a.map(o => o && typeof o.name === "string" ? (o.name.indexOf("/") >= 0 ? o.name : team + "/" + o.name) : "").filter(p => robotPathOk(p, team));
  }
  /* v86: אחרי העלאה מוצלחת — מוחקים כל מודל אחר של הקבוצה (גרסאות ישנות שנשארו כשמחיקה קודמת נכשלה). רק הבעלים; שגיאה — ביומן בלבד */
  async robotPrune(keep) {
    const t = this.team && this.team.team;
    if (!t || t.owner !== this.uid() || !this.team.id) return 0;
    let list = []; try { list = await this.robotList(); } catch (e) { console.warn("[robot] robotList:", e && e.message || e); return 0; }
    let n = 0;
    for (const p of list) { if (p === keep || !robotPathOk(p, this.team.id)) continue;
      try { await this.robotUpload(p, null, "DELETE"); n++; } catch (e) { console.warn("[robot] delete old model:", e && e.message || e); } }
    return n;
  }
  /* רק הבעלים של הקבוצה. json = הטקסט של robot-apollo9662.json, glb = הקובץ (Buffer) */
  async robotPush(json, glb) {
    if (!this.sess) return { ok: false, why: "צריך להתחבר לחשבון קודם" };
    if (this.tosWait()) return { ok: false, needTos: true, why: TOS_WAIT };
    const t = this.team && this.team.team;
    if (!t || !this.team.id) return { ok: false, why: "צריך להיות בקבוצה" };
    if (t.owner !== this.uid()) return { ok: false, why: "רק מי שפתח את הקבוצה מעלה את הרובוט" };
    const chk = robotCheck(json, glb);
    if (!chk.ok) return chk;
    /* v83: השרת מגביל את הנתונים ל־512 ק״ב (בבתים, לא בתווים) — בודקים לפני שמעלים את המודל */
    if (Buffer.byteLength(JSON.stringify(chk.data), "utf8") > ROBOT_JSON_MAX) return { ok: false, why: "קובץ הנתונים גדול מדי (עד 512 ק״ב)" };
    const p = this.team.id + "/robot-v" + chk.ver + ".glb";
    try {
      const old = await this.robotSrvPath();
      await this.robotUpload(p, glb, "POST");
      const d = await this.rpc("bb_team_robot_set", { p_ver: chk.ver, p_data: chk.data, p_path: p, p_size: glb.length });
      this.robotSrv = true;
      if (old && old !== p && robotPathOk(old, this.team.id)) { try { await this.robotUpload(old, null, "DELETE"); } catch (e) { console.warn("[robot] delete old model:", e && e.message || e); } }
      await this.robotPrune(p);
      this.robotSave(d && d.ver ? d : { team: this.team.id, ver: chk.ver, path: p, size: glb.length, updated_at: new Date().toISOString(), data: chk.data }, glb);
      return { ok: true, ver: chk.ver, parts: chk.parts, robot: this.robotState() };
    } catch (e) { return { ok: false, why: robotWhy(e), missing: noFn(e) || /bucket not found/i.test(String(e.message)) }; }
  }
  /* v84: כיול של הקבוצה — רק הבעלים; נשמר כ־data.cal באותה רשומה, עם אותו מודל (אותה גרסה ואותו נתיב) */
  async robotCal(cal) {
    if (!this.sess) return { ok: false, why: "צריך להתחבר לחשבון קודם" };
    if (this.tosWait()) return { ok: false, needTos: true, why: TOS_WAIT };
    const t = this.team && this.team.team, r = this.robot;
    if (!t || !this.team.id) return { ok: false, why: "צריך להיות בקבוצה" };
    if (t.owner !== this.uid()) return { ok: false, why: "רק מי שפתח את הקבוצה משנה את הכיול" };
    if (!r || !r.glbOk || r.team !== this.team.id || !r.data || !r.path) return { ok: false, why: "קודם מעלים את הרובוט" };
    const c = calCheck(cal);
    if (!c) return { ok: false, why: "ערכי הכיול לא תקינים" };
    const data = Object.assign({}, r.data);
    if (Object.keys(c).length) data.cal = c; else delete data.cal;
    if (Buffer.byteLength(JSON.stringify(data), "utf8") > ROBOT_JSON_MAX) return { ok: false, why: "קובץ הנתונים גדול מדי (עד 512 ק״ב)" };
    try {
      const d = await this.rpc("bb_team_robot_set", { p_ver: r.ver, p_data: data, p_path: r.path, p_size: r.size });
      this.robotSave(Object.assign({ team: r.team, ver: r.ver, path: r.path, size: r.size, updated_at: new Date().toISOString() }, d && d.ver ? d : {}, { data }), null);
      return { ok: true, robot: this.robotState() };
    } catch (e) { return { ok: false, why: robotWhy(e) }; }
  }
  async robotClear() {
    if (!this.sess) return { ok: false, why: "צריך להתחבר לחשבון קודם" };
    const t = this.team && this.team.team;
    if (!t || t.owner !== this.uid()) return { ok: false, why: "רק מי שפתח את הקבוצה מוחק את הרובוט" };
    try {
      const old = await this.robotSrvPath();
      if (old && robotPathOk(old, this.team.id)) { try { await this.robotUpload(old, null, "DELETE"); } catch (e) { console.warn("[robot] delete model:", e && e.message || e); } }
      await this.rpc("bb_team_robot_clear");
      await this.robotPrune(null);   /* v86: וגם כל מה שנשאר בתיקייה */
      this.robotWipe(); return { ok: true, robot: this.robotState() };
    } catch (e) { return { ok: false, why: robotWhy(e) }; }
  }
}
module.exports = { Sync, DEFAULT_CLOUD, heb, signupMeta, TEAM_FIELDS, robotCheck, glbOk, calCheck };
