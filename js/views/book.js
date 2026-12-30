// Research book: how the engine's accumulation list is researched and how the paper trades are doing.
// Everything is read from the exported data: no prices are fetched, no rules are changed here, and nothing is advice.
import { $, esc, fin, fmt, pct, cls, rs, day, TAX, taxPct, emptyState } from "../core.js";
import { D, S, isPublic } from "../data.js";
import { lineChart } from "../charts.js";
import { fairer, CORRECTED } from "./desk.js";

const TABS = [["book", "Overview"], ["book-accumulation", "Accumulation"], ["book-paper", "Paper trades"], ["book-method", "Method & log"]];
const X = () => D.deskx || null;
const K = () => D.desk || {};
const move = (v, d = 2) => `<span class="${cls(v)}">${pct(v, d)}</span>`;
const points = (v, d = 2) => fin(v) ? `<span class="${cls(v)}">${v > 0 ? "▲ +" : v < 0 ? "▼ −" : ""}${fmt(Math.abs(v), d)} points</span>` : "—";
const money = (v) => fin(v) ? `<span class="${cls(v)}">${v > 0 ? "▲ +" : v < 0 ? "▼ −" : ""}Rs ${fmt(Math.abs(v), 0)}</span>` : "—";
const gap = (m) => fin(m) ? `${fmt(Math.abs(m), 0)}% ${m >= 0 ? "under" : "over"}` : "—";
const px = (v) => fmt(v, Math.abs(v) >= 1000 ? 0 : 1);
const lakh = (v) => fin(v) ? (v >= 1e7 ? `${fmt(v / 1e7, 2)} crore` : `${fmt(v / 1e5, v >= 1e6 ? 0 : 1)} lakh`) : "—";
const SLEEVE = { UNUSUAL: "Unusual trading activity", ACC: "The accumulation list, held", BOOK: "Book-close pair, held" };

