// Find: the reader's rules on the left, matching companies on the right, and the past-years test right above them.
import { $, esc, fin, fmt, pct, cls, lakh, store, uid, day, downloadCSV, emptyState } from "../core.js";
import { D } from "../data.js";
import { FIELDS, FK, SIGNED, MOVES, GROUPS, STARTS } from "../fields.js";
import { cfg, saveCfg, setCfg, active, matches, without, describe, runTM, VERDICT, trials, TM_IGNORED, LIQUID } from "../screen.js";
import { lineChart, hist } from "../charts.js";

// Column sets: one question at a time instead of one wide table.
const VIEWS = {
  Overview: ["price", "pe", "roe", "dy", "vol1y", "turnover"],
  "What you pay": ["price", "pe", "pb", "ey", "pe_pct", "dy"],
  "How it earns": ["roe", "roe3", "eps", "epsg3", "epsg1", "lossyrs"],
  "Pays out": ["dy", "divyrs", "taxonly"],
  "The ride": ["vol1y", "beta1y", "mdd1y", "dd21", "off_hi", "r1y"],
  "Trading it": ["turnover", "traded1y", "limdn1y"],
  Lenders: ["npl", "car", "roe", "pb"],
};
let view = store.get("tattva.v2.view", "Overview");
let customCols = store.get("tattva.v2.customCols", ["price", "pe", "roe", "dy"]).filter((k) => FK[k]);
if (!customCols.length) customCols = ["price", "pe", "roe", "dy"];
const viewCols = () => view === "Custom" ? customCols : (VIEWS[view] || VIEWS.Overview);
let tmCache = { key: "", r: null };

export const cell = (s, k) => {
  const f = FK[k], v = s[k];
  if (k === "turnover") return `<td class="n">${lakh(v)}</td>`;
  return SIGNED.has(k) ? `<td class="n ${MOVES.has(k) ? cls(v) : ""}">${pct(v, f.d)}</td>` : `<td class="n">${fmt(v, f.d)}</td>`;
};
export const head = (k) => k === "turnover" ? "Median day, Rs lakh" : FK[k].l;

export function renderFind(v) {
  v.innerHTML = `<h1>Find companies that pass your own rules</h1>
  <p class="lede">Write what a company must show. Tattva lists the ones that pass today and checks whether the same rules would have beaten random picks on past years.</p>
  <div class="find${active().length || cfg.sectors.length ? " folded" : ""}" id="findgrid">
    <button type="button" class="rules-bar" id="rules-bar" aria-controls="rules" aria-expanded="false"></button>
    <aside class="rules" id="rules"></aside><div><div id="verdict"></div><div id="results"></div></div></div>`;
  rules(); results(); verdict(); bar();
}

function ruleStat(f, vals) {
  const pass = vals.filter((v) => (!fin(f.min) || v >= f.min) && (!fin(f.max) || v <= f.max)).length;
  return `${vals.length} have a value${fin(f.min) || fin(f.max) ? `, ${pass} pass this rule` : ""}`;
}
function filterRow(f, i) {
  const opts = GROUPS.map((g) => `<optgroup label="${esc(g)}">${FIELDS.filter((x) => x.g === g).map((x) => `<option value="${x.k}" ${x.k === f.k ? "selected" : ""}>${esc(x.l)}</option>`).join("")}</optgroup>`).join("");
  const vals = D.stocks.map((s) => s[f.k]).filter(fin).sort((a, b) => a - b), q = (p) => vals[Math.floor(p * (vals.length - 1))];
  return `<div class="f"><select data-i="${i}" data-p="k" aria-label="Measure">${opts}</select><button class="x" data-del="${i}" type="button" aria-label="Remove rule">×</button>
    <input type="number" step="any" data-i="${i}" data-p="min" value="${fin(f.min) ? f.min : ""}" placeholder="at least" aria-label="At least">
    <input type="number" step="any" data-i="${i}" data-p="max" value="${fin(f.max) ? f.max : ""}" placeholder="at most" aria-label="At most">
    <div class="hbox" id="hist-${i}">${hist(vals, f.min, f.max)}</div>
    <p class="def" id="hstat-${i}">${ruleStat(f, vals)}</p>
    <p class="def">${esc(FK[f.k].def)}${vals.length ? ` Most companies: ${fmt(q(.1), FK[f.k].d)} to ${fmt(q(.9), FK[f.k].d)}.` : ""}${FK[f.k].tm ? "" : " <i>Not testable on past years.</i>"}</p></div>`;
}

