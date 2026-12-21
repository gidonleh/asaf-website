// The Google Apps Script web-app URL that stores orders (see apps-script/Code.gs).
const API_URL = "https://script.google.com/macros/s/AKfycbw5u-Rtj-LFNAZdEm3vNU3JW1fs7JTqZt3hKRULjuz1WkE-nnVH7y2bR0T4xROpUn3s/exec";

// Sends one request to the orders script. Plain-text body avoids a CORS preflight,
// which Apps Script web apps do not answer.
async function callApi(payload, timeoutMs = 25000) {
  if (!API_URL) throw new Error("API_URL is not set in config.js");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
