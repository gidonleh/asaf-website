// Where orders are sent.
// Preferred: Web3Forms (https://web3forms.com). Paste the free access key below.
// While the key is empty, orders go through FormSubmit.co instead.
const ORDER_EMAIL = "chemgadi@gmail.com";
const WEB3FORMS_KEY = "";
const FORM_ENDPOINT = WEB3FORMS_KEY
  ? "https://api.web3forms.com/submit"
  : `https://formsubmit.co/ajax/${ORDER_EMAIL}`;

// Ready-made ideas. Add or remove lines freely: [emoji, name]
const SUBJECTS = [
  { group: "דינוזאורים", items: [
    ["🦖", "טירנוזאורוס רקס"],
    ["🦖", "ולוצירפטור"],
    ["🦖", "ספינוזאורוס"],
    ["🦕", "טריצרטופס"],
    ["🦕", "סטגוזאורוס"],
    ["🦕", "ברכיוזאורוס"],
    ["🦅", "פטרודקטיל"],
  ]},
  { group: "עכבישים וחרקים", items: [
    ["🕷️", "עכביש"],
    ["🐞", "פרת משה רבנו"],
    ["🦋", "פרפר"],
    ["🐝", "דבורה"],
    ["🐜", "נמלה"],
    ["🪲", "חיפושית"],
    ["🦗", "חרגול"],
    ["🐌", "חילזון"],
  ]},
  { group: "בים", items: [
    ["🦀", "סרטן"],
    ["🐙", "תמנון"],
    ["🦈", "כריש"],
    ["🐳", "לווייתן"],
    ["🐠", "דג"],
    ["🐢", "צב"],
  ]},
  { group: "עוד חיות", items: [
    ["🐱", "חתול"],
    ["🐶", "כלב"],
    ["🦁", "אריה"],
    ["🐍", "נחש"],
    ["🦉", "ינשוף"],
    ["🐉", "דרקון"],
  ]},
  { group: "עוד רעיונות", items: [
    ["🚀", "חללית"],
    ["🚗", "מכונית"],
    ["🏰", "טירה"],
    ["🤖", "רובוט"],
    ["🌳", "עץ"],
    ["✨", "משהו אחר (כתבו למטה)"],
  ]},
];

// ---------- Gallery ----------
const galleryGrid = document.getElementById("gallery-grid");
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCaption = document.getElementById("lightbox-caption");
const gallery = typeof GALLERY !== "undefined" ? GALLERY : [];

document.getElementById("gallery-empty").hidden = gallery.length > 0;
gallery.forEach((item, i) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "gallery-item";
  btn.style.setProperty("--tilt", `${[-2, 1.5, -1, 2, -1.5, 1][i % 6]}deg`);
  const img = document.createElement("img");
  img.src = `images/gallery/${item.file}`;
  img.alt = item.title || "ציור של אסף";
  img.loading = "lazy";
  const cap = document.createElement("span");
  cap.className = "gallery-caption";
  cap.textContent = item.title || "";
  btn.append(img, cap);
  btn.addEventListener("click", () => {
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightboxCaption.textContent = item.title || "";
    lightbox.showModal();
  });
  galleryGrid.appendChild(btn);
});
document.getElementById("lightbox-close").addEventListener("click", () => lightbox.close());
lightbox.addEventListener("click", (e) => { if (e.target === lightbox) lightbox.close(); });

// ---------- Order form ----------
const form = document.getElementById("order-form");
const subjectsEl = document.getElementById("subjects");
const statusEl = document.getElementById("form-status");
const submitBtn = document.getElementById("submit-btn");
const thanksEl = document.getElementById("thanks");

// Build the picture-choice chips
for (const { group, items } of SUBJECTS) {
  const wrap = document.createElement("div");
  wrap.className = "chip-group";
  const title = document.createElement("h3");
  title.textContent = group;
  wrap.appendChild(title);
  const list = document.createElement("div");
  list.className = "chip-list";
  for (const [emoji, name] of items) {
    const label = document.createElement("label");
    label.className = "chip";
    label.innerHTML = `<input type="checkbox" value=""><span class="chip-emoji" aria-hidden="true"></span><span class="chip-name"></span>`;
    label.querySelector("input").value = name;
    label.querySelector(".chip-emoji").textContent = emoji;
    label.querySelector(".chip-name").textContent = name;
    list.appendChild(label);
  }
  wrap.appendChild(list);
  subjectsEl.appendChild(wrap);
}