// Adding a rule starts from what each measure means, grouped by the question it answers.
let picking = false;
function picker() {
  const used = new Set(cfg.filters.map((f) => f.k));
  return `<div class="picker" role="group" aria-label="Choose a measure"><div class="row"><b>Choose a measure</b><button type="button" id="pick-x">Cancel</button></div>
  <input type="search" id="pick-q" aria-label="Search measures" placeholder="Search, e.g. dividend, NPL" style="width:100%;margin:6px 0">
  ${GROUPS.map((g) => `<details ${g === GROUPS[0] ? "open" : ""}><summary>${esc(g)}</summary><ul>${FIELDS.filter((x) => x.g === g).map((x) =>
    `<li><button type="button" data-addk="${x.k}"><b>${esc(x.l)}</b>${used.has(x.k) ? ' <span class="small mute">(in use)</span>' : ""}<span class="small mute d">${esc(x.def)}</span></button></li>`).join("")}</ul></details>`).join("")}</div>`;
}

function rules() {
  const secs = [...new Set(D.stocks.map((s) => s.sector))].sort();
  $("#rules").innerHTML = `<a class="skip" href="#find" id="skip-res">Skip to the results</a><h3 aria-level="2">Start from a template</h3><div class="chips">${STARTS.map((x, i) => `<button class="chip" type="button" data-start="${i}" title="${esc(x.rule)}">${esc(x.n)}</button>`).join("")}</div>
  <p class="small mute">Templates are named by their rules (hover to see them). Change them freely.</p>
  <h3>My rules</h3><div id="frows">${cfg.filters.map(filterRow).join("") || '<p class="small mute">No rules yet: every company is listed.</p>'}</div>
  ${picking ? picker() : `<button type="button" id="add-f" aria-expanded="false">+ Add a rule</button>`}
  <h3>Sectors</h3><div class="chips">${secs.map((s) => `<button class="chip" type="button" data-sec="${esc(s)}" aria-pressed="${cfg.sectors.includes(s)}">${esc(s)}</button>`).join("")}</div>
  <label class="check"><input type="checkbox" id="liq" ${cfg.liquid ? "checked" : ""}> Only companies traded enough that a Rs 75,000 order is under 5% of a normal day</label>
  ${active().length || cfg.sectors.length ? `<button type="button" id="clear">Clear all rules</button>` : ""}
  <button type="button" class="solid show-res" id="show-res">Show ${matches().length} companies</button>
  <h3>Save these rules</h3><div class="row"><input id="save-name" aria-label="Name for these rules" placeholder="Name, e.g. My earners" style="flex:1"><button type="button" id="save-sc">Save</button></div>
  <p class="small mute" id="save-msg">Saved rules keep a live record from the day you save them.</p>${savedList()}`;
}

function savedList() {
  const saved = store.get("tattva.v1.saved", []); if (!saved.length) return "";
  return `<ul class="saved">${saved.map((x) => {
    const ch = (syms) => { const v = syms.map((s) => D.stocks.find((t) => t.sym === s)).filter(Boolean).map((t) => x.px[t.sym] ? t.price / x.px[t.sym] - 1 : null).filter(fin); return v.length ? 100 * v.reduce((a, b) => a + b, 0) / v.length : null; };
    const a = ch(x.picks), b = ch(Object.keys(x.px));
    return `<li><button type="button" class="linkish" data-load="${esc(x.id)}">${esc(x.name)}</button><span class="small mute"> since ${day(x.saved)}: matches <b class="${cls(a)}">${pct(a, 1)}</b>, all companies ${pct(b, 1)}</span> <button type="button" class="x" data-unsave="${esc(x.id)}" aria-label="Delete">×</button></li>`;
  }).join("")}</ul>`;
}

const sorted = () => matches().sort((a, b) => {
  const k = cfg.sort.k, va = a[k], vb = b[k];
  if (typeof va === "string" || typeof vb === "string") return String(va).localeCompare(String(vb)) * cfg.sort.dir;
  return ((fin(va) ? va : -Infinity) - (fin(vb) ? vb : -Infinity)) * cfg.sort.dir;
});

