// Today: where the reader stands, and the one next step. The home page.
import { esc, fmt, pct, cls, rs, store, today, daysSince, day } from "../core.js";
import { D, S } from "../data.js";
import { cfg, active, matches } from "../screen.js";
import { plan, notes, holdingsAll, metConds } from "./money.js";
const mv = (v, d = 2) => `<span class="${cls(v)}">${pct(v, d)}</span>`;

// The journey, in order. Each step is done or not, from what the reader has saved in this browser.
export function journey() {
  const p = plan(), tested = store.get("tattva.v1.trials", []).length > 0;
  return [
    { id: "plan", t: "Set your plan", d: "Monthly amount, emergency fund, how much is for trading.", done: !!p.monthly, go: "#money" },
    { id: "rules", t: "Write your rules", d: "What a company must show before you consider it.", done: active().length > 0, go: "#find" },
    { id: "test", t: "Test them on past years", d: "Did the rules beat random picks after costs?", done: tested && active().length > 0, go: "#test" },
    { id: "sheet", t: "Fill a sheet before each buy", d: "Why, what would prove you wrong, the most you would lose.", done: Object.keys(notes()).length > 0, go: "#money-sheet" },
    { id: "review", t: "Review once a month", d: "Your choices against the average stock, after every cost.", done: store.get("tattva.v2.reviewed", "") >= today.slice(0, 7), go: "#money-review" },
  ];
}

const WELCOME = [
  ["What Tattva is", "A planner, a screener and a research desk for the Nepal Stock Exchange. You write your own rules for choosing companies; Tattva does the arithmetic, the history and the costs, and tests your rules on past years."],
  ["What it will not do", "Tattva will not tell you what to buy or sell, give price targets or run tip groups. Ten years of NEPSE data say short-term trading lost money after costs, and no single number picked next year's winners. It shows you that evidence instead."],
  ["Your first step", "Set a plan: how much you can invest each month, whether your emergency fund is in place, and how much (if any) is for trading. It takes two minutes and stays in this browser."],
];
function welcome(v) {
  let i = 0;
  const host = v.querySelector("#welcome");
  const draw = () => {
    const [t, d] = WELCOME[i], last = i === WELCOME.length - 1;
    host.innerHTML = `<div class="welcome" role="dialog" aria-label="Welcome"><p class="small mute">${i + 1} of ${WELCOME.length}</p><h2>${esc(t)}</h2><p>${esc(d)}</p>
      <div class="row">${last ? '<a class="btn solid" href="#money" data-wdone>Set my plan</a>' : '<button type="button" class="solid" data-wnext>Next</button>'}<button type="button" data-wdone>Skip</button></div></div>`;
  };
  host.onclick = (e) => {
    if (e.target.closest("[data-wnext]")) { i++; draw(); }
    else if (e.target.closest("[data-wdone]")) { store.set("tattva.v2.welcomed", today); host.innerHTML = ""; }
  };
  draw();
}

// What changed in the reader's matches since the last trading day they saw. Compared only when the rules are the
// same as then, so a difference comes from new data, not from the reader's own edits.
function changes() {
  if (!active().length) return null;
  const key = JSON.stringify([cfg.sectors, active(), cfg.liquid]), picks = matches().map((s) => s.sym).sort();
  const was = store.get("tattva.v2.seen", null), session = D.meta.session;
  if (!was || was.key !== key) { store.set("tattva.v2.seen", { key, session, picks }); return null; }
  let prev = was.prev;
  if (was.session !== session) { prev = { session: was.session, picks: was.picks }; store.set("tattva.v2.seen", { key, session, picks, prev }); }
  if (!prev) return null;
  const old = new Set(prev.picks), now = new Set(picks);
  return { since: prev.session, gained: picks.filter((x) => !old.has(x)), lost: prev.picks.filter((x) => !now.has(x)) };
}

