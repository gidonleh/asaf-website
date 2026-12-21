// Admin dashboard. The code is checked by the orders script, never in this file.
const DEFAULT_STATUSES = ["חדש", "בציור", "ממתין לשליחה", "נשלח", "בוטל"];
const STATUS_ICONS = { "חדש": "🆕", "בציור": "🖍️", "ממתין לשליחה": "📦", "נשלח": "✅", "בוטל": "✖️" };
const DONE = ["נשלח", "בוטל"];

let code = sessionStorage.getItem("adminCode") || "";
let orders = [];
let statuses = DEFAULT_STATUSES;
let filter = "פעילות";

const $ = (id) => document.getElementById(id);
const loginEl = $("login"), dashEl = $("dash"), listEl = $("orders");
const dashStatus = $("dash-status");

function setDashStatus(text, isError) {
  dashStatus.textContent = text;
  dashStatus.className = "dash-status" + (isError ? " error" : "");
}

function errorText(err) {
  if (err === "bad_code") return "קוד שגוי.";
  if (err === "locked") return "יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.";
  if (err === "not_configured") return "לא הוגדר קוד כניסה בסקריפט של גוגל.";
  return "אין חיבור לשרת ההזמנות. נסו שוב.";
}

// ---------- Login ----------
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("login-btn");
  btn.disabled = true;
  $("login-error").textContent = "";
  const ok = await load($("code").value.trim(), true);
  btn.disabled = false;
  if (!ok) $("code").select();
});

$("logout-btn").addEventListener("click", () => {
  sessionStorage.removeItem("adminCode");
  code = "";
  orders = [];
  listEl.innerHTML = "";
  dashEl.hidden = true;
  loginEl.hidden = false;
  $("code").value = "";
});

$("refresh-btn").addEventListener("click", () => load(code));

async function load(tryCode, fromLogin) {
  if (!fromLogin) setDashStatus("טוען...");
  let res;
  try {
    res = await callApi({ action: "list", code: tryCode });
  } catch (err) {
    res = { ok: false, error: "network" };
    console.error(err);
  }
  if (!res.ok) {
    if (fromLogin || dashEl.hidden || res.error === "bad_code" || res.error === "locked") {
      $("login-error").textContent = errorText(res.error);
      if (!fromLogin) { dashEl.hidden = true; loginEl.hidden = false; }
    } else {
      setDashStatus(errorText(res.error), true);
    }
    return false;
  }
  code = tryCode;
  sessionStorage.setItem("adminCode", code);
  orders = res.orders || [];
  statuses = res.statuses || DEFAULT_STATUSES;
  loginEl.hidden = true;
  dashEl.hidden = false;
  setDashStatus(`עודכן ב-${new Date().toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}`);
  render();
  return true;
}

// ---------- Helpers ----------
function parseDue(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s || "");
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}
function fmtDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "2-digit" }) +
    " " + d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
}
function isOverdue(o) {
  const d = parseDue(o.due);
  if (!d || DONE.includes(o.status)) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return d < today;
}
function contactLink(contact) {
  const a = document.createElement("a");
  a.textContent = contact;
  a.dir = "ltr";
  if (/\S+@\S+\.\S+/.test(contact)) a.href = `mailto:${contact}`;
  else {
    const digits = contact.replace(/[^\d+]/g, "");
    a.href = `tel:${digits}`;
  }
  return a;
}

// ---------- Filters, search, sort ----------
function renderFilters() {
  const counts = { "פעילות": orders.filter((o) => !DONE.includes(o.status)).length, "הכל": orders.length };
  statuses.forEach((s) => { counts[s] = orders.filter((o) => o.status === s).length; });
  const el = $("filters");
  el.innerHTML = "";
  ["פעילות", ...statuses, "הכל"].forEach((name) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "filter";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(filter === name));
    b.textContent = `${STATUS_ICONS[name] || (name === "הכל" ? "📋" : "⭐")} ${name}`;
    const c = document.createElement("span");
    c.className = "count";
    c.textContent = counts[name];
    b.appendChild(c);
    b.addEventListener("click", () => { filter = name; render(); });
    el.appendChild(b);
  });
}