// The matching list as a CSV file: raw numbers (not rounded), the data date and the rules in the first line.
// Text cells that a spreadsheet would run as a formula (= + - @) get a leading apostrophe.
function csv() {
  const cols = viewCols();
  downloadCSV(`tattva-${D.meta.session}-${view.toLowerCase().replace(/\W+/g, "-")}.csv`, [
    [`Tattva: prices to ${D.meta.session}. Rules: ${describe(cfg)}. Arithmetic only, not advice.`],
    ["Symbol", "Company", "Sector", ...cols.map((k) => FK[k].l)],
    ...sorted().map((s) => [s.sym, s.name, s.sector, ...cols.map((k) => s[k])])]);
}

// On a phone the rules fold into one bar above the results ("3 rules · 30 pass · Edit"); the panel ends with a
// button that folds it again and shows the companies. On wider screens both stay visible and the bar is hidden.
function bar() {
  const b = $("#rules-bar"), g = $("#findgrid"); if (!b) return;
  const n = active().length + (cfg.sectors.length ? 1 : 0), open = !g.classList.contains("folded");
  b.setAttribute("aria-expanded", open);
  b.innerHTML = open ? "Hide rules ▲" : `<b>${n ? `${n} rule${n > 1 ? "s" : ""}` : "No rules"}</b> · ${matches().length} companies pass <span>Edit rules ▼</span>`;
}

function results() {
  bar();
  const rows = sorted(), sr = $("#show-res"); if (sr) sr.textContent = `Show ${rows.length} companies`;
  const cols = viewCols(), tight = without().sort((a, b) => b.n - a.n)[0];
  const missing = active().map((f) => ({ k: f.k, n: D.stocks.filter((s) => !fin(s[f.k])).length })).filter((x) => x.n > 20);
  const chips = [...cfg.filters.map((f, i) => (fin(f.min) || fin(f.max)) ? `<button type="button" class="chip on" data-del="${i}" aria-label="Remove rule ${esc(FK[f.k].l)}">${esc(FK[f.k].l)}${fin(f.min) ? " ≥ " + f.min : ""}${fin(f.max) ? " ≤ " + f.max : ""} <span aria-hidden="true">×</span></button>` : "").filter(Boolean),
    ...cfg.sectors.map((s) => `<button type="button" class="chip on" data-sec="${esc(s)}" aria-label="Remove sector ${esc(s)}">${esc(s)} <span aria-hidden="true">×</span></button>`)];
  $("#results").innerHTML = `${chips.length ? `<div class="chips active">${chips.join("")}</div>` : ""}<div class="rhead"><b>${rows.length} of ${D.stocks.length} companies pass</b>${rows.length ? '<button type="button" id="csv" class="small">Download CSV</button>' : ""}
    ${tight && tight.n > rows.length ? `<span class="small mute">Your tightest rule is <b>${esc(FK[tight.k].l)}</b>: without it, ${tight.n} would pass.</span>` : ""}</div>
  ${missing.length ? `<p class="small mute">Companies without a figure for a rule never pass it: ${missing.map((m) => `${esc(FK[m.k].l)} is blank for ${m.n}`).join("; ")}.</p>` : ""}
  <nav class="viewtabs" aria-label="Columns">${[...Object.keys(VIEWS), "Custom"].map((k) => `<button type="button" data-view="${esc(k)}" aria-pressed="${k === view}">${esc(k)}</button>`).join("")}</nav>
  ${view === "Custom" ? `<details class="customcols"><summary>Choose columns (${customCols.length} shown)</summary><div class="chips">${FIELDS.map((f) => `<label class="chip"><input type="checkbox" data-ccol="${f.k}" ${customCols.includes(f.k) ? "checked" : ""}> ${esc(f.l)}</label>`).join("")}</div></details>` : ""}
  <label class="sortsel">Sort by <select id="sortsel">${["sym", ...cols].map((k) => `<option value="${k}" ${cfg.sort.k === k ? "selected" : ""}>${k === "sym" ? "Company" : esc(head(k))}</option>`).join("")}</select>
    <button type="button" id="sortdir" aria-label="Reverse the order">${cfg.sort.dir < 0 ? "High to low ↓" : "Low to high ↑"}</button></label>
  ${rows.length ? `<div class="tablewrap sticky"><table class="res"><thead><tr><th><button type="button" data-sort="sym">Company${cfg.sort.k === "sym" ? (cfg.sort.dir < 0 ? " ↓" : " ↑") : ""}</button></th>
  ${cols.map((k) => `<th class="n"><button type="button" data-sort="${k}" title="${esc(FK[k].def)}">${esc(head(k))}${cfg.sort.k === k ? (cfg.sort.dir < 0 ? " ↓" : " ↑") : ""}</button></th>`).join("")}</tr></thead>
  <tbody>${rows.map((s) => `<tr data-sym="${esc(s.sym)}" tabindex="0"><td><span class="sym">${esc(s.sym)}</span><span class="nm">${esc(s.name)} · ${esc(s.sector)}</span></td>${cols.map((k) => cell(s, k).replace("<td ", `<td data-l="${esc(head(k))}" `)).join("")}</tr>`).join("")}</tbody></table></div>`
    : emptyState({ icon: "search", title: `No company passes${active().length ? ` all ${active().length} rule${active().length > 1 ? "s" : ""}` : ""}.`, text: "Loosen a rule or clear a sector to see more companies.", action: active().length ? `<div class="chips" style="justify-content:center">${cfg.filters.map((f, i) => { if (!(fin(f.min) || fin(f.max))) return ""; const n = matches({ ...cfg, filters: cfg.filters.filter((_, j) => j !== i) }).length; return `<button type="button" class="chip" data-del="${i}">Without ${esc(FK[f.k].l)} (${n} pass)</button>`; }).join("")}</div>` : "" })}
  <p class="small mute">Click a company for its page. Hover a column name for what it means. Numbers describe companies; none of them says what to buy.</p>`;
}

