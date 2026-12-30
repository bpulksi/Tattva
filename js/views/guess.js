// Guess first: five questions with a number for an answer. The reader guesses, then sees what the record says and
// which write-up it comes from. `seen` is the same fact in the words of that write-up: smoke 7c checks it is there.
import { $, fmt, rs, oftenCost } from "../core.js";
import { D } from "../data.js";

const ran = () => (D.strategies || []).filter((x) => /\d/.test(String(x.ret ?? ""))).length;
const QS = () => [
  { q: "You have money for shares today. You wait until the price falls below its 50-day average, and buy then. Out of 100 tries, how often did waiting get you a lower price?",
    max: 100, step: 1, truth: 27, near: 10, show: (x) => `${x} of 100`, seen: "<b>27%</b>", art: "dip",
    why: "Ten years, 210 companies. Prices often rose while people waited. On average, waiting cost 0.44% more than buying on the day." },
  { q: "Share prices were very high in 2020 and 2021. Take each company's highest price then, and its lowest price after that, up to June 2024. Put the falls in a line. How big was the one in the middle?",
    max: 100, step: 1, truth: 62.5, near: 10, show: (x) => `${fmt(x, x % 1 ? 1 : 0)}%`, seen: "<b>62.5%</b>", art: "hangover",
    why: "Rs 1,00,000 put in at that top was worth Rs 37,500 at the bottom. All companies together fell 44.7%: less, because they did not all reach the bottom at the same time." },
  { q: "ROE is the profit a company makes on its owners' money. Take the companies with the highest ROE and those with the lowest. In 8 yearly tests, how many times did the highest group do better over the next year?",
    max: 8, step: 1, truth: 2, near: 1, show: (x) => `${x} of 8`, seen: "2 of 8</td><td>Not shown: high ROE", art: "factors",
    why: "A good company is not always a good buy: everyone can see a high ROE, and the price may already include it." },
  { q: "You have Rs 2,00,000 in 5 companies. Every month you sell them all and buy 5 others. What do you pay in fees in one year?",
    max: 50000, step: 1000, truth: Math.round(oftenCost(200000, 5, 12)), near: 4000, show: (x) => rs(x), href: "#money-costs", link: "Work out your own order",
    why: "That is about a tenth of the money, before any tax, whether prices rise or fall. Keeping the shares for a year instead costs a twelfth of that." },
  { q: `${ran()} trading strategies were run on NEPSE's past prices, with every fee and tax. How many passed?`,
    max: ran(), step: 1, truth: 0, near: 0, show: (x) => `${x} of ${ran()}`, seen: "None passed", art: "ten",
    why: "Most of them lost money. The few that gained made less than simply holding shares." },
];

export function renderGuess(el) {
  const qs = QS(), close = [];
  el.innerHTML = `<h1>Guess first, then see the record</h1>
  <p class="lede">Five questions about NEPSE. Move the slider to your guess. Nothing is stored, and nobody sees your answers.</p><div id="g-box" class="form guess"></div>`;
  const box = $("#g-box");
  const ask = (i) => {
    const x = qs[i], mid = Math.round(x.max / 2 / x.step) * x.step;
    box.innerHTML = `<p class="small mute">Question ${i + 1} of ${qs.length}</p><h2 id="g-q" tabindex="-1">${x.q}</h2>
      <p class="guess-big" aria-hidden="true">${x.show(mid)}</p>
      <input id="g-in" type="range" min="0" max="${x.max}" step="${x.step}" value="${mid}" aria-labelledby="g-q" aria-valuetext="${x.show(mid)}">
      <button type="button" class="solid" id="g-go">See the answer</button><div id="g-out" role="status"></div>`;
    const inp = $("#g-in");
    inp.oninput = () => { box.querySelector(".guess-big").textContent = x.show(+inp.value); inp.setAttribute("aria-valuetext", x.show(+inp.value)); };
    $("#g-go").onclick = () => {
      const g = +inp.value, ok = Math.abs(g - x.truth) <= x.near; close.push(ok);
      inp.disabled = true; $("#g-go").remove();
      $("#g-out").innerHTML = `<div class="guess-bar" aria-hidden="true"><i class="you" style="left:${100 * g / x.max}%"></i><i style="left:${100 * x.truth / x.max}%"></i></div>
        <p>You guessed <b>${x.show(g)}</b>. The record says <b>${x.show(x.truth)}</b>.${ok ? " Close." : ""}</p><p>${x.why}</p>
        <p class="small"><a href="${x.href || "#learn-research-" + x.art}">${x.link || "How it was tested"} →</a></p>
        <button type="button" class="solid" id="g-next">${i + 1 < qs.length ? "Next question" : "Finish"}</button>`;
      $("#g-next").onclick = () => (i + 1 < qs.length ? ask(i + 1) : end());
      $("#g-next").focus({ preventScroll: true });   // the pressed button is gone: a keyboard reader goes on from here
    };
    if (i) $("#g-q").focus();
  };
  const end = () => {
    box.innerHTML = `<h2 id="g-q" tabindex="-1">You were close on ${close.filter(Boolean).length} of ${qs.length}</h2>
      <p>What the five have in common: ideas that sound clever often did not pay here, and fees were paid every time.</p>
      <p>Next: <a href="#learn">what to do before you start</a>, or <a href="#money-tip">check a tip somebody sent you</a>.</p>
      <p class="cannot"><b>What this cannot tell you:</b> what happens next. These are the past results of one small market, and none of them says which share to buy.</p>
      <button type="button" id="g-again">Start again</button>`;
    $("#g-again").onclick = () => { close.length = 0; ask(0); $("#g-q").focus(); };
    $("#g-q").focus();
  };
  ask(0);
}