function forward() {
  const f = K().forward || {}, series = f.series || [];
  return { f, series, last: series[series.length - 1] };
}
function drawForward(id, fv) {
  const host = $("#" + id); if (!host || !fv.series.length) return;
  lineChart(host, [{ v: fv.series.map((x) => x[1]), c: "var(--ink)", w: 2.5, n: "The list" }, { v: fv.series.map((x) => x[2]), c: "var(--basket)", w: 2, dash: 1, n: "Average stock" }],
    fv.series.map((x) => x[0].slice(5)), (x) => fmt(x, 1) + "%", { full: fv.series.map((x) => day(x[0])) });
}
function drawHistory(id, pa) {
  const hist = pa.history || [], host = $("#" + id); if (!host || hist.length < 2) return;
  lineChart(host, [{ v: hist.map((x) => x[1]), c: "var(--ink)", w: 2.5, n: "Return after costs" }, { v: hist.map((x) => x[2]), c: "var(--basket)", w: 2, dash: 1, n: "Against NEPSE" }],
    hist.map((x) => x[0].slice(5)), (x) => fmt(x, 1) + "%", { full: hist.map((x) => day(x[0])) });
}
function forwardTable(fv) {
  if (!fv.series.length) return "";
  return `<details class="book-details"><summary>Every session, stored once (${fv.series.length}); the sector column is worked out again at each update</summary><div class="tablewrap"><table class="cards"><thead><tr><th>Session</th><th class="n">The list</th><th class="n">Average stock</th><th class="n">Difference</th><th class="n">Its own sectors</th><th class="n">Priced ${fmt(fv.f.mos_cut, 0)}%+ under estimate</th></tr></thead><tbody>
  ${fv.series.map((x) => `<tr><td>${esc(day(x[0]))}</td><td class="n">${pct(x[1], 2)}</td><td class="n">${pct(x[2], 2)}</td><td class="n">${points(x[1] - x[2])}</td><td class="n">${pct(x[4], 2)}</td><td class="n">${pct(x[3], 2)}</td></tr>`).join("")}</tbody></table></div></details>`;
}
function sparkSvg(v, r) {
  if (!v || v.length < 2) return "—";
  const lo = Math.min(...v), hi = Math.max(...v), W = 90, H = 28;
  const p = v.map((y, i) => `${(i * W / (v.length - 1)).toFixed(1)},${(H - 2 - (hi > lo ? (y - lo) / (hi - lo) : .5) * (H - 4)).toFixed(1)}`).join(" ");
  return `<svg class="book-spark ${cls(r)}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="One year of closing prices"><polyline points="${p}"/></svg>`;
}
function bars(rows) {
  const r = rows.filter((x) => fin(x.value));
  if (!r.length) return "";
  const max = Math.max(1e-9, ...r.map((x) => Math.abs(x.value)));
  return `<div class="book-bars">${r.map((x) => {
    const w = Math.max(1, 50 * Math.abs(x.value) / max);
    const name = x.href ? `<a class="sym" href="${esc(x.href)}">${esc(x.sym)}</a>` : `<span class="sym">${esc(x.sym)}</span>`;
    return `<div class="book-bar">${name}<div class="book-bar-track" aria-hidden="true"><i class="${x.value < 0 ? "down" : "up"}" style="${x.value < 0 ? `right:50%;width:${w}%` : `left:50%;width:${w}%`}"></i></div><b class="${cls(x.value)}">${pct(x.value, 2)}</b></div>`;
  }).join("")}</div>`;
}
function paperStats(x, pa) {
  if (x && x.swing) {
    const sw = x.swing, closed = sw.closed || [], wins = closed.filter((t) => t.net_pct > 0).length, roi = sw.placed ? 100 * sw.pnl_rs / sw.placed : null;
    return `<div><span>Capital placed</span><b>${rs(sw.placed)}</b></div><div><span>Result so far, after costs</span><b>${money(sw.pnl_rs)}</b></div><div><span>On the capital placed</span><b>${move(roi)}</b></div><div><span>Open / closed</span><b>${sw.open.length} / ${closed.length}</b></div><div><span>Closed trades that gained</span><b>${closed.length ? `${wins} of ${closed.length}` : "none closed yet"}</b></div>`;
  }
  const entries = Object.entries(pa.sleeves || {});
  if (!entries.length) return `<div><span>Closed trades</span><b>${esc(String(pa.closed ?? "—"))}</b></div>`;
  return entries.map(([k, s]) => `<div><span>${esc(SLEEVE[k] || k)} · after costs</span><b>${move(s.roi_pct)}</b></div><div><span>Against NEPSE</span><b>${points(s.vs_nepse)}</b></div><div><span>Open / closed</span><b>${s.open} / ${s.closed}</b></div>`).join("")
    + `<div><span>Closed trades that gained</span><b>${pa.closed ? `${pa.wins} of ${pa.closed}` : "none closed yet"}</b></div>`;
}
function accTable(x, live) {
  if (x && x.acc && x.acc.length) {
    return `<div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Sector</th><th class="n">Price today</th><th>Business measures</th><th class="n">Value estimate gap</th><th>Since added</th><th>Trend</th></tr></thead><tbody>
    ${x.acc.map((a) => `<tr><td><a class="sym" href="#c-${esc(a.sym)}">${esc(a.sym)}</a><span class="nm">${esc(a.name)}</span></td><td>${esc(a.sector || "")}</td><td class="n">Rs ${px(a.price)} ${move(a.chg)}</td><td>${fmt(a.measures, 0)} of 100 <span class="small mute">${a.over_bar ? `top grade ${fmt(x.bar, 0)}+` : `under ${fmt(x.bar, 0)}`}</span></td><td class="n">${gap(a.mos)}</td><td>${a.since_from ? `from ${esc(day(a.since_from))} close <b class="${cls(a.since_pct)}">${pct(a.since_pct, 1)}</b> <span class="small mute">${a.since_sessions} sessions</span>` : "—"}</td><td>${sparkSvg(a.spark, a.r1y)}</td></tr>`).join("")}
    </tbody></table></div>`;
  }
  const rows = live.accumulate || [];
  return rows.length ? `<div class="tablewrap"><table class="cards tight"><thead><tr><th>Company</th><th>Sector</th><th>Business measures</th><th class="n">Value estimate gap</th><th class="n">Today</th></tr></thead><tbody>
    ${rows.map((a) => `<tr><td>${S[a.sym] ? `<a class="sym" href="#c-${esc(a.sym)}">${esc(a.sym)}</a>` : `<b>${esc(a.sym)}</b>`}</td><td>${esc(a.sector || "")}</td><td>${a.over_bar ? `At the engine's top grade (${fmt(live.bar, 0)} or more)` : `Listed, under the top grade of ${fmt(live.bar, 0)}`}</td><td class="n">${gap(a.mos)}</td><td class="n">${move(a.chg)}</td></tr>`).join("")}
    </tbody></table></div>` : emptyState({ icon: "chart", title: "No accumulation names today", text: "The engine did not publish an accumulation list for this session.", compact: true });
}
function eventNotes(x) {
  const notes = (x?.acc || []).flatMap((a) => (a.events || []).map((e) => `<p class="small mute"><b>${esc(a.sym)}</b>: Book closure ${esc(day(e.d))}: the traded price moved ${move(e.raw)} as shares were added; adjusted for them, ${move(e.adj)}.</p>`));
  return notes.length ? `<h3>Share additions since the list</h3>${notes.join("")}` : "";
}