// The past-years verdict, recomputed a moment after the rules stop changing.
let timer = 0;
function verdict() {
  const el = $("#verdict"); if (!el) return;
  if (!active().length && !cfg.sectors.length) { el.innerHTML = `<div class="verdict none"><b>Past years:</b> add a rule to test it on every October since 2017, after costs and tax.</div>`; return; }
  el.innerHTML = `<div class="verdict wait"><b>Past years:</b> testing these rules on every October since 2017…</div>`;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const key = JSON.stringify([cfg.sectors, active()]);
    if (tmCache.key !== key) tmCache = { key, r: runTM(cfg) };
    const r = tmCache.r, [t, d] = VERDICT[r.verdict];
    el.innerHTML = `<div class="verdict ${r.verdict}"><div><b>Past years: ${esc(t)}.</b> ${esc(d)}</div>
      <div class="vnums">${r.verdict === "thin" ? `<span>Only <b>${r.valid} of ${r.periods.length}</b> past years had enough companies</span>` : `<span>Beat <b>${fmt(r.pctile, 0)}%</b> of random picks</span><span><b>${pct(r.cs, 1)}</b> a year vs <b>${pct(r.cb, 1)}</b> for all eligible</span>`}<a href="#test">See the full test →</a></div></div>`;
  }, 350);
}

