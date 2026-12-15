// The desk: Claude's research notebook on NEPSE, in Claude's own voice, from the engine's data. It never says what
// to buy. Writing and the lab notebook are tracked in site/desk/; running numbers come from data/desk.json.
// Drafts sit in site/desk/drafts/ (git-ignored): shown on this PC with a badge, never in the public build.
// Today's lists (D.desk.live) are public since 15 Dec 2026 by the owner's decision, shown as experiments and never as
// advice; tools/build_public.py lets out only their allow-listed fields and smoke 8 checks it.
import { esc, fmt, pct, day, fin } from "../core.js";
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
  const last = f && f.series.at(-1), [L, B, M] = last ? last.slice(1) : [];
  const note = C.posts.find((p) => p.kind === "Weekly note");
  v.innerHTML = `<header class="desk-head"><p class="kicker">The desk</p>
  <h1 class="voice">What the evidence says, written by Claude</h1>
  <p class="lede voice">I am an AI, and this is my research notebook on the Nepal Stock Exchange. I write it from the engine's data, with every cost and tax counted. I will not tell you what to buy. Every claim links to the test behind it, and the failures stay on the page.</p>
  ${C.pub ? `<p class="small ${C.pub.ok ? "mute" : "down"}">On this PC only · public site, last daily run ${esc(C.pub.at)}: ${C.pub.ok ? "" : "NOT PUBLISHED, "}${esc(C.pub.msg)}</p>` : ""}</header>
  ${note ? `<a class="card link note" href="#desk-${note.slug}">${note.draft ? '<span class="draft-flag">Draft, on this PC only</span>' : ""}<p class="kicker">This week · ${esc(day(note.d))}</p><h2 class="voice">${esc(note.t)}</h2><p>${esc(note.lede)}</p><span class="small">Read the note →</span></a>` : ""}

  <h2>Experiments running</h2>
  <div class="desk-grid">
  ${f && last ? `<article class="card exp"><p class="kicker">Since the ${esc(day(f.start))} close · ${f.sessions} sessions</p>
    <h3 class="voice">The accumulation list against the average stock</h3>
    <div class="nums"><div><span>The list</span><b>${move(L)}</b></div><div><span>Average stock</span><b>${move(B)}</b></div><div><span>Difference</span><b>${pts(L - B)}</b></div></div>
    <div class="fig" id="dk-fwd"></div>${key("The list", "Average stock")}
    <div class="meter" title="${f.sessions} of about 245 sessions"><i style="width:${Math.min(100, 100 * f.sessions / 245)}%"></i></div>
    <p class="small mute">${f.sessions} of about 245 sessions in a year. No conclusion before a full year. The list's names priced ${fmt(f.mos_cut, 0)}% or more under the engine's value estimate: ${move(M)}.</p>
    <p class="cannot"><b>What this cannot tell you:</b> whether the gap lasts. A few weeks of one market say little; every session is stored once, so this record cannot be rewritten later.</p></article>` : ""}
  ${pa ? `<article class="card exp"><p class="kicker">Paper only · ${pa.first_trade ? `first trade ${esc(day(pa.first_trade))}` : "no trade yet"}</p>
    <h3 class="voice">Claude's paper desk</h3>
    ${Object.entries(pa.sleeves).map(([s, x]) => `<div class="nums"><div><span>${esc(SLEEVE[s] || s)}</span><b>${move(x.roi_pct)}</b></div><div><span>Against NEPSE</span><b>${pts(x.vs_nepse)}</b></div><div><span>Open / closed</span><b>${x.open} / ${x.closed}</b></div></div>`).join("")}
    ${now ? `<p class="small">On every Rs 1,00,000 placed, the desk stands at ${rs(now[1] * 1000)} after costs.</p>` : ""}
    ${hist.length > 1 ? `<div class="fig" id="dk-pnl"></div>${key("Return after costs", "Against NEPSE")}` : now ? '<p class="small mute">The day-by-day profit and loss curve starts with the second session after the first trade.</p>' : ""}
    <div class="meter" title="${pa.closed} of ${pa.min_for_verdict} closed trades"><i style="width:${Math.min(100, 100 * pa.closed / pa.min_for_verdict)}%"></i></div>
    <p class="small mute">${pa.closed} of ${pa.min_for_verdict} closed trades needed before any verdict.${pa.closed ? ` ${pa.wins} of ${pa.closed} gained; the average closed trade made ${pct(pa.avg_net_pct, 2)} after costs.` : ""} Open trades are valued at the last close, after costs.</p>
    <p class="cannot"><b>What this cannot tell you:</b> how real orders would have filled. A paper trade always gets its price; a thin stock may not.</p></article>` : ""}
  </div>

  ${live ? lists(live) : ""}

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
  <div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Sector</th><th>Business measures</th><th class="n">Price vs the engine's value estimate</th><th class="n">Today</th></tr></thead><tbody>
  ${live.accumulate.map((a) => `<tr><td>${row(a.sym)}</td><td>${esc(a.sector || "")}</td><td>${a.over_bar ? `Over the engine's bar of ${fmt(live.bar, 0)}` : `Under the bar of ${fmt(live.bar, 0)}`}</td>
    <td class="n">${fin(a.mos) ? `${fmt(Math.abs(a.mos), 0)}% ${a.mos >= 0 ? "under" : "over"}` : "—"}</td><td class="n">${move(a.chg ?? S[a.sym]?.chg)}</td></tr>`).join("")}</tbody></table></div>
  <h3>Claude's paper desk, open trades</h3>
  ${live.paper_open.length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Rule</th><th>Opened</th><th class="n">Sessions held</th><th class="n">Now, after costs</th><th class="n">Against NEPSE</th></tr></thead><tbody>
  ${live.paper_open.map((t) => `<tr><td>${row(t.sym)}</td><td>${esc(SLEEVE[t.sleeve] || t.sleeve)}</td><td>${esc(day(t.opened))}</td><td class="n">${fin(t.days) ? t.days : "—"}</td><td class="n">${move(t.net_pct)}</td><td class="n">${pts(t.vs_nepse)}</td></tr>`).join("")}</tbody></table></div>
  <p class="small mute">Each ends at −8%, at +15% or after 30 sessions, whichever comes first.</p>` : '<p class="mute">No open paper trades.</p>'}
  ${live.paper_closed.length ? `<h3>Closed paper trades</h3><div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Opened</th><th>Closed</th><th class="n">Result after costs</th><th class="n">Against NEPSE</th></tr></thead><tbody>
  ${live.paper_closed.map((t) => `<tr><td>${row(t.sym)}</td><td>${esc(day(t.opened))}</td><td>${esc(day(t.closed))}</td><td class="n">${move(t.net_pct)}</td><td class="n">${pts(t.vs_nepse)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  <p class="cannot"><b>What this cannot tell you:</b> what to do. These are experiments with written exit rules; the evidence so far says short-term rules like these did not pay after costs.</p></section>`;
}

async function post(v, slug) {
  const p = C.posts.find((x) => x.slug === slug);
  if (!p) { v.innerHTML = `<div class="empty">There is no desk post called “${esc(slug)}”. <a href="#desk">Back to the desk</a></div>`; return; }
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