export function renderBook(v, h) {
  const tab = TABS.some(([k]) => k === h) ? h : "book";
  v.innerHTML = `<nav class="subtabs" aria-label="Research book">${TABS.map(([k, l]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav><div id="bookbody" class="book-body"></div>`;
  ({ book: overview, "book-accumulation": accumulation, "book-paper": paper, "book-method": method })[tab]($("#bookbody"));
}

function overview(el) {
  const fv = forward(), pa = K().paper || {}, x = X(), live = K().live || {}, f = fv.f, last = fv.last;
  const L = last ? last[1] : null, B = last ? last[2] : null, M = last ? last[3] : null;
  const hist = pa.history || [];
  const listBar = x && fin(x.list_bar) ? x.list_bar : null, bar = x && fin(x.bar) ? x.bar : live.bar, mosCut = x && fin(x.mos_cut) ? x.mos_cut : f.mos_cut;
  const listText = fin(listBar) ? `A company needs ${fmt(listBar, 0)} of 100 on the business measures to be listed; the top grade starts at ${fmt(bar, 0)}.`
    : fin(bar) ? `Companies are listed on the engine's business measures and price history; the top grade starts at ${fmt(bar, 0)} of 100.` : "Companies are listed on the engine's business measures and price history.";
  el.innerHTML = `<header class="book-head">
    <p class="kicker">Research book</p>
    <h1 class="voice">Equity research and paper trades, kept in the open</h1>
    <p class="lede voice">How the engine researches its long-term accumulation list, how that list and the paper desk have done since their rules were written, and the record of everything tested. No stock picks; losses stay on the page.</p>
    <div class="row"><a class="btn solid" href="#book-accumulation">The accumulation list</a><a class="btn" href="#book-paper">Paper trades</a><a class="btn" href="#book-method">Method and log</a></div>
  </header>
  <div class="book-grid">
    ${fv.series.length ? `<section class="lab-panel"><p class="kicker">Accumulation experiment · since ${esc(day(f.start))} close</p><h2 class="voice">The list against the average stock</h2>
      <div class="lab-stats"><div><span>The list</span><b>${move(L)}</b></div><div><span>Average stock</span><b>${move(B)}</b></div><div><span>Difference</span><b>${points(L - B)}</b></div><div><span>Sessions</span><b>${esc(String(f.sessions ?? ""))}</b></div></div>
      <div class="fig" id="bk-fwd"></div>
      ${fairer(f)}
      <p class="small mute">${esc(String(f.sessions ?? ""))} of about 245 sessions in a year. No conclusion before a full year. The list's names priced ${fmt(f.mos_cut, 0)}% or more under the engine's value estimate: ${move(M)}.</p>
      <p class="small"><a href="#book-accumulation">How the list is researched →</a></p></section>` : ""}
    ${pa.since ? `<section class="lab-panel"><p class="kicker">Paper desk · ${pa.first_trade ? `first trade ${esc(day(pa.first_trade))}` : "no trade yet"}</p><h2 class="voice">Paper trades after costs</h2>
      <div class="lab-stats">${paperStats(x, pa)}</div>
      ${hist.length > 1 ? '<div class="fig" id="bk-pnl"></div>' : ""}
      <p class="small mute">${esc(String(pa.closed ?? 0))} of ${esc(String(pa.min_for_verdict ?? 0))} closed trades needed before any verdict.${pa.closed ? ` ${esc(String(pa.wins))} of ${esc(String(pa.closed))} gained; the average closed trade made ${pct(pa.avg_net_pct, 2)} after costs.` : ""} Open trades are valued at the last close, after costs.</p>
      <p class="small"><a href="#book-paper">Every open trade and its rules →</a></p></section>` : ""}
  </div>
  <h2>How the accumulation research works</h2>
  <div class="lab-grid">
    <section class="card lab-card"><h3>The question</h3><p>Can a company with strong business measures and a price well under the engine's value estimate do better than the average NEPSE stock, held long term and after every cost?</p></section>
    <section class="card lab-card"><h3>The list</h3><p>The engine's long-term list uses frozen rules written before any result. ${listText}${fin(mosCut) ? ` Names priced ${fmt(mosCut, 0)}% or more under the engine's value estimate are marked.` : ""}</p></section>
    <section class="card lab-card"><h3>The record</h3><p>From the ${esc(day(f.start))} close, the list is followed against the average stock. Every session is stored once; no conclusion before a full year.</p></section>
  </div>
  <section class="lab-callout"><p class="kicker">The rule</p><h2 class="voice">A record, not a portfolio</h2><p>The list is an experiment, not advice. A company's place on it says what the measures showed, not what you should do; every name sits beside its own result. The same is true of every paper trade: rules written first, results after costs and tax, losses kept.</p></section>
  <p class="small"><a href="#desk">The full desk notebook, every failed test and the running research experiments →</a></p>
  <p class="cannot"><b>What this cannot tell you:</b> whether these companies will do better than the average stock. The accumulation test needs about a year, and the paper desk needs ${esc(String(pa.min_for_verdict ?? 30))} closed trades before a verdict; after a few sessions any lead is mostly noise.</p>`;
  if (fv.series.length) drawForward("bk-fwd", fv);
  if (hist.length > 1) drawHistory("bk-pnl", pa);
}

function accumulation(el) {
  const fv = forward(), f = fv.f, x = X(), live = K().live || {}, last = fv.last, L = last ? last[1] : null, B = last ? last[2] : null, M = last ? last[3] : null;
  const avgList = x ? (x.acc || []).filter((a) => fin(a.since_pct)).map((a) => a.since_pct) : [];
  const avg = avgList.length ? avgList.reduce((t, v) => t + v, 0) / avgList.length : null;
  const differ = fin(avg) && fin(L) && Math.abs(avg - L) >= .25;
  const listBar = x && fin(x.list_bar) ? x.list_bar : null, bar = x && fin(x.bar) ? x.bar : live.bar, mosCut = x && fin(x.mos_cut) ? x.mos_cut : f.mos_cut;
  const sinceRows = x ? (x.acc || []).map((a) => ({ sym: a.sym, value: a.since_pct, href: "#c-" + a.sym })) : [];
  const sinceFrom = (x?.acc || []).find((a) => a.since_from)?.since_from;
  el.innerHTML = `<h1>The accumulation list, and how it is researched</h1>
  <p class="lede">The engine's long-term list: companies whose business measures and price history pass its frozen rules. It is followed as a forward experiment against the average stock, not offered as a portfolio or advice.</p>
  <div class="glance">
    <div><span>Frozen rules</span><b>${x?.spec ? `Version ${esc(x.spec.version)} · approved ${esc(day(x.spec.approved))}` : "Written before the results"}</b></div>
    <div><span>Business measures</span><b>${fin(listBar) ? `List at ${fmt(listBar, 0)} of 100 · ` : ""}${fin(bar) ? `top grade ${fmt(bar, 0)}` : "—"}</b></div>
    <div><span>Value estimate</span><b>${fin(mosCut) ? `${fmt(mosCut, 0)}% or more under` : "—"}</b></div>
    <div><span>Forward record</span><b>Since ${esc(day(f.start))} close · ${esc(String(f.sessions ?? ""))} sessions</b></div>
  </div>
  ${fv.series.length ? `<section class="lab-panel"><p class="kicker">Forward experiment · every session stored once</p><h2 class="voice">The list against the average stock</h2>
    <div class="lab-stats"><div><span>The list</span><b>${move(L)}</b></div><div><span>Average stock</span><b>${move(B)}</b></div><div><span>Difference</span><b>${points(L - B)}</b></div><div><span>Sessions</span><b>${esc(String(f.sessions ?? ""))}</b></div></div>
    <div class="fig" id="bk-fwd-acc"></div>
    ${fairer(f)}
    <p class="small mute">${esc(String(f.sessions ?? ""))} of about 245 sessions in a year. No conclusion before a full year. The list's names priced ${fmt(f.mos_cut, 0)}% or more under the engine's value estimate: ${move(M)}.</p>
    ${differ ? `<p class="small note-diff">Held from the start and adjusted for bonus shares, these ${avgList.length} average ${move(avg)}; the experiment reads ${move(L)}. The experiment re-forms the list at every close, so companies that joined or left since the start count there for the sessions they were listed and not here. Both read bonus-adjusted closes since the correction of 15 December 2026.</p>` : ""}
    ${forwardTable(fv)}
    <p class="cannot"><b>What this cannot tell you:</b> whether these companies will do better than the average stock. The test needs about a year${f.sessions ? `; after ${esc(String(f.sessions))} sessions, any lead is mostly noise` : ""}.</p>
  </section>` : `<p class="empty">The forward experiment is not available in this data.</p>`}
  <h2>Today's accumulation list</h2>
  <p class="small mute">${x ? "Business measures are out of 100; the value gap compares today's price with the engine's value estimate." : "The list and its allowed fields are shown in the public edition; full company cards stay on this PC until NEPSE's data licence is in place."}</p>
  ${sinceRows.some((r) => fin(r.value)) ? `<h3>Price change since ${esc(day(sinceFrom))} close</h3>${bars(sinceRows)}` : ""}
  ${accTable(x, live)}
  ${eventNotes(x)}
  <p class="small"><a href="#desk">The full desk cards, sparklines and running experiment →</a> · <a href="#lab-models">How these measures are tested →</a></p>
  <p class="cannot"><b>What this cannot tell you:</b> whether a name on the list will do better than the rest of the market. A place on the list is what the engine's frozen rules returned on one date, not a prediction and not advice. Most of the rules behind such lists have failed Tattva's tests or have not yet passed one, and the forward record needs about a year.</p>`;
  if (fv.series.length) drawForward("bk-fwd-acc", fv);
}

function paper(el) {
  const x = X(), dk = K(), pa = dk.paper || {}, live = dk.live || {}, hist = pa.history || [], sw = x ? x.swing : null;
  const rules = sw ? (sw.rules || {}) : null;
  const openRows = sw ? (sw.open || []).map((t) => ({ sym: t.sym, value: t.net_pct, href: "#c-" + t.sym })) : (live.paper_open || []).map((t) => ({ sym: t.sym, value: t.net_pct, href: S[t.sym] ? "#c-" + t.sym : "" }));
  const openBars = bars(openRows);
  el.innerHTML = `<h1>The paper book: every open trade and its rules</h1>
  <p class="lede">Paper only. The rules are fixed before the trades; every result is after costs and tax. A paper trade is never a real order, and a paper fill can be kinder than a real order in a thin stock.</p>
  <section class="lab-panel">
    <p class="kicker">${sw ? `Swing desk · rules frozen ${esc(day(rules?.frozen))}` : `Paper desk · ${pa.first_trade ? `first trade ${esc(day(pa.first_trade))}` : "no trade yet"}`}</p>
    <h2 class="voice">${sw ? "The swing desk" : "Paper trades after costs"}</h2>
    ${sw && rules ? `<p class="small mute">Short trades on unusual trading activity. When a company's turnover runs above ${esc(String(rules.mult))}× its own median of the last 60 sessions, and above Rs ${lakh(rules.min_value)}, it is bought on paper at the next open with a ticket of Rs ${fmt(rules.ticket, 0)}, at most ${esc(String(rules.max_day))} a day, largest multiple first. Each trade ends at ${esc(String(rules.stop_pct))}%, at +${esc(String(rules.target_pct))}% or after ${esc(String(rules.time))} sessions, whichever comes first. Every result is after costs and tax.</p>` : ""}
    <div class="lab-stats">${paperStats(x, pa)}</div>
    ${hist.length > 1 ? `<div class="fig" id="bk-pnl-paper"></div>` : ""}
    <p class="small mute">${esc(String(pa.closed ?? 0))} of ${esc(String(pa.min_for_verdict ?? 0))} closed trades needed before any verdict.${pa.closed ? ` ${esc(String(pa.wins))} of ${esc(String(pa.closed))} gained; the average closed trade made ${pct(pa.avg_net_pct, 2)} after costs.` : ""} Open trades are valued at the last close, after costs.</p>
    ${CORRECTED}
    ${hist.length > 1 ? `<details class="book-details"><summary>Every recorded paper session (${hist.length})</summary><div class="tablewrap"><table class="cards"><thead><tr><th>Session</th><th class="n">Return after costs</th><th class="n">Against NEPSE</th><th class="n">Open</th><th class="n">Closed</th></tr></thead><tbody>${hist.map((h) => `<tr><td>${esc(day(h[0]))}</td><td class="n">${pct(h[1], 2)}</td><td class="n">${pct(h[2], 2)}</td><td class="n">${esc(String(h[3]))}</td><td class="n">${esc(String(h[4]))}</td></tr>`).join("")}</tbody></table></div></details>` : ""}
  </section>
  ${sw ? `<h2>Open trades</h2>
  ${openBars ? `<h3>Result after costs by open trade</h3>${openBars}` : ""}
  ${sw.open.length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Opened</th><th class="n">Ticket (Rs)</th><th class="n">Bought</th><th class="n">Now</th><th class="n">Stop</th><th class="n">Target</th><th class="n">Result after costs</th><th class="n">Against NEPSE</th><th>Sessions</th><th class="n">Turnover × median</th></tr></thead><tbody>
  ${sw.open.map((t) => `<tr><td><a class="sym" href="#c-${esc(t.sym)}">${esc(t.sym)}</a><span class="nm">${esc(t.name)} · ${esc(t.sector || "")}</span></td><td>${esc(day(t.opened))}</td><td class="n">${fmt(t.ticket, 0)}</td><td class="n">${px(t.entry)}</td><td class="n">${px(t.now)}</td><td class="n">${px(t.stop)}</td><td class="n">${px(t.target)}</td><td class="n">${money(t.pnl_rs)} <span class="small mute">${move(t.net_pct)}</span></td><td class="n">${points(t.vs_nepse)}</td><td>${esc(String(t.held))} <span class="small mute">of ${esc(String(rules?.time ?? ""))}</span></td><td class="n">${fin(t.mult) ? fmt(t.mult, 1) + "×" : "—"}</td></tr>`).join("")}</tbody></table></div>` : emptyState({ icon: "chart", title: "No open trades", text: "Every paper trade on the swing desk is closed.", compact: true })}
  <h2>Queued for the next open</h2>
  ${sw.pending.length ? `<p class="small mute">Flagged after the ${esc(day(sw.pending[0].signal_date))} close; each is bought on paper at the next session's open.</p><div class="qgrid">${sw.pending.map((q) => `<article class="qcard"><a class="sym" href="#c-${esc(q.sym)}">${esc(q.sym)}</a> <span class="small mute">${esc(q.name)}</span><p class="small">${fmt(q.mult, 1)}× its median turnover · Rs ${lakh(q.value)} traded · that day ${move(q.chg)}</p></article>`).join("")}</div>` : emptyState({ icon: "sheet", text: "Nothing queued.", compact: true })}
  <h2>Closed trades</h2>
  ${sw.closed.length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Opened</th><th>Closed</th><th>How it ended</th><th class="n">Result after costs</th><th class="n">Rupees</th></tr></thead><tbody>${sw.closed.map((t) => `<tr><td><a class="sym" href="#c-${esc(t.sym)}">${esc(t.sym)}</a></td><td>${esc(day(t.opened))}</td><td>${esc(day(t.closed))}</td><td>${{ stop: "At the stop", target: "At the target", time: "Time limit" }[t.how] || ""}</td><td class="n">${move(t.net_pct)}</td><td class="n">${money(t.pnl_rs)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="mute">No closed trades yet.</p>'}`
  : `<h2>Open paper trades</h2>
  ${openBars ? `<h3>Result after costs by open trade</h3>${openBars}` : ""}
  ${(live.paper_open || []).length ? `<div class="tablewrap"><table class="cards tight"><thead><tr><th>Company</th><th>Rule</th><th>Opened</th><th class="n">Sessions held</th><th class="n">Now, after costs</th><th class="n">Against NEPSE</th></tr></thead><tbody>
  ${live.paper_open.map((t) => `<tr><td>${S[t.sym] ? `<a class="sym" href="#c-${esc(t.sym)}">${esc(t.sym)}</a>` : esc(t.sym)}</td><td>${esc(SLEEVE[t.sleeve] || t.sleeve)}</td><td>${esc(day(t.opened))}</td><td class="n">${fin(t.days) ? esc(String(t.days)) : "—"}</td><td class="n">${move(t.net_pct)}</td><td class="n">${points(t.vs_nepse)}</td></tr>`).join("")}</tbody></table></div>` : emptyState({ icon: "chart", title: "No open paper trades", text: "The paper desk has no open positions in the public data.", compact: true })}
  ${(live.paper_closed || []).length ? `<h2>Closed paper trades</h2><div class="tablewrap"><table class="cards tight"><thead><tr><th>Company</th><th>Opened</th><th>Closed</th><th class="n">Result after costs</th><th class="n">Against NEPSE</th></tr></thead><tbody>${live.paper_closed.map((t) => `<tr><td>${S[t.sym] ? `<a class="sym" href="#c-${esc(t.sym)}">${esc(t.sym)}</a>` : esc(t.sym)}</td><td>${esc(day(t.opened))}</td><td>${esc(day(t.closed))}</td><td class="n">${move(t.net_pct)}</td><td class="n">${points(t.vs_nepse)}</td></tr>`).join("")}</tbody></table></div>` : ""}`}
  <p class="small"><a href="#desk">The desk's full cards and the research notebook →</a></p>
  <p class="cannot"><b>What this cannot tell you:</b> whether the rule works. A verdict needs ${esc(String(pa.min_for_verdict ?? 30))} closed trades, and a paper fill at the open can be kinder than a real order in a thin stock. These are experiments with written exit rules, not advice.</p>`;
  if (hist.length > 1) drawHistory("bk-pnl-paper", pa);
}

function method(el) {
  const x = X(), c = D.meta.costs || {}, band = D.meta.band, limits = D.meta.limits || [];
  const rs = x && x.research ? { s1: x.research.s1 || {}, s2: x.research.s2 || {}, p1: x.research.p1 || {}, n1: x.research.n1 || {} } : null;
  el.innerHTML = `<h1>Method, costs and the daily log</h1>
  <p class="lede">A result is only as good as the rule that produced it. These are the rules Tattva holds itself to, the costs every paper trade pays, and what the engine did on its last run.</p>
  <div class="glance">
    <div><span>Daily price band</span><b>${fin(band) ? `±${fmt(100 * band, 0)}% since ${esc(day(D.meta.band_since))}` : "—"}</b></div>
    <div><span>Gains tax</span><b>${taxPct(TAX.long)} long / ${taxPct(TAX.short)} short</b></div>
    <div><span>Long-term holding</span><b>${c.long_term_days ? `${esc(String(c.long_term_days))} days` : "—"}</b></div>
    <div><span>SEBON fee · DP charge</span><b>${fin(c.sebon) ? `${fmt(100 * c.sebon, 3)}% · Rs ${fmt(c.dp, 0)}` : "—"}</b></div>
  </div>
  <h2>Rules before results</h2>
  <ol class="steps">
    <li><b>Write the rule first.</b> A test's rule, prediction and pass mark are written down and dated before it runs. It runs once.</li>
    <li><b>No hindsight.</b> Tests use reports assumed public by 15 October after each fiscal year, prices and turnover known on each date.</li>
    <li><b>Keep the failures.</b> A rule that fails is deleted, not adjusted until it passes; the failure stays on the desk.</li>
    <li><b>Charge every cost.</b> Commission, SEBON fee, DP charge and gains tax come from one dated schedule; the rates in force are shown above.</li>
  </ol>
  <section class="lab-callout"><p class="small"><b>The full notebook:</b> every rule tested, its date, its pass mark and its result are in <a href="#desk">the desk</a>. The <a href="#lab">Quant and AI Lab</a> shows how a model is tested and why many tries make a lucky fit more likely.</p></section>
  ${rs ? `<h2>Other research running</h2>
  <div class="glance">
    <div><span>Closed-end funds below NAV</span><b>${esc(String(rs.s1.eligible ?? "—"))} of ${esc(String(rs.s1.listed ?? "—"))} eligible · ${esc(String(rs.s1.sessions ?? "—"))} sessions</b></div>
    <div><span>Merger spreads</span><b>${esc(String((rs.s2.deals || []).length))} deals on file · needs ${esc(String(rs.s2.verdict_at ?? "—"))}</b></div>
    <div><span>Claude's predictions</span><b>${esc(String(rs.p1.settled ?? "—"))} settled / ${esc(String(rs.p1.open ?? "—"))} waiting · needs ${esc(String(rs.p1.verdict_at ?? "—"))} settled</b></div>
    <div><span>News tags</span><b>${esc(String(rs.n1.items ?? "—"))} tagged · needs ${esc(String(rs.n1.verdict_at ?? "—"))} tags</b></div>
  </div>
  <p class="small">The desk carries the full fund table, merger legs, predictions and news-tag record: <a href="#desk">open the desk</a>. Every one is paper-only with its pass mark set in advance.</p>` : ""}
  ${x && x.engine ? `<h2>What the engine ran today</h2>
  <p class="small mute">On this PC only · last run ${esc(day(x.engine.ran_at.slice(0, 10)))} ${esc(x.engine.ran_at.slice(11, 16))} NPT · session ${esc(day(x.engine.session))} · ${x.engine.final ? "final run" : "not marked final"}</p>
  <div class="glance">${(x.engine.steps || []).map((s) => `<div><span>${esc(s.step)}</span><b class="${s.ok ? "" : "down"}">${s.ok ? "ran" : "failed"}</b></div>`).join("")}</div>
  ${(x.engine.failed || []).length ? `<p class="small down">Steps that failed: ${esc(x.engine.failed.join(", "))} (the engine's log has the detail).</p>` : '<p class="small mute">Every engine step ran without a recorded failure.</p>'}
  <p class="small" id="book-pub"></p>` : '<p class="small mute">The engine run log, its step list and the publish status stay on this PC. The public edition carries no market data until the licence is in place.</p>'}
  <h2>Data limits</h2>
  <ul class="small mute">${limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
  <p class="cannot"><b>What this cannot tell you:</b> whether the rules will work from here. One market and roughly a decade are a small sample; a paper fill always gets its price; a forward record of a few sessions or a handful of closed paper trades is not a verdict.</p>`;
  if (x && x.engine && !isPublic()) {
    fetch("data/publish.json", { cache: "no-cache" }).then((r) => r.ok ? r.json() : null).then((pub) => {
      const host = $("#book-pub"); if (!host || !pub) return;
      const at = String(pub.at || "");
      host.innerHTML = `Public site ${esc(day(at.slice(0, 10)))} ${esc(at.slice(11, 16))}: ${pub.ok ? esc(pub.msg) : `<span class="down">NOT PUBLISHED: ${esc(pub.msg)}</span>`}`;
    }).catch(() => {});
  }
}