export function onFindClick(e) {
  if (e.target.id === "skip-res") { e.preventDefault(); const r = $("#results"); r.tabIndex = -1; r.focus(); return true; }
  const b = e.target.closest("button"); if (!b) return false;
  if (b.dataset.start) { const p = STARTS[+b.dataset.start]; cfg.sectors = [...p.s]; cfg.filters = p.f.map((f) => ({ ...f })); }
  else if (b.dataset.sec) { const s = b.dataset.sec; cfg.sectors = cfg.sectors.includes(s) ? cfg.sectors.filter((x) => x !== s) : [...cfg.sectors, s]; }
  else if (b.dataset.del) cfg.filters.splice(+b.dataset.del, 1);
  else if (b.id === "add-f") { picking = true; rules(); $("#pick-q")?.focus(); return true; }
  else if (b.id === "pick-x") { picking = false; rules(); $("#add-f").focus(); return true; }
  else if (b.dataset.addk) { picking = false; cfg.filters.push({ k: b.dataset.addk }); }
  else if (b.id === "clear") { cfg.filters = []; cfg.sectors = []; }
  else if (b.id === "csv") { csv(); return true; }
  else if (b.id === "sortdir") { cfg.sort.dir = -cfg.sort.dir; saveCfg(); results(); $("#sortdir")?.focus(); return true; }
  else if (b.id === "rules-bar") { $("#findgrid").classList.toggle("folded"); bar(); return true; }
  else if (b.id === "show-res") { $("#findgrid").classList.add("folded"); bar(); $("#results").scrollIntoView({ block: "start" }); return true; }
  else if (b.dataset.view) { view = b.dataset.view; store.set("tattva.v2.view", view); results(); return true; }
  else if (b.dataset.sort) { cfg.sort = { k: b.dataset.sort, dir: cfg.sort.k === b.dataset.sort ? -cfg.sort.dir : -1 }; saveCfg(); results(); return true; }
  else if (b.id === "save-sc") {
    const name = $("#save-name").value.trim() || `Rules of ${D.meta.session}`, picks = matches().map((s) => s.sym), saved = store.get("tattva.v1.saved", []);
    saved.push({ id: uid(), name, cfg: JSON.parse(JSON.stringify(cfg)), saved: D.meta.session, picks, px: Object.fromEntries(D.stocks.map((s) => [s.sym, s.price])) });
    store.set("tattva.v1.saved", saved); rules(); $("#save-msg").textContent = `Saved "${name}" with ${picks.length} companies.`; return true;
  }
  else if (b.dataset.load) { const x = store.get("tattva.v1.saved", []).find((y) => y.id === b.dataset.load); if (x) setCfg(JSON.parse(JSON.stringify(x.cfg))); }
  else if (b.dataset.unsave) { store.set("tattva.v1.saved", store.get("tattva.v1.saved", []).filter((x) => x.id !== b.dataset.unsave)); rules(); return true; }
  else return false;
  saveCfg(); rules(); results(); verdict(); return true;
}
export function onFindInput(e) {
  const t = e.target;
  if (t.dataset && t.dataset.ccol) {
    const k = t.dataset.ccol;
    const next = t.checked ? [...new Set([...customCols, k])] : customCols.filter((x) => x !== k);
    if (!next.length) { t.checked = true; return true; }
    customCols = next; store.set("tattva.v2.customCols", customCols); results();
    document.querySelector(".customcols")?.setAttribute("open", "");
    document.querySelector(`[data-ccol="${k}"]`)?.focus();
    return true;
  }
  if (t.id === "pick-q") {
    const q = t.value.trim().toLowerCase();
    for (const d of document.querySelectorAll(".picker details")) {
      let any = false;
      for (const li of d.querySelectorAll("li")) { const ok = !q || li.textContent.toLowerCase().includes(q); li.hidden = !ok; if (ok) any = true; }
      d.hidden = !any; if (q && any) d.open = true;
    }
    return true;
  }
  if (t.id === "sortsel") { cfg.sort = { k: t.value, dir: t.value === "sym" ? 1 : -1 }; saveCfg(); results(); $("#sortsel")?.focus(); return true; }
  if (t.id === "liq") cfg.liquid = t.checked;
  else if (t.dataset && t.dataset.p) {
    const f = cfg.filters[+t.dataset.i]; if (!f) return false;
    f[t.dataset.p] = t.dataset.p === "k" ? t.value : (t.value === "" ? undefined : +t.value);
    if (t.dataset.p === "k") { delete f.min; delete f.max; rules(); }
    else { const vals = D.stocks.map((s) => s[f.k]).filter(fin); const h = $("#hist-" + t.dataset.i); if (h) h.innerHTML = hist(vals, f.min, f.max); const st = $("#hstat-" + t.dataset.i); if (st) st.textContent = ruleStat(f, vals); }
  }
  else return false;
  saveCfg(); results(); verdict(); return true;
}