// No due dates in the past
const today = new Date();
document.getElementById("due").min =
  new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function showError(id, show) {
  document.getElementById(id).hidden = !show;
}

function validate() {
  const chosen = [...subjectsEl.querySelectorAll("input:checked")].map((i) => i.value);
  const description = form.querySelector("#description").value.trim();
  const name = form.querySelector("#name").value.trim();
  const contact = form.querySelector("#contact").value.trim();

  const subjectsOk = chosen.length > 0 || description.length > 0;
  const nameOk = name.length > 0;
  const contactOk = /\S+@\S+\.\S+/.test(contact) || contact.replace(/\D/g, "").length >= 9;

  showError("subjects-error", !subjectsOk);
  showError("name-error", !nameOk);
  showError("contact-error", !contactOk);

  const firstBad = !subjectsOk ? subjectsEl : !nameOk ? document.getElementById("name")
    : !contactOk ? document.getElementById("contact") : null;
  if (firstBad) {
    firstBad.scrollIntoView({ behavior: "smooth", block: "center" });
    return null;
  }
  return { chosen, description, name, contact };
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = validate();
  if (!data) return;

  const color = form.querySelector('input[name="צבע"]:checked').value;
  const due = form.querySelector("#due").value;
  const dedication = form.querySelector("#dedication").value.trim();

  const payload = {
    "_subject": `ציור חדש בשביל ${data.name}: ${data.chosen.join(", ") || "רעיון משלו"}`,
    "_template": "table",
    "_honey": form._honey.value,
    "מה לצייר": data.chosen.join(", ") || "(לא נבחר, ראו תיאור)",
    "תיאור": data.description || "(אין)",
    "צבע": color,
    "עד מתי": due ? due.split("-").reverse().join("/") : "לא דחוף",
    "הקדשה": dedication || "(אין)",
    "שם": data.name,
    "יצירת קשר": data.contact,
  };
  if (/\S+@\S+\.\S+/.test(data.contact)) payload["_replyto"] = data.contact;

  // Web3Forms wants its key and plain field names; FormSubmit uses _subject etc.
  let body = payload;
  if (WEB3FORMS_KEY) {
    body = { access_key: WEB3FORMS_KEY, subject: payload._subject, from_name: "האתר של אסף", botcheck: payload._honey };
    for (const [k, v] of Object.entries(payload)) if (!k.startsWith("_")) body[k] = v;
    if (payload._replyto) body.replyto = payload._replyto;
  }

  submitBtn.disabled = true;
  statusEl.className = "form-status";
  statusEl.textContent = "שולחים...";

  // Never leave the visitor waiting forever
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === "false" || json.success === false) {
      throw new Error(json.message || res.statusText);
    }
    form.hidden = true;
    thanksEl.hidden = false;
    thanksEl.focus();
    thanksEl.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (err) {
    console.error("Order failed:", err);
    showMailFallback(payload);
  } finally {
    clearTimeout(timer);
    submitBtn.disabled = false;
  }
});

// Backup: open the visitor's mail app with the whole order already written
function showMailFallback(payload) {
  const lines = Object.entries(payload)
    .filter(([k]) => !k.startsWith("_"))
    .map(([k, v]) => `${k}: ${v}`);
  const href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent(payload._subject)}` +
    `&body=${encodeURIComponent(lines.join("\n"))}`;
  statusEl.className = "form-status error";
  statusEl.innerHTML = "";
  statusEl.append("אופס, השליחה לא עבדה. ");
  const a = document.createElement("a");
  a.href = href;
  a.className = "btn";
  a.textContent = "📧 לשלוח את ההזמנה במייל";
  statusEl.append(document.createElement("br"), a);
}

document.getElementById("again-btn").addEventListener("click", () => {
  form.reset();
  statusEl.textContent = "";
  thanksEl.hidden = true;
  form.hidden = false;
  document.getElementById("order").scrollIntoView({ behavior: "smooth" });
});
