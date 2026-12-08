{
// ---------------------------------------------------------------- basics
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fin = (v) => v != null && isFinite(v);
const fmt = (v, d = 1) => fin(v) ? Number(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—";
const pct = (v, d = 1) => fin(v) ? (v > 0 ? "+" : "") + fmt(v, d) + "%" : "—";
const cls = (v) => !fin(v) ? "" : v > 0 ? "up" : v < 0 ? "down" : "";
const lakh = (v) => fin(v) ? fmt(v / 1e5, 1) : "—";
const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
const uid = () => Math.random().toString(36).slice(2, 9);

// ---------------------------------------------------------------- costs (ported from the engine's costs.py)
const TIERS = [[50000, .0036], [500000, .0033], [2000000, .0031], [10000000, .0027], [Infinity, .0024]];
const SEBON = .00015, DP = 25, CGT_LONG = .075, CGT_SHORT = .10;
const comm = (a) => { for (const [c, r] of TIERS) if (a <= c) return Math.max(a * r, 10); };
const tradeCost = (a) => comm(a) + a * SEBON + DP;
function sellNow(price, qty, wacc, days) {
  const a = price * qty, c = tradeCost(a), basis = wacc * qty, gain = a - basis - c;
  const tax = Math.max(gain, 0) * (days > 365 ? CGT_LONG : CGT_SHORT);
  return { net: a - c - tax, profit: a - c - tax - basis, tax };
}
function periodNet(g, ticket = 100000) {           // one buy and one sell, long-term CGT on a gain
  const inv = ticket + tradeCost(ticket), end = ticket * (1 + g), proceeds = end - tradeCost(end);
  return (proceeds - Math.max(proceeds - inv, 0) * CGT_LONG) / inv - 1;
}
function breakeven(ticket) {
  const inv = ticket + tradeCost(ticket); let lo = 0, hi = .2;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, a = ticket * (1 + m); (a - tradeCost(a) < inv) ? lo = m : hi = m; }
  return 100 * hi;
}

// ---------------------------------------------------------------- fields
const F = [
  { k: "price", l: "Price (Rs)", d: 0, tm: 1 }, { k: "chg", l: "Day change %", d: 2 },
  { k: "off_hi", l: "From 1-year high %", d: 1, tm: 1 }, { k: "r1y", l: "1-year return %", d: 1, tm: 1 },
  { k: "cagr3", l: "3-year return a year %", d: 1 }, { k: "dd21", l: "Fall 2021→22 %", d: 1 }, { k: "rec21", l: "vs 2021 peak %", d: 1 },
  { k: "eps", l: "EPS (Rs)", d: 2, tm: 1 }, { k: "roe", l: "ROE %", d: 1, tm: 1 }, { k: "roe3", l: "ROE, 3-year average %", d: 1, tm: 1 },
  { k: "epsg3", l: "EPS growth, 3 years a year %", d: 1, tm: 1 }, { k: "pe", l: "P/E", d: 1, tm: 1 }, { k: "pb", l: "P/B", d: 2, tm: 1 },
  { k: "npl", l: "NPL % (lenders)", d: 2, tm: 1 }, { k: "car", l: "Capital adequacy % (lenders)", d: 1, tm: 1 },
  { k: "dy", l: "Cash dividend yield %", d: 2, tm: 1 }, { k: "turnover", l: "Median daily turnover (Rs)", d: 0 },
];
const FK = Object.fromEntries(F.map((f) => [f.k, f]));
const LIQUID = 1500000;   // Rs 75,000 ticket is under 5% of the median day
const PRESETS = [
  { n: "Quality at a fair price", s: [], f: [{ k: "roe3", min: 12 }, { k: "epsg3", min: 0 }, { k: "pe", max: 25 }] },
  { n: "Cheap on book and earnings", s: [], f: [{ k: "pe", max: 15 }, { k: "pb", max: 1.5 }] },
  { n: "Lenders with clean books", s: ["Banking", "Dev Banks", "Finance"], f: [{ k: "npl", max: 3 }, { k: "car", min: 11 }] },
  { n: "Cash dividend payers", s: [], f: [{ k: "dy", min: 3 }] },
  { n: "Profitable, still far below 2021", s: [], f: [{ k: "rec21", max: -30 }, { k: "roe", min: 10 }] },
];

// ---------------------------------------------------------------- data
const D = {}; let S = {};
async function load() {
  const names = ["meta", "stocks", "prices", "fundamentals", "market", "strategies"];
  let got = 0;
  const one = async (n) => {
    const r = await fetch(`data/${n}.json`); const t = await r.text(); got += t.length;
    $("#asof").textContent = `Loading data… ${Math.round(got / 1024)} KB`; return JSON.parse(t);
  };
  const out = await Promise.all(names.map(one));
  names.forEach((n, i) => D[n] = out[i]);
  S = Object.fromEntries(D.stocks.map((s) => [s.sym, s]));
  $("#asof").textContent = `Data to the ${D.meta.session} close · ${D.meta.stocks} companies`;
}

// ---------------------------------------------------------------- screen config and matching
let cfg = store.get("tattva.v1.screen", { sectors: [], filters: [{ k: "roe3", min: 12 }, { k: "pe", max: 25 }], liquid: true, sort: { k: "turnover", dir: -1 } });
const saveCfg = () => store.set("tattva.v1.screen", cfg);
const sectorsAll = () => [...new Set(D.stocks.map((s) => s.sector))].sort();
function passes(get, sector, c, ignore = new Set()) {
  if (c.sectors.length && !c.sectors.includes(sector)) return false;
  for (const f of c.filters) {
    if (ignore.has(f.k)) continue;
    const v = get(f.k);
    if (fin(f.min) || fin(f.max)) {
      if (!fin(v)) return false;
      if (fin(f.min) && v < f.min) return false;
      if (fin(f.max) && v > f.max) return false;
    }
  }
  return true;
}
const screenNow = (c = cfg) => D.stocks.filter((s) => passes((k) => s[k], s.sector, c) && (!c.liquid || (s.turnover || 0) >= LIQUID));

// ---------------------------------------------------------------- charts
function lineChart(host, series, labels, yfmt = (v) => fmt(v, 0)) {
  host.innerHTML = '<svg role="img" aria-label="Line chart"></svg>';
  const svg = host.firstChild;
  const draw = () => {
    const W = host.clientWidth, H = host.clientHeight, L = W < 520 ? 40 : 56, R = 12, T = 12, B = 26;
    const vals = series.flatMap((s) => s.v.filter(fin)); if (!vals.length) { svg.innerHTML = ""; return; }
    let lo = Math.min(...vals), hi = Math.max(...vals); if (lo === hi) { lo -= 1; hi += 1; }
    const n = labels.length, x = (i) => L + (W - L - R) * (n > 1 ? i / (n - 1) : 0), y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    let g = "";
    for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4, yy = y(v); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end" font-size="11" fill="var(--mute)">${esc(yfmt(v))}</text>`; }
    const step = Math.max(1, Math.ceil(n / (W < 520 ? 4 : 8)));
    for (let i = 0; i < n; i += step) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mute)">${esc(labels[i])}</text>`;
    for (const s of series) {
      let d = "", pen = false;
      s.v.forEach((v, i) => { if (fin(v)) { d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; } else pen = false; });
      g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="${s.w || 2}" stroke-linejoin="round"/>`;
    }
    svg.innerHTML = g;
  };
  if (host._ro) host._ro.disconnect();
  host._ro = new ResizeObserver(draw); host._ro.observe(host);
}

// ---------------------------------------------------------------- screener view
function filterRow(f, i) {
  const o = F.map((x) => `<option value="${x.k}" ${x.k === f.k ? "selected" : ""}>${esc(x.l)}</option>`).join("");
  return `<div class="f"><select data-i="${i}" data-p="k" aria-label="Field">${o}</select>
    <input type="number" step="any" data-i="${i}" data-p="min" value="${fin(f.min) ? f.min : ""}" placeholder="min" aria-label="Minimum">
    <input type="number" step="any" data-i="${i}" data-p="max" value="${fin(f.max) ? f.max : ""}" placeholder="max" aria-label="Maximum">
    <button class="x2" data-del="${i}" type="button" aria-label="Remove filter">×</button></div>`;
}
const COLS = [["sym", "Stock"], ["sector", "Sector"], ["price", "Price", 0], ["chg", "Day %", 2], ["off_hi", "From 1y high %", 1], ["r1y", "1 year %", 1],
  ["roe", "ROE %", 1], ["pe", "P/E", 1], ["pb", "P/B", 2], ["dy", "Cash yield %", 2], ["dd21", "Fall 21–22 %", 1], ["turnover", "Median day, Rs lakh"]];
function renderScreener() {
  const v = $("#v-screener");
  v.innerHTML = `<h1>Screen 281 NEPSE companies on fundamentals, prices and how they behaved in the last crash</h1>
  <p class="lede">Bonus-adjusted prices, ten years of fiscal-year reports, costs included. Build a screen, then test it in the time machine against an equal-weight basket.</p>
  <div class="grid"><div class="panel" id="sc-panel"></div><div><div class="row" style="justify-content:space-between;margin-bottom:8px"><b id="sc-count"></b><span class="small mute">Click a stock for its page. Sorted by the column you click.</span></div><div class="tablewrap"><table id="sc-table"></table></div></div></div>`;
  panel(); table();
}
function panel() {
  const p = $("#sc-panel");
  p.innerHTML = `<h3 style="margin-top:0">Start from</h3><div class="chips">${PRESETS.map((x, i) => `<button class="chip" type="button" data-preset="${i}">${esc(x.n)}</button>`).join("")}</div>
  <h3>Sectors</h3><div class="chips">${sectorsAll().map((s) => `<button class="chip" type="button" data-sec="${esc(s)}" aria-pressed="${cfg.sectors.includes(s)}">${esc(s)}</button>`).join("")}</div>
  <h3>Filters</h3><div class="filters">${cfg.filters.map(filterRow).join("")}</div>
  <div class="row"><button type="button" id="add-f">Add a filter</button>
  <label class="row small"><input type="checkbox" id="liq" ${cfg.liquid ? "checked" : ""} style="min-height:auto"> Liquid only (Rs 75,000 is under 5% of a median day)</label></div>
  <div class="row" style="margin-top:14px"><button class="solid" type="button" id="to-tm">Test in the time machine</button></div>
  <div class="row" style="margin-top:10px"><input id="save-name" placeholder="Name this screen" aria-label="Screen name" style="flex:1"><button type="button" id="save-sc">Save</button></div>
  <p class="small mute" id="save-msg">Saved screens get a report card: what their picks did since the day you saved them.</p>`;
}
function table() {
  const rows = screenNow().sort((a, b) => {
    const k = cfg.sort.k, va = a[k], vb = b[k];
    if (typeof va === "string" || typeof vb === "string") return String(va).localeCompare(String(vb)) * cfg.sort.dir;
    return ((fin(va) ? va : -Infinity) - (fin(vb) ? vb : -Infinity)) * cfg.sort.dir;
  });
  $("#sc-count").textContent = `${rows.length} of ${D.stocks.length} companies match`;
  const th = COLS.map(([k, l, d]) => `<th class="${d != null || k === "turnover" ? "n" : ""}"><button type="button" data-sort="${k}">${esc(l)}${cfg.sort.k === k ? (cfg.sort.dir < 0 ? " ↓" : " ↑") : ""}</button></th>`).join("");
  const td = (s) => COLS.map(([k, , d]) => k === "sym" ? `<td><span class="sym">${esc(s.sym)}</span><span class="nm">${esc(s.name)}</span></td>`
    : k === "sector" ? `<td>${esc(s.sector)}</td>` : k === "turnover" ? `<td class="n">${lakh(s.turnover)}</td>`
    : `<td class="n ${["chg", "off_hi", "r1y", "dd21"].includes(k) ? cls(s[k]) : ""}">${fmt(s[k], d)}</td>`).join("");
  $("#sc-table").innerHTML = `<thead><tr>${th}</tr></thead><tbody>${rows.map((s) => `<tr data-sym="${esc(s.sym)}" tabindex="0">${td(s)}</tr>`).join("") || `<tr><td colspan="${COLS.length}" class="empty">No company matches. Loosen a filter.</td></tr>`}</tbody>`;
}

// ---------------------------------------------------------------- stock page (drawer)
function openStock(sym) {
  const s = S[sym]; if (!s) return;
  const fy = D.fundamentals[sym] || [], mi = D.prices.months, adj = D.prices.adj[sym] || [];
  const facts = F.map((f) => `<div><b class="${["chg", "off_hi", "r1y", "dd21", "rec21", "cagr3"].includes(f.k) ? cls(s[f.k]) : ""}">${f.k === "turnover" ? "Rs " + lakh(s[f.k]) + " lakh" : fmt(s[f.k], f.d)}</b><span>${esc(f.l)}</span></div>`).join("");
  const liq = s.turnover ? 100 * 75000 / s.turnover : null;
  $("#d-body").innerHTML = `<p class="small mute">${esc(s.sector)} · last trade ${esc(s.last)}</p><h1 id="d-title">${esc(s.sym)} <span class="mute" style="font-size:.55em">${esc(s.name)}</span></h1>
  <p><span class="big">${fmt(s.price, 1)}</span> <span class="${cls(s.chg)}">${pct(s.chg, 2)}</span></p>
  <h2>Bonus-adjusted price, monthly since ${esc(mi[0])}</h2><div class="fig" id="d-chart" style="min-height:240px"></div>
  <h2>The numbers</h2><div class="facts">${facts}</div>
  <p class="small mute">P/E and P/B use fiscal year ${esc(s.fy || "—")}. Book value per share is EPS ÷ ROE, which avoids a known units error in the source data. Cash dividend: fiscal year ${esc(s.div_fy || "—")}, ${fmt(s.cash, 2)}% cash and ${fmt(s.bonus, 2)}% bonus of Rs 100 par.</p>
  <h2>Year by year</h2><div class="tablewrap"><table><thead><tr><th>Fiscal year</th><th class="n">EPS</th><th class="n">ROE %</th><th class="n">NPL %</th><th class="n">Cash %</th><th class="n">Bonus %</th></tr></thead>
  <tbody>${fy.slice().reverse().map((r) => `<tr><td>${esc(r.fy)}</td><td class="n">${fmt(r.eps, 2)}</td><td class="n">${fmt(r.roe, 1)}</td><td class="n">${fmt(r.npl, 2)}</td><td class="n">${fmt(r.cash, 2)}</td><td class="n">${fmt(r.bonus, 2)}</td></tr>`).join("")}</tbody></table></div>
  <h2>Can you actually trade it?</h2>
  <div class="row"><label for="tk">Ticket (Rs)</label><input id="tk" type="number" value="75000" min="1000" step="1000"></div>
  <p id="tk-out"></p>
  <p class="note">This page describes the company and its price history. It is not a view on whether to buy or sell it.</p>`;
  const sync = () => { const t = +$("#tk").value || 0; if (t < 1000) { $("#tk-out").textContent = "Enter a ticket of at least Rs 1,000."; return; }
    $("#tk-out").innerHTML = `Costs both ways (commission, SEBON fee, DP charge) mean the price must rise <b>${fmt(breakeven(t), 2)}%</b> before you break even. ${liq != null ? `Your ticket is <b>${fmt(100 * t / s.turnover, 1)}%</b> of a median trading day${100 * t / s.turnover > 5 ? ": large enough to move a thin stock's price" : ""}.` : ""}`; };
  $("#tk").addEventListener("input", sync); sync();
  $("#drawer").hidden = false; $("#d-close").focus();
  lineChart($("#d-chart"), [{ v: adj, c: "var(--ink)" }], mi.map((m) => m.slice(0, 4)));
}
function closeDrawer() { $("#drawer").hidden = true; if (location.hash.startsWith("#stock-")) history.replaceState(null, "", "#screener"); }

// ---------------------------------------------------------------- time machine
const TM_IGNORED = F.filter((f) => !f.tm).map((f) => f.k);
function metricsAt(sym, t) {
  const adj = D.prices.adj[sym], raw = D.prices.raw[sym], a = adj[t], p = raw[t];
  const rows = (D.fundamentals[sym] || []).filter((r) => r.avail <= D.prices.months[t] + "-31");
  const last = rows[rows.length - 1] || {};
  const roes = rows.slice(-3).map((r) => r.roe).filter(fin), eps = rows.map((r) => r.eps);
  const e1 = eps[eps.length - 1], e4 = eps[eps.length - 4];
  const cash = [...rows].reverse().find((r) => fin(r.cash));
  const win = adj.slice(Math.max(0, t - 11), t + 1).filter(fin);
  return {
    price: p, eps: last.eps, roe: last.roe, npl: last.npl, car: last.car,
    roe3: roes.length ? roes.reduce((x, y) => x + y, 0) / roes.length : null,
    epsg3: fin(e1) && fin(e4) && e1 > 0 && e4 > 0 ? 100 * ((e1 / e4) ** (1 / 3) - 1) : null,
    pe: fin(p) && last.eps > 0 ? p / last.eps : null, pb: fin(p) && last.bvps > 0 ? p / last.bvps : null,
    dy: fin(p) && cash ? 100 * cash.cash / p : null,
    r1y: t >= 12 && fin(adj[t - 12]) ? 100 * (a / adj[t - 12] - 1) : null,
    off_hi: win.length ? 100 * (a / Math.max(...win) - 1) : null,
  };
}
function endPrice(adj, t, u) { for (let i = u; i > t; i--) if (fin(adj[i])) return adj[i]; return adj[t]; }
function runTM(c) {
  const M = D.prices.months, starts = [];
  M.forEach((m, i) => { if (m.endsWith("-10") && m >= "2017-10") starts.push(i); });
  const last = M.length - 1, periods = starts.map((t, j) => [t, j + 1 < starts.length ? starts[j + 1] : last]).filter(([t, u]) => u > t);
  const ignore = new Set(TM_IGNORED);
  const out = periods.map(([t, u]) => {
    const uni = Object.keys(D.prices.adj).filter((s) => fin(D.prices.adj[s][t]) && S[s]);
    const ret = (s) => periodNet(endPrice(D.prices.adj[s], t, u) / D.prices.adj[s][t] - 1);
    const picks = uni.filter((s) => { const m = metricsAt(s, t); return passes((k) => m[k], S[s].sector, c, ignore); });
    const avg = (xs) => xs.length ? 100 * xs.reduce((x, y) => x + y, 0) / xs.length : null;
    return { start: M[t], end: M[u], months: u - t, n: picks.length, uni: uni.length, screen: picks.length ? avg(picks.map(ret)) : 0, basket: avg(uni.map(ret)), picks };
  });
  const grow = (k) => { let g = 100; const path = [100]; for (const p of out) { g *= 1 + (p[k] || 0) / 100; path.push(g); } return path; };
  const gs = grow("screen"), gb = grow("basket"), yrs = out.reduce((x, p) => x + p.months, 0) / 12;
  const cagr = (g) => 100 * ((g[g.length - 1] / 100) ** (1 / yrs) - 1);
  const dd = (g) => { let pk = g[0], m = 0; for (const v of g) { pk = Math.max(pk, v); m = Math.min(m, v / pk - 1); } return 100 * m; };
  return { periods: out, gs, gb, cs: cagr(gs), cb: cagr(gb), dds: dd(gs), ddb: dd(gb), beat: out.filter((p) => p.screen > p.basket).length, empty: out.filter((p) => !p.n).length };
}
function renderTM() {
  const v = $("#v-time-machine"), r = runTM(cfg), ign = cfg.filters.filter((f) => TM_IGNORED.includes(f.k));
  const desc = [cfg.sectors.length ? "Sectors: " + cfg.sectors.join(", ") : "All sectors", ...cfg.filters.map((f) => `${FK[f.k].l}${fin(f.min) ? " ≥ " + f.min : ""}${fin(f.max) ? " ≤ " + f.max : ""}`)].join(" · ");
  const won = r.cs > r.cb;
  v.innerHTML = `<h1>${won ? "Your screen beat" : "Your screen trailed"} the equal-weight basket: ${pct(r.cs, 1)} a year against ${pct(r.cb, 1)}</h1>
  <p class="lede">Each October since 2017 the screen picks from what was public then: prices that day and the last fiscal-year reports assumed out by 15 October. It holds the picks equally for a year, pays commission, SEBON and DP fees and 7.5% gains tax, and does it again.</p>
  <p class="small"><b>Screen:</b> ${esc(desc)} · <a href="#screener">change it</a></p>
  <div class="kpis"><div><b class="${cls(r.cs)}">${pct(r.cs, 1)}</b><span>screen, a year after costs</span></div><div><b class="${cls(r.cb)}">${pct(r.cb, 1)}</b><span>equal-weight basket, same costs</span></div>
  <div><b>${r.beat} of ${r.periods.length}</b><span>years the screen won</span></div><div><b class="down">${pct(r.dds, 1)}</b><span>worst fall, year-end to year-end (basket ${pct(r.ddb, 1)})</span></div></div>
  <div class="legend"><span><i style="background:var(--hot)"></i>Rs 100 in the screen</span><span><i style="background:var(--basket)"></i>Rs 100 in the basket</span></div>
  <div class="fig" id="tm-chart"></div>
  ${ign.length ? `<p class="note">Ignored here because the archive has no history for them: ${ign.map((f) => esc(FK[f.k].l)).join(", ")}.${cfg.liquid ? " The liquid-only switch is ignored too." : ""}</p>` : cfg.liquid ? '<p class="note">The liquid-only switch is ignored here: the archive has no history of turnover.</p>' : ""}
  ${r.empty ? `<p class="note">${r.empty} year(s) had no company passing the screen; those years count as cash at 0%.</p>` : ""}
  <h2>Year by year</h2><div class="tablewrap"><table><thead><tr><th>From</th><th>To</th><th class="n">Picks</th><th class="n">Screen %</th><th class="n">Basket %</th><th class="n">Difference</th></tr></thead>
  <tbody>${r.periods.map((p) => `<tr><td>${esc(p.start)}</td><td>${esc(p.end)}</td><td class="n">${p.n} of ${p.uni}</td><td class="n ${cls(p.screen)}">${pct(p.screen, 1)}</td><td class="n ${cls(p.basket)}">${pct(p.basket, 1)}</td><td class="n ${cls(p.screen - p.basket)}">${pct(p.screen - p.basket, 1)}</td></tr>`).join("")}</tbody></table></div>
  <details><summary>Which companies the screen picked each year</summary>${r.periods.map((p) => `<p class="small"><b>${esc(p.start)}:</b> ${p.picks.map(esc).join(", ") || "none"}</p>`).join("")}</details>
  <h2>Saved screens: report cards</h2><div id="cards"></div>
  <h2>What this cannot tell you</h2><ul class="small mute">${D.meta.limits.map((l) => `<li>${esc(l)}</li>`).join("")}<li>One test over nine years is one stretch of one market. A screen that won here can lose from here, and testing many screens until one wins guarantees a lucky winner.</li><li>Gains tax uses today's 7.5% long-term rate; it was 5% before July 2026.</li></ul>`;
  lineChart($("#tm-chart"), [{ v: r.gb, c: "var(--basket)" }, { v: r.gs, c: "var(--hot)", w: 3 }], ["2017-10", ...r.periods.map((p) => p.end)].map((m) => m.slice(0, 4)), (x) => fmt(x, 0));
  cards();
}
function cards() {
  const saved = store.get("tattva.v1.saved", []), host = $("#cards"); if (!host) return;
  if (!saved.length) { host.innerHTML = '<p class="mute">No saved screens yet. Name and save one on the screener; from then on its picks are tracked against every company.</p>'; return; }
  host.innerHTML = `<div class="tablewrap"><table><thead><tr><th>Screen</th><th>Saved</th><th class="n">Picks</th><th class="n">Picks since %</th><th class="n">All companies since %</th><th></th></tr></thead><tbody>${saved.map((x) => {
    const ch = (syms) => { const v = syms.map((s) => S[s] && x.px[s] ? S[s].price / x.px[s] - 1 : null).filter(fin); return v.length ? 100 * v.reduce((a, b) => a + b, 0) / v.length : null; };
    const a = ch(x.picks), b = ch(Object.keys(x.px));
    return `<tr><td>${esc(x.name)}</td><td>${esc(x.saved)}</td><td class="n">${x.picks.length}</td><td class="n ${cls(a)}">${pct(a, 1)}</td><td class="n ${cls(b)}">${pct(b, 1)}</td><td><button type="button" data-unsave="${esc(x.id)}">Delete</button></td></tr>`;
  }).join("")}</tbody></table></div><p class="small mute">Raw prices, no costs: a bonus issue shows as a fall on its ex-day, for picks and for all companies alike.</p>`;
}

// ---------------------------------------------------------------- market view
function renderMarket() {
  const m = D.market, v = $("#v-market"), rung = (m.rungs || []).filter((r) => m.proxy_off >= r.off_pct).pop();
  v.innerHTML = `<h1>The typical NEPSE stock is ${fmt(m.proxy_off, 1)}% below its one-year high</h1>
  <p class="lede">An equal-weight index of every company, bonus-adjusted, so a bonus issue is not mistaken for a crash. It sits further below its high than the official index, which large banks dominate.</p>
  <div class="kpis"><div><b>${fmt(m.proxy_off, 1)}%</b><span>below the one-year high</span></div><div><b class="up">${m.up}</b><span>rose on ${esc(m.session)}</span></div><div><b class="down">${m.down}</b><span>fell</span></div><div><b>${(m.calendar || []).filter((e) => e.date >= today).length}</b><span>book closes and AGMs ahead</span></div></div>
  <div class="fig" id="mk-chart" style="min-height:260px"></div>
  <h2>A published rule for new money</h2><p>Tattva's own long-term rule ties how much of a new contribution goes into the market to how far the equal-weight index sits below its high. It is a general rule, the same for everyone, not advice for your situation.</p>
  <div class="tablewrap"><table><thead><tr><th>Index below its high</th><th class="n">Share of new money invested</th></tr></thead><tbody>${(m.rungs || []).map((r) => `<tr${rung && r.off_pct === rung.off_pct ? ' style="font-weight:600"' : ""}><td>${r.off_pct}% or more${rung && r.off_pct === rung.off_pct ? " ← today" : ""}</td><td class="n">${fmt(r.deploy_pct, 0)}%</td></tr>`).join("")}</tbody></table></div>
  <p class="small mute">Over ten years and 210 stocks, waiting for a dip instead of buying on the day the money arrived cost about 0.44% a purchase.</p>
  <h2>Book closes and AGMs, next 60 days</h2><div class="tablewrap"><table><thead><tr><th>Date</th><th>Company</th><th>Event</th><th class="n">Cash %</th><th class="n">Bonus %</th><th>Last day to buy and qualify (T+2)</th></tr></thead><tbody>${(m.calendar || []).map((e) => `<tr data-sym="${esc(e.sym)}"><td>${esc(e.date)}</td><td class="sym">${esc(e.sym)}</td><td>${esc(e.kind)}</td><td class="n">${fmt(e.cash, 2)}</td><td class="n">${fmt(e.bonus, 2)}</td><td>${e.last_day ? esc(e.last_day) + (e.last_day < today ? " (passed)" : "") : "—"}</td></tr>`).join("") || '<tr><td colspan="6" class="empty">None in the corporate-action feed.</td></tr>'}</tbody></table></div>
  <p class="small mute">The price drops by about the dividend on the ex-day, so buying only to qualify creates no value. A closure announced late moves the last day; the broker has the final word.</p>`;
  const pr = m.proxy || [];
  lineChart($("#mk-chart"), [{ v: pr.map((p) => p[1]), c: "var(--hot)", w: 2.5 }], pr.map((p) => p[0].slice(2, 7)), (x) => fmt(x, 0));
}

// ---------------------------------------------------------------- portfolios (this browser only)
let PF = store.get("tattva.v1.portfolios", null) || [{ id: uid(), name: "My portfolio", h: [] }];
let active = store.get("tattva.v1.active", PF[0].id);
const savePF = () => { const ok = store.set("tattva.v1.portfolios", PF); store.set("tattva.v1.active", active); return ok; };
const daysSince = (d) => d ? Math.round((new Date(today) - new Date(d)) / 864e5) : null;
function parseHoldings(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean), out = [];
  const split = (l) => l.match(/("([^"]|"")*"|[^,\t]+|(?<=,)(?=,))/g)?.map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim()) || [];
  const hi = lines.findIndex((l) => /scrip|symbol/i.test(l));
  if (hi >= 0) {           // a MeroShare export with a header row
    const h = split(lines[hi]).map((c) => c.toLowerCase());
    // Names in priority order: "WACC Calculated Quantity" also contains "wacc", so the exact
    // "wacc rate" must be looked for before any looser match (found 2026-12-08: cost read as quantity).
    const col = (...names) => { for (const n of names) { const i = h.findIndex((c) => c === n); if (i >= 0) return i; }
      for (const n of names) { const i = h.findIndex((c) => c.includes(n)); if (i >= 0) return i; } return -1; };
    const cs = col("scrip", "symbol"), cq = col("wacc calculated quantity", "current balance", "quantity", "balance"), cw = col("wacc rate", "rate", "wacc"), cd = col("date");
    if (cw === cq) cw = -1;
    for (const l of lines.slice(hi + 1)) { const c = split(l); const q = parseFloat((c[cq] || "").replace(/,/g, "")); if (c[cs] && q > 0) out.push({ sym: c[cs].toUpperCase(), qty: q, wacc: parseFloat((c[cw] || "").replace(/,/g, "")) || 0, date: (c[cd] || "").slice(0, 10) }); }
  } else for (const l of lines) { const c = split(l); const q = parseFloat(c[1]); if (c[0] && q > 0) out.push({ sym: c[0].toUpperCase(), qty: q, wacc: parseFloat(c[2]) || 0, date: (c[3] || "").slice(0, 10) }); }
  return out;
}
function holdingRows(p) {
  return p.h.map((x) => {
    const s = S[x.sym], price = s?.price, value = fin(price) ? price * x.qty : null, cost = x.wacc * x.qty, days = daysSince(x.date);
    const sell = fin(price) ? sellNow(price, x.qty, x.wacc, days ?? 400) : null;
    const ev = (D.market.calendar || []).find((e) => e.sym === x.sym && e.date >= today);
    return { ...x, price, value, cost, pl: fin(value) && cost ? 100 * (value / cost - 1) : null, chg: s?.chg, net: sell?.net, days, ev };
  });
}
function renderPF() {
  const v = $("#v-portfolios"), p = PF.find((x) => x.id === active) || PF[0]; active = p.id;
  const rows = holdingRows(p), tv = rows.reduce((a, r) => a + (r.value || 0), 0), tc = rows.reduce((a, r) => a + r.cost, 0), tn = rows.reduce((a, r) => a + (r.net || 0), 0);
  const all = PF.flatMap((q) => holdingRows(q)), hv = all.reduce((a, r) => a + (r.value || 0), 0), by = {};
  for (const r of all) by[r.sym] = (by[r.sym] || 0) + (r.value || 0);
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5);
  v.innerHTML = `<h1>${PF.length} portfolio${PF.length > 1 ? "s" : ""}, worth Rs ${fmt(hv, 0)} at the last close</h1>
  <p class="lede">One for each demat account you look after. Each keeps its own tax clock. Everything here stays in this browser: nothing is sent anywhere.</p>
  <div class="tabsmall">${PF.map((q) => `<button type="button" class="chip" data-pf="${esc(q.id)}" aria-pressed="${q.id === p.id}">${esc(q.name)}</button>`).join("")}
  <input id="pf-new" placeholder="New portfolio name" aria-label="New portfolio name" style="width:200px"><button type="button" id="pf-add">Add portfolio</button></div>
  <div class="kpis"><div><b>Rs ${fmt(tv, 0)}</b><span>${esc(p.name)}: value</span></div><div><b class="${cls(tv - tc)}">${pct(tc ? 100 * (tv / tc - 1) : null, 1)}</b><span>on cost Rs ${fmt(tc, 0)}</span></div>
  <div><b>Rs ${fmt(tn, 0)}</b><span>if sold today, after costs and gains tax</span></div><div><b>${rows.filter((r) => r.ev).length}</b><span>holdings with a book close or AGM ahead</span></div></div>
  <div class="tablewrap"><table><thead><tr><th>Stock</th><th class="n">Quantity</th><th class="n">Cost (WACC)</th><th class="n">Price</th><th class="n">Value</th><th class="n">Gain %</th><th class="n">Day %</th><th class="n">Net if sold today</th><th class="n">Days held</th><th>Next event</th><th></th></tr></thead>
  <tbody>${rows.map((r, i) => `<tr><td class="sym">${esc(r.sym)}${S[r.sym] ? "" : ' <span class="small mute">no price</span>'}</td><td class="n">${fmt(r.qty, 0)}</td><td class="n">${fmt(r.wacc, 2)}</td><td class="n">${fmt(r.price, 1)}</td><td class="n">${fmt(r.value, 0)}</td><td class="n ${cls(r.pl)}">${pct(r.pl, 1)}</td><td class="n ${cls(r.chg)}">${pct(r.chg, 2)}</td><td class="n">${fmt(r.net, 0)}</td><td class="n">${r.days ?? "—"}</td><td>${r.ev ? `${esc(r.ev.kind)} ${esc(r.ev.date)}${r.ev.last_day ? ", buy by " + esc(r.ev.last_day) : ""}` : "—"}</td><td><button type="button" data-rm="${i}" aria-label="Remove ${esc(r.sym)}">×</button></td></tr>`).join("") || '<tr><td colspan="11" class="empty">No holdings yet. Add one below or paste a MeroShare export.</td></tr>'}</tbody></table></div>
  <p class="small mute">Gains tax uses the buy date when you give one: 10% up to 365 days, 7.5% after; without a date it assumes over a year. Promoter shares and mutual funds have no price here.</p>
  <h2>Add a holding</h2><div class="row"><input id="h-sym" list="syms" placeholder="Symbol" aria-label="Symbol" style="width:120px"><datalist id="syms">${D.stocks.map((s) => `<option value="${esc(s.sym)}">`).join("")}</datalist>
  <input id="h-qty" type="number" placeholder="Quantity" aria-label="Quantity"><input id="h-wacc" type="number" step="any" placeholder="WACC (Rs)" aria-label="WACC"><input id="h-date" type="date" aria-label="Buy date"><button type="button" class="solid" id="h-add">Add</button></div>
  <details><summary>Paste a MeroShare export, or lines of symbol, quantity, cost, date</summary><textarea id="imp" placeholder="Scrip,WACC Calculated Quantity,WACC Rate&#10;NABIL,100,520.5"></textarea><div class="row"><button type="button" id="imp-go">Add to ${esc(p.name)}</button><span id="imp-msg" class="small mute"></span></div></details>
  <h2>All portfolios together</h2><p>${top.map(([s, val]) => `<b>${esc(s)}</b> ${fmt(hv ? 100 * val / hv : 0, 1)}%`).join(" · ") || "Add holdings to see concentration."}</p>
  <p class="small mute">Largest positions as a share of everything you track. Tax stays per portfolio: each is one taxpayer.</p>
  <details><summary>Back up, restore, rename or delete</summary><p class="small mute">Browsers can clear saved data. Copy this backup somewhere safe; paste it back to restore.</p><textarea id="bk">${esc(JSON.stringify(PF))}</textarea>
  <div class="row"><button type="button" id="bk-copy">Copy backup</button><button type="button" id="bk-restore">Restore from the box</button><input id="pf-ren" placeholder="Rename ${esc(p.name)}" aria-label="New name"><button type="button" id="pf-rename">Rename</button><button type="button" id="pf-del">Delete ${esc(p.name)}</button><span id="bk-msg" class="small mute"></span></div></details>`;
}

