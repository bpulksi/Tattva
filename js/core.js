// Basics shared by every view: formatting, storage, costs and tax.
// Costs are ported from the engine's costs.py; smoke checks the constants still match it.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const latin = (s) => s.replace(/[०-९]/g, (c) => c.charCodeAt(0) - 0x966);   // ५०० -> 500
export const fin = (v) => v != null && isFinite(v);
export const fmt = (v, d = 1) => fin(v) ? Number(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—";
// Up and down carry a sign and an arrow, never colour alone.
export const pct = (v, d = 1) => fin(v) ? (v > 0 ? "▲ +" : v < 0 ? "▼ −" : "") + fmt(Math.abs(v), d) + "%" : "—";
export const cls = (v) => !fin(v) ? "" : v > 0 ? "up" : v < 0 ? "down" : "";
export const rs = (v, d = 0) => fin(v) ? "Rs " + fmt(v, d) : "—";
// A gain or loss in rupees, with its sign and arrow (colour alone never carries the meaning).
export const rsd = (v, d = 0) => fin(v) ? (v > 0 ? "▲ +" : v < 0 ? "▼ −" : "") + "Rs " + fmt(Math.abs(v), d) : "—";
// Inline SVG marks for empty states and small explanations; drawn here so no file or font carries an icon.
const GLYPHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4-4"/>',
  compare: '<rect x="3" y="4" width="7" height="16" rx="2"/><rect x="14" y="4" width="7" height="16" rx="2"/>',
  sliders: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  sheet: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  chart: '<path d="M4 19V5M4 19h16"/><path d="M8 15l4-5 3 3 4-6"/>',
  journal: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
};
export const glyph = (k, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[k] || GLYPHS.search}</svg>`;
// title, text and action are HTML built by the calling view from escaped values.
export const emptyState = ({ icon = "search", title = "", text = "", action = "", compact = false }) =>
  `<div class="empty-state${compact ? " compact" : ""}"><span class="empty-ico" aria-hidden="true">${glyph(icon, compact ? 18 : 22)}</span>${title ? `<h3 aria-level="2">${title}</h3>` : ""}<p>${text}</p>${action ? `<div class="empty-actions">${action}</div>` : ""}</div>`;
export const lakh = (v) => fin(v) ? fmt(v / 1e5, 1) : "—";
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = iso(new Date());
// "2026-12-11" -> "11 Dec 2026": how people read dates. ISO stays in storage and tables that sort.
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const day = (s) => {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s || ""); if (!m) return s || "—";
  return m[3] ? `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}` : `${MON[+m[2] - 1]} ${m[1]}`;   // "2026-12" -> "Dec 2026"
};
// Weekdays the exchange was shut since the last session, as "24 and 25 Dec"; "" when there were none.
export const closedDays = (closed) => {
  const by = {};
  for (const c of closed || []) (by[c.date.slice(0, 7)] ||= []).push(+c.date.slice(8, 10));
  return Object.keys(by).sort().map((m) => {
    const d = by[m].sort((a, b) => a - b);
    return `${d.length > 1 ? `${d.slice(0, -1).join(", ")} and ${d.at(-1)}` : d[0]} ${MON[+m.slice(5) - 1]}`;
  }).join(", ");
};
export const uid = () => Math.random().toString(36).slice(2, 9);
export const median = (xs) => { const v = xs.filter(fin).sort((a, b) => a - b); const k = v.length >> 1; return v.length ? (v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2) : null; };
export const avg = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
export const daysSince = (d) => d ? Math.round((new Date(today) - new Date(d)) / 864e5) : null;

// Everything a reader enters stays in this browser. Keys from the first site (tattva.v1.*) are reused,
// so moving to this version keeps portfolios, trades, watchlist and saved screens.
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};

// ---------------------------------------------------------------- costs and tax
export const TIERS = [[50000, .0036], [500000, .0033], [2000000, .0031], [10000000, .0027], [Infinity, .0024]];
export const SEBON = .00015, DP = 25;
// Gains tax: today's rates come from meta.costs (the engine's dated schedule) once data loads.
export const TAX = { long: .0375, short: .05, since: "2026-09-22", div: .05 };   // div: dividend tax, cash and bonus (costs.DIVIDEND_TAX)
export const setTax = (c) => { if (c) { TAX.long = c.cgt_long; TAX.short = c.cgt_short; if (fin(c.dividend_tax)) TAX.div = c.dividend_tax; const s = (c.cgt_schedule || []).at(-1); if (s) TAX.since = s[0]; } };
export const taxPct = (r) => fmt(100 * r, (100 * r) % 1 ? 2 : 0) + "%";
export const comm = (a) => { for (const [c, r] of TIERS) if (a <= c) return Math.max(a * r, 10); };
export const tradeCost = (a) => comm(a) + a * SEBON + DP;
export const taxRate = (days) => days > 365 ? TAX.long : TAX.short;

// The exchange's reset price on a bonus or rights ex-day, from the last close before it: the holder's value spread over
// more shares, plus what a rights holder pays in. `bonus` and `rights` in percent of shares held; smoke 6e has the cases.
export const afterIssue = (close, bonus, rights, par = 100) => (close + par * rights / 100) / (1 + (bonus + rights) / 100);
export function sellNow(price, qty, wacc, days) {
  const a = price * qty, c = tradeCost(a), basis = wacc * qty, gain = a - basis - c;
  const tax = Math.max(gain, 0) * taxRate(days);
  return { net: a - c - tax, profit: a - c - tax - basis, tax, cost: c, gain };
}
// One buy and one sell of a Rs 1 lakh ticket, long-term tax on a gain.
export function periodNet(g, ticket = 100000) {
  const inv = ticket + tradeCost(ticket), end = ticket * (1 + g), proceeds = end - tradeCost(end);
  return (proceeds - Math.max(proceeds - inv, 0) * TAX.long) / inv - 1;
}
// Price rise needed to get the money back after buying and selling costs.
export function breakeven(ticket) {
  const inv = ticket + tradeCost(ticket); let lo = 0, hi = .2;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, a = ticket * (1 + m); (a - tradeCost(a) < inv) ? lo = m : hi = m; }
  return 100 * hi;
}
// Net gain on `inv` rupees growing by g over `days`, after costs and the tax for that holding period.
export function netAfter(inv, g, days) {
  const paid = inv + tradeCost(inv), end = inv * (1 + g), got = end - tradeCost(end), gain = got - paid;
  return gain - Math.max(gain, 0) * taxRate(days);
}
// A year of fees when `money` sits in `names` equal holdings and each is sold and replaced `rounds` times: no price
// change and no tax, so it is the least that trading this often costs.
export const oftenCost = (money, names, rounds) => 2 * rounds * names * tradeCost(money / names);
export function addTradingDays(n) {        // Mon-Fri; exchange holidays are not known here
  const d = new Date(); let k = 0;
  while (k < n) { d.setDate(d.getDate() + 1); if (d.getDay() > 0 && d.getDay() < 6) k++; }
  return iso(d);
}
// The smallest ticket whose round-trip cost is under 1%: below it the fixed DP charge dominates.
export function sensibleTicket() {
  for (let t = 5000; t < 1e6; t += 5000) if (2 * tradeCost(t) / t < .01) return t;
  return 1e6;
}

// A CSV file the reader downloads. Raw values; text a spreadsheet would run as a formula (= + - @) gets an apostrophe.
export function downloadCSV(name, rows) {
  const q = (v) => {
    if (v === undefined || v === null || (typeof v === "number" && !isFinite(v))) return "";
    let t = String(v); if (typeof v === "string" && /^[=+\-@]/.test(t)) t = "'" + t;
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  downloadText(name, "\ufeff" + rows.map((r) => r.map(q).join(",")).join("\r\n"), "text/csv;charset=utf-8");
}

export function downloadText(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A calendar file of all-day events: [{ id, date: "YYYY-MM-DD", title, note, monthly }]. Text is escaped per RFC 5545.
export function downloadICS(name, events) {
  const d8 = (s) => s.replace(/-/g, ""), next = (s) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d8(d.toISOString().slice(0, 10)); };
  const txt = (t) => String(t).replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  downloadText(name, ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tattva//NEPSE//EN", "CALSCALE:GREGORIAN",
    ...events.flatMap((e) => ["BEGIN:VEVENT", `UID:${e.id}@tattva`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(e.date)}`, `DTEND;VALUE=DATE:${next(e.date)}`,
      ...(e.monthly ? ["RRULE:FREQ=MONTHLY"] : []), `SUMMARY:${txt(e.title)}`, `DESCRIPTION:${txt(e.note)}`, "END:VEVENT"]),
    "END:VCALENDAR"].join("\r\n"), "text/calendar");
}
