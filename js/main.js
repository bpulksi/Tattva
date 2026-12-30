// Router and global events. Five places: Today, Find, Company pages, My money, Learn.
import { $, $$, esc, day, store, closedDays, latin } from "./core.js";
import { D, S, load, whenHistory, hasHistory, isPublic } from "./data.js";
import { renderHome, renderLicence } from "./views/public.js";
import { renderToday } from "./views/today.js";
import { renderFind, renderTest, onFindClick, onFindInput } from "./views/find.js";
import { renderCompany } from "./views/company.js";
import { renderCompare } from "./views/compare.js";
import { renderMoney } from "./views/money.js";
import { renderLearn } from "./views/learn.js";
import { renderDesk } from "./views/desk.js";
import { renderLab } from "./views/lab.js";
import { renderBook } from "./views/book.js";

function place(h) {
  if (h.startsWith("c-") || h.startsWith("compare")) return "find";
  if (h === "test") return "find";
  for (const p of ["money", "learn", "find", "desk", "lab", "book"]) if (h === p || h.startsWith(p + "-")) return p;
  return "today";
}
// Links into the first site keep working: each old address goes to where that page lives now.
const OLD = { screener: "find", "time-machine": "test", market: "learn-market", portfolios: "money-holdings", journal: "money-journal", research: "learn-research", methods: "learn-myths" };
// The page an address asks for. Links get damaged on the way: a phone capitalises #Desk, a chat adds a full stop or cuts
// a letter in half (a lone % stops decodeURIComponent). Symbols and post names do not depend on capitals (lesson 68).
function address() {
  let a = location.hash.slice(1);
  try { a = decodeURIComponent(a); } catch { a = a.replace(/%.*/, ""); }
  return a.replace(/[\s/.,;:!)\]]+$/, "").toLowerCase();
}
// Back and Forward return the reader to where they were; a new page opens at its top, at once (the smooth scroll in
// app.css is for links within a page). Each history entry gets a number, and `places` holds how far down it was left.
history.scrollRestoration = "manual";
const places = new Map();
let left = null, stopWaiting = () => {};
document.addEventListener("click", (e) => { left = e.target.closest('a[href="#"]') ? scrollY : null; }, true);   // "#" itself scrolls up first
function returnTo(y) {
  stopWaiting();
  const go = () => { window.scrollTo({ top: y, behavior: "instant" }); return Math.abs(scrollY - y) < 2; };
  if (go()) return;
  const wait = new MutationObserver(() => { if (go()) stopWaiting(); }), on = ["wheel", "touchstart", "keydown", "mousedown"];
  wait.observe($("#view"), { childList: true, subtree: true });   // the desk fills in a moment later; the reader's own move ends the wait
  const timer = setTimeout(() => stopWaiting(), 4000);
  stopWaiting = () => { wait.disconnect(); clearTimeout(timer); on.forEach((k) => removeEventListener(k, stopWaiting)); stopWaiting = () => {}; };
  on.forEach((k) => addEventListener(k, stopWaiting, { passive: true }));
}
function route() {
  const raw = address();
  const moved = OLD[raw] || (raw.startsWith("stock-") ? "c-" + raw.slice(6) : raw.startsWith("research-") ? "learn-" + raw : null);
  if (moved) { history.replaceState(null, "", "#" + moved); }
  const entry = history.state?.entry ?? Date.now();
  if (!history.state) history.replaceState({ entry }, "");
  if (route.entry !== entry) { if (route.entry) places.set(route.entry, left ?? scrollY); left = null; route.entry = entry; }
  const h = moved || raw, p = place(h), v = $("#view");
  $$("[data-place]").forEach((a) => a.dataset.place === p ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (isPublic() && (p === "find" || p === "today")) {   // the public edition: no licensed data (views/public.js)
    if (p === "today") renderHome(v);
    else renderLicence(v, h.startsWith("c-") ? "company" : h.startsWith("compare") ? "compare" : h === "test" ? "test" : "find");
  }
  else if (p === "find" && !hasHistory()) {   // Find, the test and company pages need price history and accounts
    v.innerHTML = `<div class="empty" role="status">Loading ten years of prices and accounts…</div>`;
    whenHistory().then(() => { if (address() === h) route(); })   // only if still here: never wipe a form
      .catch((err) => { v.innerHTML = `<div class="empty">Price history did not load (${esc(err.message)}). <a href="">Reload the page</a>.</div>`; });
    return;
  }
  else if (h.startsWith("c-")) renderCompany(v, h.slice(2).toUpperCase());
  else if (h.startsWith("compare")) renderCompare(v, h.slice(8));
  else if (h === "test") renderTest(v);
  else if (p === "find") renderFind(v);
  else if (p === "desk") renderDesk(v, h);
  else if (p === "lab") renderLab(v, h);
  else if (p === "book") renderBook(v, h);
  else if (p === "money") renderMoney(v, h.split("?")[0]);
  else if (p === "learn") renderLearn(v, h);
  else renderToday(v);
  if (route.last !== h) {
    returnTo(places.get(entry) || 0);
    // Move focus to the new page's heading so a screen reader announces it; skip the first load and the reader's typing.
    const h1 = v.querySelector("h1");
    if (route.last !== undefined && h1 && !/input|textarea|select/i.test(document.activeElement?.tagName || "")) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  }
  route.last = h;
  // The tab names the page, most specific first ("NABIL · Nabil Bank Limited · Tattva"). Never the reader's own
  // numbers: titles go into browser history, so the money pages use their tab names, not their headings.
  const short = (t) => (t = t.replace(/\s+/g, " ").trim()).length > 60 ? t.slice(0, t.lastIndexOf(" ", 58)) + "…" : t;
  const co = h.startsWith("c-") && D.stocks.find((s) => s.sym === h.slice(2).toUpperCase());
  const sub = ($("#view .subtabs [aria-current]") || {}).textContent;
  const title = co ? `${co.sym} · ${co.name}` : h.startsWith("compare") ? `Compare ${[...v.querySelectorAll("[data-rm]")].map((b) => b.dataset.rm).join(", ") || "companies"}` : h === "test" ? "Test on past years" : p === "money" ? `${sub || "Plan"} · My money`
    : p === "learn" ? `${short((v.querySelector("h1") || {}).textContent || "Learn")} · Learn` : p === "find" ? "Find" : p === "desk" ? "The desk" : p === "lab" ? `${short((v.querySelector("h1") || {}).textContent || "Lab")} · Quant & AI Lab` : p === "book" ? `${sub || "Overview"} · Research` : isPublic() ? "Evidence for NEPSE investors" : "Today";
  document.title = `${title} · Tattva`;
}

document.addEventListener("click", (e) => {
  const row = e.target.closest("tr[data-sym]");
  if (row && !e.target.closest("button,a")) { location.hash = "c-" + row.dataset.sym; return; }
  onFindClick(e);
});
document.addEventListener("input", (e) => {
  if (e.target.id === "q") {
    // Jump while typing only when no longer symbol starts with the text: CIT must not stop the reader reaching CITY
    // (nine such pairs). A pick from the suggestion list always jumps; Enter handles the rest.
    const v = e.target.value.trim().toUpperCase(), picked = !e.inputType || e.inputType === "insertReplacementText";
    if (S[v] && (picked || !D.stocks.some((s) => s.sym !== v && s.sym.startsWith(v)))) goCompany(v, e.target);
    return;
  }
  onFindInput(e);
});
function goCompany(sym, box) { location.hash = "c-" + sym; box.value = ""; box.blur(); }
// Nepali digits work in every number box; the browser alone drops ५०० without a word.
document.addEventListener("beforeinput", (e) => {
  if (e.target.type !== "number" || !e.data || latin(e.data) === e.data) return;
  e.preventDefault();
  document.execCommand("insertText", false, latin(e.data));
});
document.addEventListener("keydown", (e) => {
  if (e.target.id === "q" && e.key === "Enter") {
    const t = e.target.value.trim(); if (!t) return;
    const T = t.toUpperCase(), byName = D.stocks.filter((s) => s.name.toLowerCase().includes(t.toLowerCase()));
    goCompany(S[T] ? T : byName.length === 1 ? byName[0].sym : T, e.target);   // otherwise the page offers near matches
    return;
  }
  const typing = /input|textarea|select/i.test(e.target.tagName);
  if (!typing && (e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"))) { e.preventDefault(); $("#q").focus(); }
  const row = e.target.closest && e.target.closest("tr[data-sym]"); if (row && e.key === "Enter") location.hash = "c-" + row.dataset.sym;
});
window.addEventListener("hashchange", route);
// "Skip to content" moves to the page's content: as a plain link its #view would be read as an address and open Home.
$(".skip").addEventListener("click", (e) => { e.preventDefault(); $("#view").focus({ preventScroll: true }); });

const THEMES = ["auto", "light", "dark"];
function applyTheme(t) {
  const v = THEMES.includes(t) ? t : "auto";
  if (v === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", v);
  const b = $("#theme-btn");
  if (b) b.textContent = `Theme: ${v[0].toUpperCase() + v.slice(1)}`;
}
applyTheme(store.get("tattva.v2.theme", "auto"));
$("#theme-btn")?.addEventListener("click", () => {
  const cur = store.get("tattva.v2.theme", "auto"), next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
  store.set("tattva.v2.theme", next); applyTheme(next);
});

load((n) => ($("#asof").textContent = `Loading… ${Math.round(n / 1024)} KB`))
  .then(() => {
    $("#asof").textContent = isPublic() ? `Research edition · rules as of ${day(D.meta.built.slice(0, 10))}` : `Prices to ${day(D.meta.session)}`;
    const shut = closedDays(D.meta.closed);
    if (shut) {
      $("#asof").textContent += ` · exchange closed ${shut}`;
      $("#asof").title = [...new Set(D.meta.closed.map((c) => c.reason))].join("; ");
    }
    if (isPublic()) {   // no prices: the first tab is a welcome page, and there is no company search or Find
      $(".search").hidden = true;
      $('[data-place="find"]').hidden = true;   // its page only says "coming later"; #find still opens it
      const home = $('[data-place="today"]'); if (home) home.lastChild.textContent = "Home";
    }
    $("#qlist").innerHTML = D.stocks.map((s) => `<option value="${esc(s.sym)}">${esc(s.name)}</option>`).join("");
    route();
    document.addEventListener("visibilitychange", newer);
  })
  .catch((err) => { $("#asof").textContent = "Data did not load"; $("#view").innerHTML = `<div class="empty">The data files did not load (${esc(err.message)}). Reload the page.</div>`; });

// A tab left open overnight: when it comes back into view, ask (at most every 10 minutes) whether newer prices
// exist and offer a reload. Nothing changes on screen by itself, so a half-filled form is never lost.
let lastLook = Date.now();
async function newer() {
  if (document.hidden || isPublic() || Date.now() - lastLook < 600000 || $("#reload")) return;
  lastLook = Date.now();
  try {
    const m = await (await fetch("data/meta.json", { cache: "no-cache" })).json();
    if (m.session > D.meta.session) {
      $("#asof").innerHTML = `Prices to ${esc(day(D.meta.session))} · <button type="button" class="linkish" id="reload">New prices to ${esc(day(m.session))}: reload</button>`;
      $("#reload").addEventListener("click", () => location.reload());
    }
  } catch { /* offline: keep what is shown */ }
}

// Tables marked "cards" become one small card per row on a phone (CSS); each cell gets its column's name as a
// label. Labelled whenever such a table appears, since some tabs fill in after the data loads (cycle 49).
new MutationObserver(() => {
  for (const t of document.querySelectorAll("#view table.cards:not([data-labelled])")) {
    const names = [...t.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    for (const r of t.querySelectorAll("tbody tr")) [...r.cells].forEach((c, i) => { if (names[i]) c.dataset.l = names[i]; });
    t.dataset.labelled = "1";
  }
}).observe($("#view"), { childList: true, subtree: true });
