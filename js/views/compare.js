// Compare: two to four companies on the same measures, grouped by the question each answers.
// The address holds the list (#compare-NABIL,SANIMA) so a comparison can be bookmarked or shared.
import { $, esc, fin, downloadCSV } from "../core.js";
import { D, S } from "../data.js";
import { FIELDS, GROUPS } from "../fields.js";
import { cell, head } from "./find.js";

const MAX = 4;
export function renderCompare(v, list) {
  const syms = [...new Set(list.split(",").map((x) => x.trim().toUpperCase()).filter((x) => S[x]))].slice(0, MAX);
  const lender = syms.some((x) => fin(S[x].npl) || fin(S[x].car));
  const go = (l) => { location.hash = "compare-" + l.join(","); };
  v.innerHTML = `<h1>Compare companies</h1>
  <p class="lede">The same measures, side by side. A difference here is a question to take to the annual report, not an answer.</p>
  <div class="row">${syms.map((x) => `<button type="button" class="chip on" data-rm="${esc(x)}" aria-label="Remove ${esc(x)}">${esc(x)} <span aria-hidden="true">×</span></button>`).join("")}
    ${syms.length >= 2 ? `<button type="button" id="cmp-csv">Download CSV</button>` : ""}
    ${syms.length < MAX ? `<input id="cmp-add" list="qlist" aria-label="Add a company to compare" placeholder="Add a company…" style="width:180px">` : ""}</div>
  ${syms.length < 2 ? `<div class="empty">Add ${syms.length ? "one more company" : "two companies"} to compare. Start from a company page, or type a symbol above.</div>` :
  `<div class="tablewrap sticky"><table class="cmp"><thead><tr><th scope="col">Measure</th>${syms.map((x) => `<th scope="col" class="n"><a href="#c-${esc(x)}">${esc(x)}</a><span class="nm">${esc(S[x].sector)}</span></th>`).join("")}</tr></thead>
  ${GROUPS.filter((g) => g !== "Lenders only" || lender).map((g) => `<tbody><tr class="grp"><th scope="rowgroup" colspan="${syms.length + 1}">${esc(g)}</th></tr>
    ${FIELDS.filter((f) => f.g === g).map((f) => `<tr><th scope="row" title="${esc(f.def)}">${esc(head(f.k))}</th>${syms.map((x) => cell(S[x], f.k)).join("")}</tr>`).join("")}</tbody>`).join("")}
  </table></div>
  <p class="cannot"><b>What this cannot tell you:</b> which one to own. Companies in different sectors earn in different ways, so a bank's P/E and a hydropower company's P/E do not mean the same thing. Hover a measure for its definition.</p>`}`;
  v.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => go(syms.filter((x) => x !== b.dataset.rm))));
  const csvb = $("#cmp-csv");
  if (csvb) csvb.onclick = () => downloadCSV(`tattva-${D.meta.session}-compare-${syms.join("-")}.csv`, [
    [`Tattva: prices to ${D.meta.session}. Arithmetic only, not advice.`], ["Measure", ...syms],
    ...FIELDS.filter((f) => f.g !== "Lenders only" || lender).map((f) => [f.l, ...syms.map((x) => S[x][f.k])])]);
  const add = $("#cmp-add");
  if (add) add.onchange = () => { const x = add.value.trim().toUpperCase(); if (S[x] && !syms.includes(x)) go([...syms, x]); else add.value = ""; };
}