// ---------------------------------------------------------------- the full test page
export function renderTest(v) {
  if (!active().length && !cfg.sectors.length) { v.innerHTML = `<h1>Test your rules on past years</h1><p class="lede">There are no rules to test yet.</p>${emptyState({ icon: "sliders", title: "Write a rule first", text: "Each rule is tested on every October since 2017, after costs and tax, against random portfolios.", action: '<a class="btn solid" href="#find">Write rules first</a>' })}`; return; }
  const r = runTM(cfg), tried = trials(cfg), [t, d] = VERDICT[r.verdict];
  const ign = active().filter((f) => TM_IGNORED.includes(f.k));
  v.innerHTML = `<p class="small"><a href="#find">← Back to my rules</a></p>
  <h1>${r.verdict === "thin" ? `${esc(t)}: only ${r.valid} of ${r.periods.length} past years had enough companies to judge these rules` : `${esc(t)}: these rules beat ${fmt(r.pctile, 0)}% of random portfolios`}</h1>
  <p class="lede">${esc(d)}</p>
  <p class="small"><b>Rules tested:</b> ${esc(describe())}</p>
  <ol class="steps">
    <li><b>Go back in time.</b> Every October since 2017 the rules pick from what was public that day: reports already out, prices of that day.</li>
    <li><b>Hold a year, pay every cost.</b> Equal amounts for twelve months, with broker commission, SEBON and DP fees and gains tax.</li>
    <li><b>Compare twice.</b> Against owning every eligible company, and against 1,000 random portfolios of the same size.</li>
  </ol>
  <div class="kpis"><div><b>${pct(r.cs, 1)}</b><span>a year for the rules, after costs</span></div><div><b>${pct(r.cb, 1)}</b><span>a year for every eligible company</span></div>
  <div><b>${pct(r.exS, 1)}</b><span>rules without the 2020–21 bubble (all eligible ${pct(r.exB, 1)})</span></div><div><b class="down">${pct(r.dds, 1)}</b><span>deepest fall, year-end to year-end (all eligible ${pct(r.ddb, 1)})</span></div></div>
  ${tried >= 10 ? `<p class="note"><b>You have tested ${tried} different sets of rules in this browser.</b> The more you try, the more likely the leader won by luck.</p>` : `<p class="small mute">Sets of rules tested in this browser: ${tried}. Each extra try makes a lucky winner more likely.</p>`}
  ${ign.length ? `<p class="note">Left out of this test because there is no history for them: ${ign.map((f) => esc(FK[f.k].l)).join(", ")}.</p>` : ""}
  <div class="legend"><span><i style="background:var(--ink)"></i>Rs 100 in the rules</span><span><i style="background:var(--basket)"></i>Rs 100 in every eligible company</span></div>
  <div class="fig" id="tm-chart"></div>
  <h2>Year by year</h2><div class="tablewrap"><table class="cards"><thead><tr><th>From</th><th>To</th><th class="n">Picked</th><th class="n">Rules</th><th class="n">All eligible</th><th class="n">Random, median</th></tr></thead>
  <tbody>${r.periods.map((p) => `<tr><td>${esc(day(p.start))}</td><td>${esc(day(p.end))}</td><td class="n">${p.n} of ${p.uni}${p.valid ? "" : " ⚠"}</td><td class="n ${cls(p.screen)}">${pct(p.screen, 1)}</td><td class="n ${cls(p.basket)}">${pct(p.basket, 1)}</td><td class="n">${pct(p.rmed, 1)}</td></tr>`).join("")}</tbody></table></div>
  <p class="small mute">⚠ fewer than 40 eligible companies or 5 picks that year: too few to mean much. Eligible means a price, a median day of Rs 5 lakh or more over three months and a published report, as known then. Random portfolios never hold the same company twice.</p>
  <details><summary>Which companies the rules picked each year</summary>${r.periods.map((p) => `<p class="small"><b>${esc(day(p.start))}:</b> ${p.picks.map(esc).join(", ") || "none"}</p>`).join("")}</details>
  <h2>What this cannot tell you</h2><ul class="small mute">${D.meta.limits.map((l) => `<li>${esc(l)}</li>`).join("")}<li>About nine years of one market, and the early years had far fewer companies. Rules that held here can fail from here.</li><li>Gains tax uses today's long-term rate in every year.</li></ul>`;
  lineChart($("#tm-chart"), [{ v: r.gs, c: "var(--ink)", w: 2.5, n: "Your rules" }, { v: r.gb, c: "var(--basket)", w: 2, dash: 1, n: "All eligible" }], r.labels.map((x) => x === "start" ? "Oct 17" : x.slice(2, 7)), (x) => fmt(x, 0), { full: r.labels.map((x) => x === "start" ? "Start, Oct 2017" : day(x)) });
}