export function renderToday(v) {
  const steps = journey(), next = steps.find((s) => !s.done), p = plan(), m = D.market;
  const hold = holdingsAll(), value = hold.reduce((a, h) => a + (h.value || 0), 0);
  const nm = active().length ? matches().length : null;
  const nearLong = hold.filter((h) => h.toLong > 0 && h.toLong <= 30);
  const mine = new Set([...hold.map((h) => h.sym), ...store.get("tattva.v1.watch", [])]);
  const events = (m.calendar || []).filter((e) => e.date >= today && mine.has(e.sym)).slice(0, 6);
  const due = Object.entries(notes()).filter(([, n]) => n.review && n.review <= today);
  const met = Object.entries(notes()).map(([sym, n]) => [sym, metConds(sym, n)]).filter(([, m]) => m.length);
  // Entries live only in this browser: nudge a backup once there is something to lose and none in 30 days.
  const typed = Object.keys(notes()).length + store.get("tattva.v1.trades", []).length + store.get("tattva.v1.portfolios", []).reduce((n, pf) => n + ((pf && pf.h) || []).length, 0);
  const last = store.get("tattva.v2.backedup", ""), backup = typed >= 3 && (!last || daysSince(last) > 30);
  const ch = changes();
  const head = next ? `Your next step: ${next.t.toLowerCase()}` : "Your plan is set. Here is what changed.";
  const desk = D.desk || {}, fwd = desk.forward, flast = fwd?.series?.at(-1), psl = desk.paper?.sleeves ? Object.values(desk.paper.sleeves)[0] : null;

  v.innerHTML = `<div id="welcome"></div>
  <section class="hero">
    <div class="hero-copy">
      <p class="kicker">NEPSE · evidence first</p>
      <h1>${esc(head)}</h1>
      <p class="lede">Tattva is a planner, a screener and a research desk for NEPSE. It never tells you what to buy: you write the rules, it does the arithmetic, the history and the costs.</p>
      ${next ? `<a class="next" href="${next.go}"><span class="k">Next</span><b>${esc(next.t)}</b><span>${esc(next.d)}</span><span class="go">Start →</span></a>` : ""}
      <p class="hero-link"><a href="#lab"><span class="hero-link-tag">New</span> Quant &amp; AI Lab: how quant and deep-learning models are tested on NEPSE →</a></p>
    </div>
    <div class="hero-visual" aria-hidden="true">
      <svg viewBox="0 0 480 360" role="presentation">
        <defs><linearGradient id="hero-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hot)" stop-opacity=".22"/><stop offset="1" stop-color="var(--hot)" stop-opacity="0"/></linearGradient></defs>
        <circle cx="260" cy="168" r="132" fill="none" stroke="var(--line)"/>
        <circle cx="260" cy="168" r="84" fill="none" stroke="var(--line)"/>
        <circle cx="260" cy="168" r="36" fill="none" stroke="var(--line)"/>
        <path d="M18 286 96 226l58 30 66-78 66 56 66-74 92 50" fill="none" stroke="var(--line-strong)" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M18 308C106 294 154 214 238 206s148-58 226-118v242H18Z" fill="url(#hero-area)"/>
        <path d="M18 308C106 294 154 214 238 206s148-58 226-118" fill="none" stroke="var(--hot)" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="464" cy="88" r="5" fill="var(--hot)"/>
        <circle cx="464" cy="88" r="11" fill="none" stroke="var(--hot)" stroke-opacity=".35"/>
      </svg>
      <p class="hero-caption"><span class="dot" aria-hidden="true"></span>Arithmetic, history and costs</p>
    </div>
  </section>
  ${flast || psl ? `<a class="book-band" href="#book">
    <div class="book-band-copy">
      <p class="kicker">Research book</p>
      <h2 class="voice">The accumulation list and paper trades, in the open</h2>
      <p>See how the engine researches its long-term accumulation list, what it has done since the ${esc(day(fwd.start))} close, and every open paper trade with its rules and record.</p>
      <span class="btn solid">Open the research book →</span>
    </div>
    <div class="book-band-stats">
      ${flast ? `<div><span>Accumulation list since ${esc(day(fwd.start))}</span><b>${mv(flast[1])}</b></div><div><span>Average stock</span><b>${mv(flast[2])}</b></div>` : ""}
      ${psl ? `<div><span>Paper desk, after costs</span><b>${mv(psl.roi_pct)}</b></div>` : ""}
    </div>
  </a>` : ""}
  <div class="path-head"><h2>Your path</h2><span class="small mute">Five steps. Your progress stays in this browser.</span></div>
  <ol class="journey">${steps.map((s, i) => `<li class="${s.done ? "done" : s === next ? "now" : ""}"><a href="${s.go}"><i>${s.done ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>' : i + 1}</i><b>${esc(s.t)}</b><span>${esc(s.d)}</span></a></li>`).join("")}</ol>

  <a class="lab-band" href="#lab">
    <div class="lab-band-copy">
      <p class="kicker">Quant &amp; AI Lab</p>
      <h2 class="voice">Can a model beat the average stock?</h2>
      <p>Learn how a quant or deep-learning model must be tested on NEPSE: walk-forward years, costs and tax, random portfolios and the luck test. Then run the overfitting lab yourself.</p>
      <span class="btn solid">Enter the Lab →</span>
    </div>
    <div class="lab-band-art" aria-hidden="true"><svg viewBox="0 0 340 240" role="presentation">
      <g stroke="var(--line-strong)" stroke-width="1.5"><path d="M70 60 170 40M70 120 170 40M70 180 170 40M70 60 170 120M70 120 170 120M70 180 170 120M70 60 170 200M70 120 170 200M70 180 170 200M170 40 270 80M170 120 270 80M170 200 270 80M170 40 270 160M170 120 270 160M170 200 270 160"/></g>
      <g fill="var(--panel)" stroke="var(--hot)" stroke-width="2"><circle cx="70" cy="60" r="9"/><circle cx="70" cy="120" r="9"/><circle cx="70" cy="180" r="9"/><circle cx="170" cy="40" r="9"/><circle cx="170" cy="120" r="9"/><circle cx="170" cy="200" r="9"/><circle cx="270" cy="80" r="10"/><circle cx="270" cy="160" r="10"/></g>
    </svg></div>
  </a>

  ${ch ? `<h2>Since prices of ${esc(day(ch.since))}</h2><p>${ch.gained.length || ch.lost.length
    ? `${ch.gained.length ? `Now passing your rules: ${ch.gained.map((x) => `<a href="#c-${esc(x)}">${esc(x)}</a>`).join(", ")}. ` : ""}${ch.lost.length ? `No longer passing: ${ch.lost.map((x) => `<a href="#c-${esc(x)}">${esc(x)}</a>`).join(", ")}.` : ""}`
    : "The same companies pass your rules."} <span class="small mute">A company crosses a line when its price or its accounts move; that alone says nothing about whether to act.</span></p>` : ""}
  ${met.length || due.length || nearLong.length || events.length || backup ? `<h2>Needs your attention</h2><ul class="alerts">
    ${met.map(([sym, m]) => `<li><b>${esc(sym)}</b>: a condition you wrote before buying is met: ${m.map(esc).join("; ")}. Re-read your sheet; the decision is yours. <a href="#money-sheet">Open the sheet</a></li>`).join("")}
    ${due.map(([sym, n]) => `<li><b>${esc(sym)}</b>: your review date (${esc(day(n.review))}) has come. Re-read why you bought it and what would prove you wrong. <a href="#money-sheet">Open the sheet</a></li>`).join("")}
    ${nearLong.map((h) => `<li><b>${esc(h.sym)}</b>: in ${h.toLong} days gains tax on it drops to the long-term rate${h.save ? `, about ${rs(h.save)} less at today's price` : ""}.</li>`).join("")}
    ${backup ? `<li>Your ${typed} entries are kept only in this browser${last ? `; the last backup was ${esc(day(last))}` : " and have never been backed up"}. <a href="#money-backup">Download a backup</a></li>` : ""}
    ${events.map((e) => `<li><b>${esc(e.sym)}</b>: ${esc(e.kind)} on ${esc(day(e.date))}${e.cash || e.bonus ? ` (${fmt(e.cash, 2)}% cash, ${fmt(e.bonus, 2)}% bonus)` : ""}.</li>`).join("")}</ul>` : ""}

  <div class="cards3 today-cards">
    <section class="card"><span class="card-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17.5 9 12l3.5 3L20 7"/><path d="M15.5 7H20v4.5"/></svg></span><h3>The market today</h3>
      <p class="big">${fmt(m.proxy_off, 1)}%</p><p class="small">An index of every company, counted equally, is this far below its one-year high. ▲ ${m.up} rose and ▼ ${m.down} fell on ${esc(day(m.session))}.</p>
      <a class="small" href="#learn-market">See ten years of it →</a></section>
    <section class="card"><span class="card-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--hot-soft)"/><circle cx="15" cy="12" r="2" fill="var(--hot-soft)"/><circle cx="8" cy="18" r="2" fill="var(--hot-soft)"/></svg></span><h3>Your rules</h3>
      ${nm == null ? `<p class="small">No rules yet. Start from a template and change it.</p><a class="btn" href="#find">Write rules</a>`
        : `<p class="big">${nm}</p><p class="small">companies pass your rules today.</p><a class="small" href="#find">See them →</a> · <a class="small" href="#test">Test on past years →</a>`}</section>
    <section class="card"><span class="card-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 17V8.5Z"/><path d="M15.5 12H21v3h-5.5a1.5 1.5 0 0 1 0-3Z"/></svg></span><h3>Your money</h3>
      ${p.monthly ? `<p class="big">${rs(p.monthly)}</p><p class="small">a month: ${rs(p.monthly * (1 - p.trade / 100))} to keep for years, ${rs(p.monthly * p.trade / 100)} to trade.${value ? ` Holdings worth ${rs(value)}.` : ""}</p><a class="small" href="#money">Open my money →</a>`
        : `<p class="small">Set how much you put in each month and how much of it is for trading.</p><a class="btn" href="#money">Set my plan</a>`}</section>
  </div>

  <h2>What ten years of NEPSE data say</h2>
  <div class="cards3">
    <a class="card link" href="#learn-myths"><h3>Short-term trading lost money</h3><p class="small">Nine strategies and fourteen signals, every cost charged: none beat simply holding.</p></a>
    <a class="card link" href="#learn-research-factors"><h3>No single number predicted winners</h3><p class="small">Ten screening measures tested over nine years, after costs: none passed a pre-set bar.</p></a>
    <a class="card link" href="#learn"><h3>Before you start</h3><p class="small">Emergency fund first, never borrow to buy, and what a realistic year looks like.</p></a>
  </div>`;
  if (!store.get("tattva.v2.welcomed", "")) welcome(v);
}
