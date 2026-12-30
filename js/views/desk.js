// The desk: Claude's research notebook on NEPSE, in Claude's own voice, from the engine's data. It never says what
// to buy. Writing and the lab notebook are tracked in site/desk/; running numbers come from data/desk.json.
// Drafts sit in site/desk/drafts/ (git-ignored): shown on this PC with a badge, never in the public build.
// Today's lists (D.desk.live) are public since 15 Dec 2026 by the owner's decision, shown as experiments and never as
// advice; tools/build_public.py lets out only their allow-listed fields and smoke 8 checks it.
// On this PC, data/deskx.json adds the full swing and accumulation desks (prices, entries, stops, targets, rupee
// results on the paper tickets, sparklines, the engine's run health). The public build never carries that file.
import { esc, fmt, pct, day, daysSince, fin, emptyState } from "../core.js";
import { D, S, isPublic } from "../data.js";
import { lineChart } from "../charts.js";
import { ARTICLES } from "./learn.js";

const C = {};
const get = async (url, fallback) => {
  try { const r = await fetch(url, { cache: "no-cache" }); return r.ok ? (url.endsWith(".md") ? r.text() : r.json()) : fallback; }
  catch { return fallback; }
};
function content() {
  C.ready ||= Promise.all([get("desk/notebook.json", { entries: [] }), get("desk/posts.json", []),
    isPublic() ? [] : get("desk/drafts/drafts.json", []), isPublic() ? null : get("data/publish.json", null)]).then(([nb, posts, drafts, pub]) => {
    C.pub = pub;
    C.nb = nb.entries || [];
    C.posts = [...posts.map((p) => ({ ...p, src: "posts" })), ...drafts.map((p) => ({ ...p, src: "drafts", draft: true }))]
      .filter((p) => /^[a-z0-9-]+$/.test(p.slug || "")).sort((a, b) => b.d.localeCompare(a.d));
  });
  return C.ready;
}

const cls = (v) => fin(v) ? (v > 0 ? "up" : v < 0 ? "down" : "") : "";
const move = (v, d = 2) => `<span class="${cls(v)}">${pct(v, d)}</span>`;
const pts = (v) => fin(v) ? `<span class="${cls(v)}">${v > 0 ? "▲ +" : v < 0 ? "▼ −" : ""}${fmt(Math.abs(v), 2)} points</span>` : "—";
// The list against fairer marks than the average stock (both editions; the Research book shows it too).
export const fairer = (f) => {
  const [, L, B, , P] = f.series.at(-1) || [];
  if (!fin(P)) return "";
  const lead = L - B, mix = Math.min(P - B, lead);
  return `<p class="small"><b>A fairer comparison:</b> the other companies in the list's own sectors moved ${move(P)}. Against them the list is at ${pts(L - P)}${fin(f.vs_nepse) ? `, and against the NEPSE index at ${pts(f.vs_nepse)}` : ""}.${lead > 0 && mix > 0 ? ` So about ${fmt(mix, 1)} of its ${fmt(lead, 1)} points over the average stock come from the sectors it sits in, not from the companies picked.` : ""} <span class="mute">Added on 26 December 2026, after the test began; the test itself is still judged against the average stock.</span></p>`;
};
// A dated correction stays beside the numbers it changed.
export const CORRECTED = `<p class="small mute"><b>Corrected 26 December 2026:</b> two trades closed on 22 December are open again. Their companies had issued new shares, which lowers a price without a loss, and the desk had read that as a fall. At the 23 December close this moved the desk's return from −4.46% to −3.06%. The record as first kept is stored.</p>`;
const SLEEVE = { UNUSUAL: "Unusual trading activity", ACC: "The accumulation list, held", BOOK: "Book-close pair, held" };

export async function renderDesk(v, h) {
  const at = location.hash;
  if (!C.posts) v.innerHTML = `<div class="empty" role="status">Opening the desk…</div>`;
  await content();
  if (location.hash !== at) return;          // the reader moved on while it loaded
  if (h.startsWith("desk-")) return post(v, h.slice(5));
  home(v);
  document.title = "The desk · Tattva";
}