// ---------------------------------------------------------------- methods
function renderMethods() {
  $("#v-methods").innerHTML = `<h1>Ten trading strategies were tested on NEPSE. None survived costs and tax.</h1>
  <p class="lede">Tattva publishes its failures because they are the evidence. Each rule was written down before it was tested, then run once.</p>
  <div class="tablewrap"><table><thead><tr><th>Strategy</th><th>Entry rule</th><th class="n">Trades</th><th class="n">Win rate</th><th class="n">Return</th><th class="n">Out of sample</th><th class="n">Buy and hold</th><th>Verdict</th></tr></thead>
  <tbody>${D.strategies.map((s) => `<tr><td><b>${esc(s.name)}</b></td><td style="white-space:normal;min-width:240px">${esc(s.rule)}</td><td class="n">${esc(s.trades)}</td><td class="n">${esc(s.win)}</td><td class="n">${esc(s.ret)}</td><td class="n">${esc(s.oos)}</td><td class="n">${esc(s.bh)}</td><td style="white-space:normal;min-width:200px">${esc(s.verdict)}</td></tr>`).join("")}</tbody></table></div>
  <h2>How the numbers are made</h2><ul>
  <li><b>Bonus-adjusted prices.</b> A bonus issue cuts the share price without anyone losing money; unadjusted charts show it as a crash. Each adjustment is confirmed against the price tape before it is applied.</li>
  <li><b>No hindsight.</b> The time machine only uses reports assumed public by 15 October after each fiscal year.</li>
  <li><b>Costs and tax.</b> Commission tiers, the SEBON fee, the DP charge and capital gains tax (7.5% after a year, 10% before) are in every return and break-even figure.</li>
  <li><b>Book value per share</b> is EPS ÷ ROE, which avoids a units error in the source's paid-up capital.</li>
  <li><b>A data trap fixed.</b> The price feed rewrites the eve of a book close for the bonus; those bars are restored before they reach this site.</li></ul>
  <h2>What Tattva will not do</h2><p>Name stocks to buy or sell, give price targets, run tip groups, or claim an accuracy it has not measured. Screens are yours; results are shown with the costs and the basket they have to beat.</p>
  <h2>Limits of this data</h2><ul class="small mute">${D.meta.limits.map((l) => `<li>${esc(l)}</li>`).join("")}<li>Data built ${esc(D.meta.built)}; last session ${esc(D.meta.session)}.</li></ul>`;
}

