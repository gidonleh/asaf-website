// Asaf's drawing orders: storage and admin API.
// Paste into a new project at script.google.com (or a Sheet's Extensions > Apps Script),
// then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
// Put the web-app URL in API_URL in config.js.
//
// >>> Type the admin code between the quotes on the next line <<<
const ADMIN_CODE = "";

// Emails for new orders go to the Google account that owns this script.
// To use another address, put it between the quotes. "none" turns emails off.
const NOTIFY_EMAIL = "";
const SITE_ADMIN_URL = "https://gidonleh.github.io/asaf-website/admin.html";

const SHEET_NAME = "הזמנות";
const HEADERS = ["id", "נוצר", "שם", "יצירת קשר", "מה לצייר", "תיאור", "צבע", "עד מתי",
                 "הקדשה", "סטטוס", "תמורה", "הערות", "עודכן"];
const KEYS = ["id", "created", "name", "contact", "subjects", "description", "color", "due",
              "dedication", "status", "payment", "notes", "updated"];
const EDITABLE = ["status", "payment", "notes"];
const STATUSES = ["חדש", "בציור", "ממתין לשליחה", "נשלח", "בוטל"];
const MAX_FAILS = 8;          // wrong codes allowed...
const LOCK_SECONDS = 15 * 60; // ...before the admin login locks for 15 minutes

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: "bad_request" });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    switch (req.action) {
      case "create": return json(createOrder(req.order || {}));
      case "list":   return json(withAdmin(req.code, listOrders));
      case "update": return json(withAdmin(req.code, () => updateOrder(req.id, req.fields || {})));
      case "delete": return json(withAdmin(req.code, () => deleteOrder(req.id)));
      default:       return json({ ok: false, error: "unknown_action" });
    }
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json({ ok: true, service: "asaf-orders" });
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Works both inside a Sheet and as a standalone script: a standalone script
// creates its own spreadsheet ("הזמנות אסף" in your Drive) on first use.
function spreadsheet() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create("הזמנות אסף");
  props.setProperty("SHEET_ID", ss.getId());
  return ss;
}

// Run this once from the editor (▶ Run) to approve permissions and create the spreadsheet.
function setup() {
  const ss = spreadsheet();
  sheet();
  console.log("Orders spreadsheet: " + ss.getUrl());
  console.log("Emails go to: " + (notifyAddress() || "(off)"));
}

function sheet() {
  const ss = spreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
  }
  return sh;
}

function withAdmin(code, fn) {
  if (String(ADMIN_CODE).trim().length < 4) return { ok: false, error: "not_configured" };
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get("fails") || 0);
  if (fails >= MAX_FAILS) return { ok: false, error: "locked" };
  if (String(code || "") !== ADMIN_CODE) {
    cache.put("fails", String(fails + 1), LOCK_SECONDS);
    return { ok: false, error: "bad_code" };
  }
  cache.remove("fails");
  return fn();
}

// Leading apostrophe stores the value as plain text: keeps phone zeros and dates as typed,
// and stops anything that looks like a formula from running.
function clean(v, max) {
  return "'" + String(v == null ? "" : v).slice(0, max || 500);
}

function createOrder(o) {
  if (o.honey) return { ok: true };                      // spam trap filled: pretend success
  if (!String(o.name || "").trim() || !String(o.contact || "").trim()) return { ok: false, error: "missing_fields" };
  const now = "'" + new Date().toISOString();
  const id = Utilities.getUuid().slice(0, 8);
  sheet().appendRow([
    id, now, clean(o.name, 80), clean(o.contact, 80), clean(o.subjects, 400), clean(o.description, 2000),
    clean(o.color, 40), clean(o.due, 20), clean(o.dedication, 120), "'" + STATUSES[0], "", "", now,
  ]);
  notify(o);
  return { ok: true, id: id };
}

// Email for each new order. A failure here never loses the order: it is already saved.
function notifyAddress() {
  if (NOTIFY_EMAIL === "none") return "";
  if (NOTIFY_EMAIL.indexOf("@") > 0) return NOTIFY_EMAIL;
  return Session.getEffectiveUser().getEmail();
}

function notify(o) {
  const to = notifyAddress();
  if (!to) return;
  const t = (v, max) => String(v == null ? "" : v).slice(0, max || 500);
  const lines = [
    ["מה לצייר", t(o.subjects, 400) || "(לא נבחר)"],
    ["תיאור", t(o.description, 2000) || "(אין)"],
    ["צבע", t(o.color, 40)],
    ["עד מתי", t(o.due, 20) || "לא דחוף"],
    ["הקדשה", t(o.dedication, 120) || "(אין)"],
    ["שם", t(o.name, 80)],
    ["יצירת קשר", t(o.contact, 80)],
  ];
  const body = lines.map(l => l[0] + ": " + l[1]).join("\n") + "\n\nמסך הניהול: " + SITE_ADMIN_URL;
  try {
    MailApp.sendEmail({
      to: to,
      subject: "🖍️ הזמנת ציור חדשה מ" + t(o.name, 80) + ": " + (t(o.subjects, 100) || "רעיון משלו"),
      body: body,
      name: "האתר של אסף",
    });
  } catch (err) {
    console.error("notify failed: " + err);
  }
}

function listOrders() {
  const values = sheet().getDataRange().getValues();
  const orders = values.slice(1).filter(r => r[0]).map(r => {
    const o = {};
    KEYS.forEach((k, i) => { o[k] = r[i] instanceof Date ? r[i].toISOString() : String(r[i]); });
    return o;
  });
  return { ok: true, orders: orders, statuses: STATUSES };
}

function findRow(id) {
  const ids = sheet().getRange(1, 1, sheet().getLastRow(), 1).getValues();
  for (let i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  return -1;
}

function updateOrder(id, fields) {
  const row = findRow(id);
  if (row < 0) return { ok: false, error: "not_found" };
  const sh = sheet();
  EDITABLE.forEach(k => {
    if (!(k in fields)) return;
    if (k === "status" && STATUSES.indexOf(fields[k]) < 0) return;
    sh.getRange(row, KEYS.indexOf(k) + 1).setValue(clean(fields[k], 1000));
  });
  sh.getRange(row, KEYS.indexOf("updated") + 1).setValue("'" + new Date().toISOString());
  return { ok: true };
}

function deleteOrder(id) {
  const row = findRow(id);
  if (row < 0) return { ok: false, error: "not_found" };
  sheet().deleteRow(row);
  return { ok: true };
}

// ===== END OF FILE: this must be the last line =====