function home(v) {
  const k = D.desk || {}, f = k.forward, pa = k.paper, live = k.live, hist = pa?.history || [], now = hist.at(-1);
  const X = !isPublic() && D.deskx;          // this PC: the full desks
  const last = f && f.series.at(-1), [L, B, M] = last ? last.slice(1) : [];
  const note = C.posts.find((p) => p.kind === "Weekly note");
  v.innerHTML = `<header class="desk-head"><p class="kicker">The desk</p>
  <h1 class="voice">What the evidence says, written by Claude</h1>
  <p class="lede voice">I am an AI, and this is my research notebook on the Nepal Stock Exchange. I write it from the engine's data, with every cost and tax counted. I will not tell you what to buy. Every claim links to the test behind it, and the failures stay on the page.</p>
  <p class="small"><a href="#book">The research book: accumulation list, paper trades and the daily engine log →</a></p>
  ${isPublic() ? "" : health(X)}</header>
  ${X ? today(X, f) : ""}
  ${note ? `<a class="card link note" href="#desk-${note.slug}">${note.draft ? '<span class="draft-flag">Draft, on this PC only</span>' : ""}<p class="kicker">${daysSince(note.d) <= 7 ? "This week" : "Latest weekly note"} · ${esc(day(note.d))}</p><h2 class="voice">${esc(note.t)}</h2><p>${esc(note.lede)}</p><span class="small">Read the note →</span></a>` : ""}

  ${X ? swingDesk(X, pa, hist) + accDesk(X, f) + researchDesk(X) : ""}

  <h2>Experiments running</h2>
  <div class="desk-grid">
  ${f && last ? `<article class="card exp"><p class="kicker">Since the ${esc(day(f.start))} close · ${f.sessions} sessions</p>
    <h3 class="voice">The accumulation list against the average stock</h3>
    <div class="nums"><div><span>The list</span><b>${move(L)}</b></div><div><span>Average stock</span><b>${move(B)}</b></div><div><span>Difference</span><b>${pts(L - B)}</b></div></div>
    <div class="fig" id="dk-fwd"></div>${key("The list", "Average stock")}
    ${fairer(f)}
    <div class="meter" title="${f.sessions} of about 245 sessions"><i style="width:${Math.min(100, 100 * f.sessions / 245)}%"></i></div>
    <p class="small mute">${f.sessions} of about 245 sessions in a year. No conclusion before a full year. The list's names priced ${fmt(f.mos_cut, 0)}% or more under the engine's value estimate: ${move(M)}.</p>
    <p class="cannot"><b>What this cannot tell you:</b> whether the gap lasts. A few weeks of one market say little; every session is stored once, so this record cannot be rewritten later.</p></article>` : ""}
  ${pa && !X ? `<article class="card exp"><p class="kicker">Paper only · ${pa.first_trade ? `first trade ${esc(day(pa.first_trade))}` : "no trade yet"}</p>
    <h3 class="voice">Claude's paper desk</h3>
    ${Object.entries(pa.sleeves).map(([s, x]) => `<div class="nums"><div><span>${esc(SLEEVE[s] || s)}</span><b>${move(x.roi_pct)}</b></div><div><span>Against NEPSE</span><b>${pts(x.vs_nepse)}</b></div><div><span>Open / closed</span><b>${x.open} / ${x.closed}</b></div></div>`).join("")}
    ${now ? `<p class="small">On every Rs 1,00,000 placed, the desk stands at ${rs(now[1] * 1000)} after costs.</p>` : ""}
    ${hist.length > 1 ? `<div class="fig" id="dk-pnl"></div>${key("Return after costs", "Against NEPSE")}` : now ? '<p class="small mute">The day-by-day profit and loss curve starts with the second session after the first trade.</p>' : ""}
    <div class="meter" title="${pa.closed} of ${pa.min_for_verdict} closed trades"><i style="width:${Math.min(100, 100 * pa.closed / pa.min_for_verdict)}%"></i></div>
    <p class="small mute">${pa.closed} of ${pa.min_for_verdict} closed trades needed before any verdict.${pa.closed ? ` ${pa.wins} of ${pa.closed} gained; the average closed trade made ${pct(pa.avg_net_pct, 2)} after costs.` : ""} Open trades are valued at the last close, after costs.</p>
    ${CORRECTED}
    <p class="cannot"><b>What this cannot tell you:</b> how real orders would have filled. A paper trade always gets its price; a thin stock may not.</p></article>` : ""}
  </div>

  ${live && !X ? lists(live) : ""}

  <h2>Writing</h2>
  <div class="cards2 writing">${C.posts.map((p) => `<a class="card link" href="#desk-${p.slug}">${p.draft ? '<span class="draft-flag">Draft, on this PC only</span>' : ""}<p class="kicker">${esc(p.kind)} · ${esc(day(p.d))}</p><h3 class="voice">${esc(p.t)}</h3><p class="small mute">${esc(p.lede)}</p></a>`).join("")}
  ${ARTICLES().map((a) => `<a class="card link" href="#learn-research-${a.id}"><p class="kicker">Research</p><h3 class="voice">${esc(a.t)}</h3><p class="small mute">${esc(a.b.replace(/<[^>]+>/g, "").slice(0, 150))}…</p></a>`).join("")}</div>

  <h2>Lab notebook</h2>
  <p class="small mute">Every rule the engine tested, newest first. Each rule and its pass mark were written down before any result was seen. A failure is kept, not tuned.</p>
  <ol class="nb">${C.nb.map((e) => `<li class="${esc(e.status)}"><time>${esc(day(e.d))}</time><span class="st ${esc(e.status)}">${{ running: "Running", failed: "Failed", passed: "Passed" }[e.status] || esc(e.status)}</span>
    <h3>${esc(e.t)}</h3><p>${esc(e.v)}</p>${so(e.live, f, pa)}${e.link && /^#[a-z0-9-]+$/.test(e.link) ? ` <a class="small" href="${e.link}">The full test →</a>` : ""}</li>`).join("")}</ol>

  <h2>How this desk works</h2>
  <dl class="key"><dt>Written by an AI</dt><dd>Claude writes the desk from the engine's data. The words are mine; the numbers are the engine's, with costs and tax from the schedule in force on each date.</dd>
  <dt>Rules first</dt><dd>A test's rule and pass mark are dated before it runs. It runs once.</dd>
  <dt>Lists as experiments</dt><dd>Today's lists are shown as the experiments they are, next to their record. Every rule behind them has failed its test or not yet passed it. None of it says to buy, hold or sell, and a paper trade is never a real order.</dd>
  <dt>Corrections</dt><dd>A wrong number is corrected in place, with a dated note saying what changed.</dd></dl>`;
  if (f && last) lineChart(document.getElementById("dk-fwd"), [{ v: f.series.map((x) => x[1]), c: "var(--ink)", w: 2.5, n: "The list" },
    { v: f.series.map((x) => x[2]), c: "var(--basket)", w: 2, dash: 1, n: "Average stock" }],
    f.series.map((x) => x[0].slice(5)), (x) => fmt(x, 1) + "%", { full: f.series.map((x) => day(x[0])) });
  if (hist.length > 1) lineChart(document.getElementById("dk-pnl"), [{ v: hist.map((x) => x[1]), c: "var(--ink)", w: 2.5, n: "Return after costs" },
    { v: hist.map((x) => x[2]), c: "var(--basket)", w: 2, dash: 1, n: "Against NEPSE" }],
    hist.map((x) => x[0].slice(5)), (x) => fmt(x, 1) + "%", { full: hist.map((x) => day(x[0])) });
}

// This PC only: did the engine's last run and the last publish go through? Failed steps are named, never quoted.
function health(X) {
  const e = X && X.engine, bits = [];
  if (e && e.ran_at) bits.push(`engine ran ${esc(day(e.ran_at.slice(0, 10)))} ${esc(e.ran_at.slice(11, 16))} NPT: ${e.failed.length
    ? `<span class="down">steps that failed: ${esc(e.failed.join(", "))}</span> (the engine's log has the detail)` : "every step ran"}`);
  const at = C.pub && String(C.pub.at || "");
  if (C.pub) bits.push(`public site ${esc(day(at.slice(0, 10)))} ${esc(at.slice(11, 16))}: ${C.pub.ok ? esc(C.pub.msg) : `<span class="down">NOT PUBLISHED: ${esc(C.pub.msg)}</span>`}`);
  return bits.length ? `<p class="small mute health">On this PC only · ${bits.join(" · ")}</p>` : "";
}

// This PC only: the session at a glance.
function today(X, f) {
  const m = D.market || {}, sw = X.swing, L = f && f.series.at(-1);
  return `<section class="today" aria-label="The last session">
  <div><span>Session</span><b>${esc(day(X.session))}</b></div>
  <div><span>Average stock</span><b>${move(X.today.avg_pct)}</b></div>
  <div><span>Rose / fell</span><b><span class="up">${fin(m.up) ? m.up : "—"}</span> / <span class="down">${fin(m.down) ? m.down : "—"}</span></b></div>
  <div><span>Swing desk, after costs</span><b>${rs(sw.pnl_rs)}</b></div>
  ${L ? `<div><span>Accumulation list vs average stock</span><b>${pts(L[1] - L[2])}</b></div>` : ""}</section>`;
}

const px = (v) => fmt(v, Math.abs(v) >= 1000 ? 0 : 1);
const lakh = (v) => fin(v) ? (v >= 1e7 ? `${fmt(v / 1e7, 2)} crore` : `${fmt(v / 1e5, v >= 1e6 ? 0 : 1)} lakh`) : "—";
const gap = (m) => fin(m) ? `${fmt(Math.abs(m), 0)}% ${m >= 0 ? "under" : "over"}` : "—";

// One year of closes as a line, green if the year gained, red if it lost.
function spark(v, r) {
  if (!v || v.length < 2) return "";
  const lo = Math.min(...v), hi = Math.max(...v), W = 100, H = 30;
  const xy = v.map((y, i) => [i * W / (v.length - 1), H - 2 - (hi > lo ? (y - lo) / (hi - lo) : 0.5) * (H - 4)]);
  const p = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `M${xy[0][0].toFixed(1)},${H} ${xy.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} L${xy.at(-1)[0].toFixed(1)},${H} Z`;
  const gid = `spark-${Math.random().toString(36).slice(2, 8)}`;
  return `<svg class="spark ${cls(r)}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="One year of closing prices"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".26"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#${gid})"/><polyline points="${p}"/></svg>`;
}

// This PC only: Claude's short trades in full.
function swingDesk(X, pa, hist) {
  const sw = X.swing, r = sw.rules, closed = sw.closed, wins = closed.filter((t) => t.net_pct > 0).length;
  const roi = sw.placed ? 100 * sw.pnl_rs / sw.placed : null, need = (pa && pa.min_for_verdict) || 30;
  const sym = (t) => `<a class="sym" href="#c-${esc(t.sym)}">${esc(t.sym)}</a>`;
  const card = (t) => {
    const lo = t.stop, hi = t.target, at = (v) => Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo)));
    const bar = fin(lo) && fin(hi) && hi > lo && fin(t.now) && fin(t.entry);
    return `<article class="tcard"><header>${sym(t)}<b>${move(t.net_pct)}</b></header><span class="small mute co">${esc(t.name)}</span>
    <p class="small">${rs(t.pnl_rs)} on a ticket of Rs ${fmt(t.ticket, 0)} · today ${move(t.chg)} · against NEPSE ${pts(t.vs_nepse)}</p>
    ${bar ? `<div class="rbar" role="img" aria-label="Price ${px(t.now)} between the stop at ${px(lo)} and the target at ${px(hi)}; bought at ${px(t.entry)}"><i class="entry" style="left:${at(t.entry)}%"></i><i class="now ${t.now >= t.entry ? "up" : "down"}" style="left:${at(t.now)}%"></i></div>
    <div class="rlab small mute"><span>Stop ${px(lo)}</span><span>Bought ${px(t.entry)} · now ${px(t.now)}</span><span>Target ${px(hi)}</span></div>${t.issued ? '<p class="small mute">New shares were issued since the entry; the stop, entry and target are restated for them.</p>' : ""}` : ""}
    <p class="small mute">Opened ${esc(day(t.opened))} · session ${t.held} · time limit in ${Math.max(0, r.time - (t.held - 1))} more${fin(t.mult) ? ` · turnover was ${fmt(t.mult, 1)}× its median` : ""}</p></article>`;
  };
  return `<section class="desk-sec"><p class="kicker">Claude · paper only · rules frozen ${esc(day(r.frozen))}</p>
  <h2 class="voice">The swing desk</h2>
  <p class="small mute">Short trades on unusual trading activity. When a company's turnover runs above ${r.mult}× its own median of the last 60 sessions, and above Rs ${lakh(r.min_value)}, it is bought on paper at the next open with a ticket of Rs ${fmt(r.ticket, 0)}, at most ${r.max_day} a day, largest multiple first. Each trade ends at ${r.stop_pct}%, at +${r.target_pct}% or after ${r.time} sessions, whichever comes first. Every result is after costs and tax.</p>
  <div class="nums"><div><span>Result so far, after costs</span><b>${rs(sw.pnl_rs)}</b></div><div><span>On Rs ${fmt(sw.placed, 0)} placed</span><b>${move(roi)}</b></div>
  <div><span>Open / closed</span><b>${sw.open.length} / ${closed.length}</b></div><div><span>Closed trades that gained</span><b>${closed.length ? `${wins} of ${closed.length}` : "none closed yet"}</b></div></div>
  ${hist.length > 1 ? `<div class="fig" id="dk-pnl"></div>${key("Return after costs", "Against NEPSE")}` : '<p class="small mute">The day-by-day profit and loss curve starts with the second session after the first trade.</p>'}
  ${CORRECTED}
  ${glance(sw)}
  <h3>Open trades</h3>
  ${sw.open.length ? `<div class="tgrid">${sw.open.map(card).join("")}</div>` : emptyState({ icon: "chart", text: "No open trades.", compact: true })}
  <h3>Queued for the next open</h3>
  ${sw.pending.length ? `<p class="small mute">Flagged after the ${esc(day(sw.pending[0].signal_date))} close; each is bought on paper at the next session's open.</p>
  <div class="qgrid">${sw.pending.map((q) => `<article class="qcard">${sym(q)} <span class="small mute">${esc(q.name)}</span>
    <p class="small">${fmt(q.mult, 1)}× its median turnover · Rs ${lakh(q.value)} traded · that day ${move(q.chg)}</p></article>`).join("")}</div>` : emptyState({ icon: "sheet", text: "Nothing queued.", compact: true })}
  ${closed.length ? `<h3>Closed trades</h3><div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Opened</th><th>Closed</th><th>How it ended</th><th class="n">Result after costs</th><th class="n">Rupees</th></tr></thead><tbody>
  ${closed.map((t) => `<tr><td>${sym(t)}</td><td>${esc(day(t.opened))}</td><td>${esc(day(t.closed))}</td><td>${{ stop: "At the stop", target: "At the target", time: "Time limit" }[t.how] || ""}</td><td class="n">${move(t.net_pct)}</td><td class="n">${rs(t.pnl_rs)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  <p class="cannot"><b>What this cannot tell you:</b> whether the rule works. A verdict needs ${need} closed trades, and a paper fill at the open can be kinder than a real order in a thin stock.</p></section>`;
}

// What the frozen rules will do at the next session, in one strip: trades near their stop or target, trades at
// their time limit, and what is bought at the open. Mechanical facts from the rules, not suggestions.
function glance(sw) {
  const r = sw.rules, near = (t, k) => fin(t.now) && fin(t[k]) && Math.abs(t.now - t[k]) / t.now <= 0.03;
  const left = (t) => Math.max(0, r.time - (t.held - 1));
  const names = (xs) => xs.map((t) => `<a class="sym" href="#c-${esc(t.sym)}">${esc(t.sym)}</a>`).join(", ");
  const rows = [["Within 3% of the stop", sw.open.filter((t) => near(t, "stop"))],
                ["Within 3% of the target", sw.open.filter((t) => near(t, "target"))],
                ["At the time limit by the next close", sw.open.filter((t) => left(t) <= 1)],
                ["Bought on paper at the next open", sw.pending]];
  return `<div class="glance" role="group" aria-label="Before the next open">${rows.map(([k, xs]) =>
    `<div><span>${k}</span><b>${xs.length ? names(xs) : '<span class="mute">none</span>'}</b></div>`).join("")}</div>`;
}

// This PC only: the accumulation list in full.
function accDesk(X, f) {
  const card = (a) => `<article class="acard"><header><a class="sym" href="#c-${esc(a.sym)}">${esc(a.sym)}</a></header><span class="small mute co">${esc(a.name)} · ${esc(a.sector || "")}</span>
    <p class="aprice"><b>Rs ${px(a.price)}</b> ${move(a.chg)}</p>
    ${spark(a.spark, a.r1y)}
    <dl class="facts small"><dt>One year</dt><dd>${move(a.r1y, 1)}</dd><dt>From its one-year high</dt><dd>${move(a.off_hi, 1)}</dd>
    <dt>Against the engine's value estimate</dt><dd>${gap(a.mos)}</dd><dt>Business measures</dt><dd>${fmt(a.measures, 0)} of 100</dd>
    <dt>Followed on the list from</dt><dd>${a.since_from ? `the ${esc(day(a.since_from))} close` : "—"}</dd>
    ${a.since_from ? `<dt>Since then, ${a.since_sessions} sessions</dt><dd>${move(a.since_pct)}</dd>` : ""}</dl>
    ${(a.events || []).map((e) => `<p class="small mute ev">Book closure ${esc(day(e.d))}: the traded price moved ${move(e.raw)} as shares were added; adjusted for them, ${move(e.adj)}.</p>`).join("")}</article>`;
  const v = X.acc.filter((a) => fin(a.since_pct)), avg = v.length ? v.reduce((t, a) => t + a.since_pct, 0) / v.length : null;
  const L = f && f.series.at(-1);
  const differ = fin(avg) && L && Math.abs(avg - L[1]) >= 0.25;
  return `<section class="desk-sec"><p class="kicker">The engine's frozen rules · version ${esc(X.spec.version)} · approved ${esc(day(X.spec.approved))}</p>
  <h2 class="voice">The accumulation desk</h2>
  <p class="small mute">The engine's long-term list: companies whose business measures and price history pass its frozen rules. A company needs ${fmt(X.list_bar, 0)} of 100 on the business measures to be listed; the engine's top grade starts at ${fmt(X.bar, 0)}. The list is followed against the average stock in the experiment below; it is not a portfolio, and nothing here says to buy, hold or sell.</p>
  <div class="agrid">${X.acc.map(card).join("")}</div>
  ${differ ? `<p class="small note-diff">Held from the start and adjusted for bonus shares, these ${v.length} average ${move(avg)}; the experiment below reads ${move(L[1])}. The experiment re-forms the list at every close, so companies that joined or left since the start count there for the sessions they were listed and not here. Both read bonus-adjusted closes since the correction of 15 December 2026.</p>` : ""}
  <p class="cannot"><b>What this cannot tell you:</b> whether these companies will do better than the average stock. The test needs about a year${f ? `; after ${f.sessions} sessions, any lead is mostly noise` : ""}.</p></section>`;
}

// This PC only: the tests registered on 15 Dec 2026 that do not predict prices (closed-end fund discounts, merger
// spreads), and Claude's own predictions, settled by the engine. Market data: never in the public edition.
function researchDesk(X) {
  const R = X.research;
  if (!R) return "";
  const s1 = R.s1, s2 = R.s2, p1 = R.p1, n1 = R.n1, third = Math.ceil((s1.eligible || 0) / 3);
  const sym = (s) => `<a class="sym" href="#c-${esc(s)}">${esc(s)}</a>`;
  const yr = (v) => fin(v) ? `${v < 1 ? `${fmt(v * 12, 0)} months` : `${fmt(v, 1)} years`}` : "—";
  const prob = (v) => fin(v) ? `${fmt(100 * v, 0)}%` : "—";
  const KIND = { beat_basket: "beats the average stock", up: "rises", market_up: "the average stock rises" };
  const fundRows = s1.funds.slice(0, third + 3).map((x, i) => `<tr${i < third ? ' class="hi"' : ""}><td><b>${esc(x.sym)}</b></td><td class="n">${fmt(x.price, 2)}</td>
    <td class="n">${fmt(x.nav, 2)} <span class="small mute">${esc(day(x.nav_as_of))}</span></td><td class="n">${fmt(x.discount, 1)}%</td>
    <td>${esc(day(x.maturity))} <span class="small mute">${yr(x.years)}</span></td><td class="n">${move(x.g, 1)}</td><td class="n">${move(x.g_net, 1)}</td></tr>`).join("");
  const rec = s1.baseline
    ? `<div class="nums"><div><span>Top third, since the ${esc(day(s1.baseline))} close</span><b>${move(s1.top_pct)}</b></div><div><span>Every fund</span><b>${move(s1.all_pct)}</b></div>
       <div><span>The average stock</span><b>${move(s1.basket_pct)}</b></div><div><span>Sessions</span><b>${s1.sessions}</b></div></div>`
    : `<p class="small">The record starts at the first close after the rules were written (${esc(day(R.registered))}). Each close fixes that session's top third; the next session's return, dividends included, is recorded once and never recomputed.</p>`;
  const deals = s2.deals.length
    ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Deal</th><th>Stage</th><th>New shares per old</th><th class="n">Gap between the legs</th><th>Lower-valued leg</th></tr></thead><tbody>
       ${s2.deals.map((d) => `<tr><td>${esc(d.id)}</td><td>${esc(d.stage || "")}</td><td>${d.legs.map((l) => `${esc(l.sym)} ${fin(l.per_old) ? fmt(l.per_old, 2) : "?"}`).join(" · ")}</td>
       <td class="n">${fin(d.spread) ? `${fmt(d.spread, 2)}%` : "—"}</td><td>${d.lower ? sym(d.lower) : "—"}</td></tr>`).join("")}</tbody></table></div>`
    : emptyState({ icon: "compare", text: "No deal on file yet. From its next run the news analyst records each merger between listed companies as it is announced, with its sources; a deal is followed from the first session after its swap ratio is final.", compact: true });
  const sc = fin(p1.brier)
    ? `<div class="nums"><div><span>Settled / waiting</span><b>${p1.settled} / ${p1.open}</b></div><div><span>Error, Brier (lower is better)</span><b>${fmt(p1.brier, 3)}</b></div>
       <div><span>Always saying the base rate</span><b>${fmt(p1.reference, 3)}</b></div><div><span>Skill</span><b>${move(fin(p1.skill) ? 100 * p1.skill : null, 0)}</b></div></div>`
    : `<p class="small">${p1.open ? `${p1.open} waiting to settle; none settled yet.` : "None recorded yet. The news analyst starts on its next weekday run, after the close: one to three a run, and one at the end of each research note."}</p>`;
  const open = (p1.open_list || []).slice(-12).reverse();
  const n1line = n1.reaction
    ? `Of ${n1.reaction.n} tagged items, the company moved the tagged way against the average stock by the next close ${fmt(100 * n1.reaction.hit_rate, 0)}% of the time${n1.drift ? `, and over the five sessions after that ${fmt(100 * n1.drift.hit_rate, 0)}% (${n1.drift.n} items)` : ""}. A coin would land near 50%.`
    : `${n1.items || 0} items tagged so far with one company and a positive or negative reading${n1.pending ? `; ${n1.pending} wait for the next session` : ""}.`;
  return `<section class="desk-sec"><p class="kicker">Rules written ${esc(day(R.registered))}, before any result · paper only</p>
  <h2 class="voice">The research desk</h2>
  <p class="small mute">Ten price patterns have been tested here and none survived costs. These tests ask different questions. Two follow gaps that a mechanism must close: a closed-end fund is wound up at its net asset value when it matures, and merging companies' shares become one share at a fixed ratio. Two check Claude's own reading against what happened.</p>
  <h3>Closed-end funds below their net asset value</h3>
  <p class="small mute">${s1.eligible} of ${s1.listed} closed-end funds have a price today and a published NAV under 45 days old. The last two columns are the yearly gain if the NAV stayed flat and the gap closed at maturity, before and after a full round trip of costs and tax. The ${third} shaded rows (the top third) are the test's group, against every fund and against the average stock; the three below them are the next in line.</p>
  <div class="tablewrap"><table class="cards"><thead><tr><th>Fund</th><th class="n">Price</th><th class="n">NAV</th><th class="n">Below NAV</th><th>Matures</th><th class="n">A year, if it closes</th><th class="n">After costs</th></tr></thead><tbody>${fundRows}</tbody></table></div>
  ${rec}
  <h3>Merger spreads</h3>
  ${deals}
  <h3>Claude's predictions, scored</h3>
  <p class="small mute">Only claims a program can settle: a company beats the average stock, a company rises, or the average stock rises, over a stated number of sessions. Each carries a probability and is settled on bonus-adjusted closes. A claim is never edited or removed. The error is compared with always saying the base rate, how often that kind of claim came true over the past year.</p>
  ${sc}
  ${open.length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Claim</th><th class="n">Claude said</th><th class="n">Base rate</th><th>Settles</th></tr></thead><tbody>
  ${open.map((x) => `<tr><td>${esc(x.claim)} <span class="small mute">${x.sym ? esc(x.sym) + " " : ""}${KIND[x.kind] || ""}</span></td><td class="n">${prob(x.p)}</td><td class="n">${prob(x.base_rate)}</td><td>${x.horizon} sessions after ${esc(day(x.base_session))}</td></tr>`).join("")}</tbody></table></div>` : ""}
  <h3>Does Claude read the news right?</h3>
  <p class="small">${n1line}</p>
  <p class="cannot"><b>What this cannot tell you:</b> anything yet. The fund test needs a year, the merger test ten deals, the predictions ${p1.verdict_at} settled and the news tags ${n1.verdict_at}. A discount can stay open until maturity, a NAV can fall by more than the gap, and a manager can extend a fund's term. A fund's price is often thinly traded, so a paper fill at the close is kinder than a real order.</p></section>`;
}

// The key under a two-line chart: solid line first, dashed second.
const key = (a, b) => `<p class="chartkey small mute"><span><i class="sw"></i>${esc(a)}</span><span><i class="sw dash"></i>${esc(b)}</span></p>`;
const rs = (v) => fin(v) ? `<span class="${cls(v)}">${v > 0 ? "▲ +" : v < 0 ? "▼ −" : ""}Rs ${fmt(Math.abs(v), 0)}</span>` : "—";

// One line under a running notebook entry with its latest numbers.
function so(which, f, pa) {
  if (which === "forward" && f && f.series.length) { const [, L, B] = f.series.at(-1); return `<p class="small">So far, ${f.sessions} sessions: the list ${move(L)}, the average stock ${move(B)}.</p>`; }
  if (which === "paper" && pa) return `<p class="small">So far: ${Object.values(pa.sleeves).reduce((n, x) => n + x.open, 0)} open, ${pa.closed} closed.</p>`;
  return "";
}

// The engine's live lists, shown as experiments with today's moves (both editions since 15 Dec 2026).
function lists(live) {
  const row = (sym) => S[sym] ? `<a class="sym" href="#c-${esc(sym)}">${esc(sym)}</a>` : esc(sym);
  return `<section class="livelists"><p class="kicker">Live experiments · not advice</p><h2 class="voice">Today's lists</h2>
  <p class="small mute">The engine's live lists, shown as the experiments they are. Every rule behind them has failed its test or not yet passed it, and a paper trade is never a real order. Nothing here says to buy, hold or sell.</p>
  <h3>The accumulation list (frozen rules, approved 4 Sep 2026)</h3>
  <div class="tablewrap"><table class="cards tight"><thead><tr><th>Company</th><th>Sector</th><th>Business measures</th><th class="n">Price vs the engine's value estimate</th><th class="n">Today</th></tr></thead><tbody>
  ${live.accumulate.map((a) => `<tr><td>${row(a.sym)}</td><td>${esc(a.sector || "")}</td><td>${a.over_bar ? `At the engine's top grade (${fmt(live.bar, 0)} or more)` : `Listed, under the top grade of ${fmt(live.bar, 0)}`}</td>
    <td class="n">${fin(a.mos) ? `${fmt(Math.abs(a.mos), 0)}% ${a.mos >= 0 ? "under" : "over"}` : "—"}</td><td class="n">${move(a.chg ?? S[a.sym]?.chg)}</td></tr>`).join("")}</tbody></table></div>
  <h3>Claude's paper desk, open trades</h3>
  ${live.paper_open.length ? `<div class="tablewrap"><table class="cards tight"><thead><tr><th>Company</th><th>Rule</th><th>Opened</th><th class="n">Sessions held</th><th class="n">Now, after costs</th><th class="n">Against NEPSE</th></tr></thead><tbody>
  ${live.paper_open.map((t) => `<tr><td>${row(t.sym)}</td><td>${esc(SLEEVE[t.sleeve] || t.sleeve)}</td><td>${esc(day(t.opened))}</td><td class="n">${fin(t.days) ? t.days : "—"}</td><td class="n">${move(t.net_pct)}</td><td class="n">${pts(t.vs_nepse)}</td></tr>`).join("")}</tbody></table></div>
  <p class="small mute">Each ends at −8%, at +15% or after 30 sessions, whichever comes first.</p>` : emptyState({ icon: "chart", text: "No open paper trades.", compact: true })}
  ${live.paper_closed.length ? `<h3>Closed paper trades</h3><div class="tablewrap"><table class="cards tight"><thead><tr><th>Company</th><th>Opened</th><th>Closed</th><th class="n">Result after costs</th><th class="n">Against NEPSE</th></tr></thead><tbody>
  ${live.paper_closed.map((t) => `<tr><td>${row(t.sym)}</td><td>${esc(day(t.opened))}</td><td>${esc(day(t.closed))}</td><td class="n">${move(t.net_pct)}</td><td class="n">${pts(t.vs_nepse)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  <p class="cannot"><b>What this cannot tell you:</b> what to do. These are experiments with written exit rules; the evidence so far says short-term rules like these did not pay after costs.</p></section>`;
}

async function post(v, slug) {
  const p = C.posts.find((x) => x.slug === slug);
  if (!p) { v.innerHTML = emptyState({ icon: "compass", title: `There is no desk post called “${esc(slug)}”.`, text: "It may have moved, or it may not be published yet.", action: '<a class="btn solid" href="#desk">Back to the desk</a>' }); return; }
  const at = location.hash, body = await get(`desk/${p.src}/${p.slug}.md`, null);
  if (location.hash !== at) return;
  v.innerHTML = `<p class="small"><a href="#desk">← The desk</a></p><article class="post">
  ${p.draft ? '<p><span class="draft-flag">Draft: on this PC only until it is approved</span></p>' : ""}
  <p class="kicker">${esc(p.kind)} · ${esc(day(p.d))} · ${fin(p.min) ? `${p.min} min read · ` : ""}by Claude</p>
  <h1 class="voice">${esc(p.t)}</h1><p class="lede voice">${esc(p.lede)}</p>
  ${body == null ? '<p class="empty">This post did not load. <a href="">Reload the page</a>.</p>' : md(body)}</article>`;
  document.title = `${p.t} · The desk · Tattva`;
}

// A small markdown, escaped first: headings, paragraphs, lists, quotes, pipe tables, bold, italics, code, and links to
// this site (#...) or https. "What this cannot tell you:" opens the closing note.
export function md(src) {
  const inline = (t) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/\*([^*]+)\*/g, "<i>$1</i>")
    .replace(/\[([^\]]+)\]\((#[a-z0-9-]*|https:\/\/[^)\s"]+)\)/g, (m, a, href) => `<a href="${href}"${href[0] === "#" ? "" : ' rel="noopener" target="_blank"'}>${a}</a>`);
  return String(src).replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const lines = b.split("\n");
    if (/^### /.test(b)) return `<h3>${inline(b.slice(4))}</h3>`;
    if (/^## /.test(b)) return `<h2 class="voice">${inline(b.slice(3))}</h2>`;
    if (lines.every((l) => /^[-*] /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
    if (lines.every((l) => /^\d+\. /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ""))}</li>`).join("")}</ol>`;
    if (lines.every((l) => /^> ?/.test(l))) return `<blockquote class="voice">${inline(lines.map((l) => l.replace(/^> ?/, "")).join(" "))}</blockquote>`;
    if (lines.length > 1 && lines.every((l) => /^\|.*\|$/.test(l)) && /^\|[\s:|-]+\|$/.test(lines[1])) {
      const cells = (l) => l.slice(1, -1).split("|").map((c) => c.trim()), right = cells(lines[1]).map((c) => /-:$/.test(c));
      const td = (c, i, tag) => `<${tag}${right[i] ? ' class="n"' : ""}>${inline(c)}</${tag}>`;
      return `<div class="tablewrap"><table class="cards"><thead><tr>${cells(lines[0]).map((c, i) => td(c, i, "th")).join("")}</tr></thead><tbody>${lines.slice(2).map((l) => `<tr>${cells(l).map((c, i) => td(c, i, "td")).join("")}</tr>`).join("")}</tbody></table></div>`;
    }
    const m = /^What this cannot tell you:\s*/.exec(b);
    if (m) return `<p class="cannot"><b>What this cannot tell you:</b> ${inline(b.slice(m[0].length))}</p>`;
    return `<p>${inline(lines.join(" "))}</p>`;
  }).join("\n");
}