function visibleOrders() {
  const q = $("search").value.trim().toLowerCase();
  let list = orders.filter((o) =>
    filter === "הכל" ? true : filter === "פעילות" ? !DONE.includes(o.status) : o.status === filter);
  if (q) {
    list = list.filter((o) =>
      [o.name, o.contact, o.subjects, o.description, o.dedication, o.notes, o.payment]
        .join(" ").toLowerCase().includes(q));
  }
  const sort = $("sort").value;
  const t = (iso) => new Date(iso).getTime() || 0;
  list.sort((a, b) => {
    if (sort === "old") return t(a.created) - t(b.created);
    if (sort === "updated") return t(b.updated) - t(a.updated);
    if (sort === "due") {
      const da = parseDue(a.due), db = parseDue(b.due);
      if (da && db) return da - db;
      if (da) return -1;
      if (db) return 1;
      return t(a.created) - t(b.created);
    }
    return t(b.created) - t(a.created);
  });
  return list;
}

$("search").addEventListener("input", () => render());
$("sort").addEventListener("change", () => render());

// ---------- Cards ----------
function render() {
  renderFilters();
  const list = visibleOrders();
  listEl.innerHTML = "";
  $("empty").hidden = list.length > 0;
  const tpl = $("order-tpl");
  list.forEach((o) => {
    const card = tpl.content.firstElementChild.cloneNode(true);
    card.dataset.status = o.status;
    card.classList.toggle("overdue", isOverdue(o));
    card.querySelector(".oc-name").textContent = o.name;
    card.querySelector(".oc-date").textContent = fmtDate(o.created);
    card.querySelector(".oc-subjects").textContent = o.subjects;
    card.querySelector(".oc-desc").textContent = o.description;
    card.querySelector(".oc-contact").appendChild(contactLink(o.contact));
    card.querySelector(".oc-color").textContent = o.color || "-";
    card.querySelector(".oc-due").textContent = (o.due || "לא דחוף") + (isOverdue(o) ? " ⏰ עבר!" : "");
    card.querySelector(".oc-dedication").textContent = o.dedication || "-";

    const sel = card.querySelector(".oc-status");
    statuses.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = `${STATUS_ICONS[s] || ""} ${s}`;
      sel.appendChild(opt);
    });
    sel.value = o.status;
    const pay = card.querySelector(".oc-payment");
    const notes = card.querySelector(".oc-notes");
    pay.value = o.payment;
    notes.value = o.notes;

    const saved = card.querySelector(".oc-saved");
    const markDirty = () => { card.classList.add("dirty"); saved.textContent = ""; };
    pay.addEventListener("input", markDirty);
    notes.addEventListener("input", markDirty);

    const save = async () => {
      const fields = { status: sel.value, payment: pay.value.trim(), notes: notes.value.trim() };
      saved.className = "oc-saved";
      saved.textContent = "שומר...";
      try {
        const res = await callApi({ action: "update", code, id: o.id, fields });
        if (!res.ok) throw new Error(res.error);
        Object.assign(o, fields, { updated: new Date().toISOString() });
        card.classList.remove("dirty");
        card.dataset.status = o.status;
        card.classList.toggle("overdue", isOverdue(o));
        saved.textContent = "נשמר ✓";
        renderFilters();
      } catch (err) {
        console.error(err);
        saved.className = "oc-saved error";
        saved.textContent = errorText(err.message);
      }
    };
    sel.addEventListener("change", save);
    card.querySelector(".oc-save").addEventListener("click", save);

    card.querySelector(".oc-delete").addEventListener("click", async () => {
      if (!confirm(`למחוק את ההזמנה של ${o.name}? אי אפשר לשחזר.`)) return;
      try {
        const res = await callApi({ action: "delete", code, id: o.id });
        if (!res.ok) throw new Error(res.error);
        orders = orders.filter((x) => x.id !== o.id);
        render();
      } catch (err) {
        console.error(err);
        saved.className = "oc-saved error";
        saved.textContent = errorText(err.message);
      }
    });

    listEl.appendChild(card);
  });
}

// Stay logged in for this browser tab
if (code) load(code);