// ---------------------------------------------------------------- routing and events
const VIEWS = ["screener", "time-machine", "market", "portfolios", "methods"], RENDER = { screener: renderScreener, "time-machine": renderTM, market: renderMarket, portfolios: renderPF, methods: renderMethods };
function route() {
  const h = location.hash.slice(1) || "screener", view = h.startsWith("stock-") ? "screener" : VIEWS.includes(h) ? h : "screener";
  for (const k of VIEWS) $("#v-" + k).hidden = k !== view;
  document.querySelectorAll(".tabs a").forEach((a) => a.dataset.v === view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  RENDER[view]();
  if (h.startsWith("stock-")) openStock(h.slice(6)); else $("#drawer").hidden = true;
}
document.addEventListener("click", (e) => {
  const t = e.target, row = t.closest("tr[data-sym]");
  if (t.closest("#d-close") || t.id === "drawer") return closeDrawer();
  if (row && !t.closest("button")) { location.hash = "stock-" + row.dataset.sym; return; }
  const b = t.closest("button"); if (!b) return;
  if (b.dataset.sort) { cfg.sort = { k: b.dataset.sort, dir: cfg.sort.k === b.dataset.sort ? -cfg.sort.dir : -1 }; saveCfg(); table(); }
  else if (b.dataset.preset) { const p = PRESETS[+b.dataset.preset]; cfg.sectors = [...p.s]; cfg.filters = p.f.map((f) => ({ ...f })); saveCfg(); panel(); table(); }
  else if (b.dataset.sec) { const s = b.dataset.sec; cfg.sectors = cfg.sectors.includes(s) ? cfg.sectors.filter((x) => x !== s) : [...cfg.sectors, s]; saveCfg(); panel(); table(); }
  else if (b.dataset.del) { cfg.filters.splice(+b.dataset.del, 1); saveCfg(); panel(); table(); }
  else if (b.id === "add-f") { cfg.filters.push({ k: "roe" }); saveCfg(); panel(); }
  else if (b.id === "to-tm") location.hash = "time-machine";
  else if (b.id === "save-sc") {
    const name = $("#save-name").value.trim() || `Screen ${new Date().toLocaleDateString()}`, picks = screenNow().map((s) => s.sym);
    const saved = store.get("tattva.v1.saved", []); saved.push({ id: uid(), name, cfg: JSON.parse(JSON.stringify(cfg)), saved: D.meta.session, picks, px: Object.fromEntries(D.stocks.map((s) => [s.sym, s.price])) });
    $("#save-msg").textContent = store.set("tattva.v1.saved", saved) ? `Saved "${name}" with ${picks.length} picks. Its report card is in the time machine.` : "This browser would not save it (private mode or storage blocked).";
  }
  else if (b.dataset.unsave) { store.set("tattva.v1.saved", store.get("tattva.v1.saved", []).filter((x) => x.id !== b.dataset.unsave)); cards(); }
  else if (b.dataset.pf) { active = b.dataset.pf; savePF(); renderPF(); }
  else if (b.id === "pf-add") { const n = $("#pf-new").value.trim(); if (!n) return $("#pf-new").focus(); const q = { id: uid(), name: n, h: [] }; PF.push(q); active = q.id; savePF(); renderPF(); }
  else if (b.dataset.rm) { const p = PF.find((x) => x.id === active); p.h.splice(+b.dataset.rm, 1); savePF(); renderPF(); }
  else if (b.id === "h-add") {
    const sym = $("#h-sym").value.trim().toUpperCase(), qty = +$("#h-qty").value, wacc = +$("#h-wacc").value || 0;
    if (!sym || !(qty > 0)) return (sym ? $("#h-qty") : $("#h-sym")).focus();
    PF.find((x) => x.id === active).h.push({ sym, qty, wacc, date: $("#h-date").value }); savePF(); renderPF();
  }
  else if (b.id === "imp-go") { const h = parseHoldings($("#imp").value); PF.find((x) => x.id === active).h.push(...h); savePF(); renderPF(); }
  else if (b.id === "bk-copy") navigator.clipboard.writeText($("#bk").value).then(() => $("#bk-msg").textContent = "Copied.", () => { $("#bk").select(); $("#bk-msg").textContent = "Copy was blocked: the text is selected, press Ctrl+C."; });
  else if (b.id === "bk-restore") { try { const v = JSON.parse($("#bk").value); if (!Array.isArray(v) || !v.every((p) => p.id && Array.isArray(p.h))) throw 0; PF = v; active = PF[0].id; savePF(); renderPF(); } catch (err) { $("#bk-msg").textContent = "That is not a Tattva backup."; } }
  else if (b.id === "pf-rename") { const n = $("#pf-ren").value.trim(); if (n) { PF.find((x) => x.id === active).name = n; savePF(); renderPF(); } }
  else if (b.id === "pf-del") { if (PF.length === 1) { PF[0].h = []; } else { PF = PF.filter((x) => x.id !== active); active = PF[0].id; } savePF(); renderPF(); }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "liq") { cfg.liquid = t.checked; saveCfg(); table(); }
  else if (t.dataset && t.dataset.p) { const f = cfg.filters[+t.dataset.i]; if (!f) return; f[t.dataset.p] = t.dataset.p === "k" ? t.value : (t.value === "" ? undefined : +t.value); saveCfg(); table(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#drawer").hidden) closeDrawer();
  const row = e.target.closest && e.target.closest("tr[data-sym]"); if (row && e.key === "Enter") location.hash = "stock-" + row.dataset.sym;
});
window.addEventListener("hashchange", route);
load().then(route).catch((err) => { $("#asof").textContent = "The data did not load."; $("#v-screener").innerHTML = `<div class="empty">The data files did not load (${esc(err.message)}). Reload the page.</div>`; });
}
