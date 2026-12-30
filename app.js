"use strict";
/* The GO page loads go-data.js after data.js: same indices, other results. WORDS holds the words that differ between the two pages. */
const go = typeof GO === "object", T = go ? GO.traits : VERA.traits, I = go ? VERA.indices.filter(d => GO.indices[d.id]).map(d => ({ ...d, ...GO.indices[d.id] })) : VERA.indices;
const WORDS = go ? { trait: "process", traits: "processes", unit: "genes", Unit: "Genes", col: "Genes in the process", far: "Further out: more genes in the process than expected by chance", counted: "Genes", unitTip: "genes", tested: "Genes at these CpGs with a known GO process" }
  : { trait: "trait", traits: "traits", unit: "CpGs", Unit: "CpGs", col: "CpGs reported in all studies", far: "Further out: more CpGs reported for the trait than expected by chance", counted: "Reported CpGs", unitTip: "reported CpGs", tested: "Linked to at least one trait in the 769 studies" };
const N = T.length, byId = Object.fromEntries(I.map(d => [d.id, d]));
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = n => n.toLocaleString("en-US"), f1 = v => Math.round(v * 10) / 10;
const pv = p => p < 1e-6 ? "< .000001" : p > .995 ? "> .99" : "= " + (p >= .1 ? p.toFixed(2) : p >= .001 ? (p < .05 && p >= .0495 ? p.toFixed(4) : p.toFixed(3)) : p.toFixed(Math.ceil(-Math.log10(p)))).replace(/^0/, "");

/* Radius: centre = z of -3. Edge = z of 10 for traits, as in the figures of the paper; for GO processes the highest value of any epigenetic clock, because these results are weaker.
   Values beyond the edge are drawn on it, values below p = .95 at that level. */
const LOW = -1.645, HIGH = go ? Math.max(...I.filter(d => d.clock).flatMap(d => d.z)) : 10, rad = (z, R) => R * (Math.min(Math.max(z, LOW), HIGH) + 3) / (HIGH + 3);
const angle = i => 2 * Math.PI * i / N - Math.PI / 2;
const at = (cx, cy, r, i) => [f1(cx + r * Math.cos(angle(i))), f1(cy + r * Math.sin(angle(i)))];
const shape = (d, cx, cy, R) => d.z.map((z, i) => at(cx, cy, rad(z, R), i).join()).join(" ");

const mini = d => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="disk" cx="50" cy="50" r="${f1(rad(1.645, 46))}"/><circle class="edge" cx="50" cy="50" r="46"/><polygon class="area" points="${shape(d, 50, 50, 46)}"/></svg>`;

/* Every trait above chance (outside the dashed ring) is named beside the ring: n2 = enriched, n1 = p < .05 before correction, n0 = above chance only.
   On each side the names are moved apart until none overlap. */
function names(d, cx, cy, R, H) {
  const step = 18.5, out = [];
  for (const right of [true, false]) {
    let L = d.s.map((s, i) => ({ i, s })).filter(o => d.z[o.i] > 0 && (o.i < N / 2) === right).map(o => ({ ...o, want: cy + (R + 15) * Math.sin(angle(o.i)) })).sort((a, b) => a.want - b.want);
    const G = L.map(o => ({ items: [o], y: o.want }));      // groups of touching names, centred on where they want to be
    const place = g => { g.y = g.items.reduce((s, o, k) => s + o.want - k * step, 0) / g.items.length; g.y = Math.max(9, Math.min(H - 9 - (g.items.length - 1) * step, g.y)); };
    G.forEach(place);
    for (let k = 1; k < G.length;) { const a = G[k - 1], b = G[k]; if (a.y + a.items.length * step > b.y) { a.items.push(...b.items); place(a); G.splice(k, 1); k = Math.max(1, k - 1); } else k++; }
    for (const g of G) g.items.forEach((o, k) => {
      const y = g.y + k * step, dy = Math.abs(y - cy), e = R + 15, x = cx + (right ? 1 : -1) * Math.max(6, dy < e ? Math.sqrt(e * e - dy * dy) : 0), [sx, sy] = at(cx, cy, R, o.i);
      out.push(`<path class="lead" d="M${sx} ${sy}L${f1(x)} ${f1(y)}"/><text class="name n${o.s}" data-i="${o.i}" x="${f1(x + (right ? 4 : -4))}" y="${f1(y + 4.7)}" text-anchor="${right ? "start" : "end"}">${esc(T[o.i].short)}</text>`);
    });
  }
  return out.join("");
}
function spider(d, wide) {
  const W = wide ? 720 : 360, H = wide ? 500 : 352, cx = W / 2, cy = H / 2, R = wide ? 206 : 166, r = wide ? 5 : 4.4;
  const on = d.s.map((s, i) => s === 2 ? T[i].name : "").filter(Boolean);
  return `<svg viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(`Spider plot of ${d.name} with ${N} ${WORDS.traits}. ` + (on.length ? "Enriched: " + on.join(", ") + "." : `No ${WORDS.trait} is enriched.`) + " Use the arrow keys to read each " + WORDS.trait + ".")}" data-c="${cx},${cy},${R}">`
    + `<circle class="disk" cx="${cx}" cy="${cy}" r="${f1(rad(1.645, R))}"/><circle class="edge" cx="${cx}" cy="${cy}" r="${R}"/>`
    + T.map((t, i) => { const [x, y] = at(cx, cy, R, i); return `<line class="spoke" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`; }).join("")
    + `<polygon class="area" points="${shape(d, cx, cy, R)}"/><circle class="zero" cx="${cx}" cy="${cy}" r="${f1(rad(0, R))}"/><g class="cmp"></g>`
    + d.z.map((z, i) => { const [x, y] = at(cx, cy, rad(z, R), i); return `<circle class="d${d.s[i]}" cx="${x}" cy="${y}" r="${d.s[i] === 1 ? r - .6 : r}"/>`; }).join("")
    + (wide ? names(d, cx, cy, R, H) : "") + `</svg>`;
}

/* The same legend under every plot, in the colour of the index */
const icon = s => `<svg viewBox="0 0 16 16" aria-hidden="true">${s}</svg>`;
const LEGEND = `<ul class="legend" aria-label="Legend"><li class="wide">${WORDS.far}</li><li>${icon('<circle class="d2" cx="8" cy="8" r="5"/>')}<span><b>Bold</b>: enriched, corrected p &lt; .05</span></li><li>${icon('<circle class="d1" cx="8" cy="8" r="4.4"/>')}<span><i>Regular</i>: p &lt; .05, not corrected</span></li><li>Grey: above chance, not significant</li><li>${icon('<circle class="zero" cx="8" cy="8" r="7"/>')}Chance, p = .50</li><li>${icon('<circle class="disk" cx="8" cy="8" r="8"/>')}p &gt; .05</li></ul>`;

function key() {
  const z = go ? [2, .9, .2, -.6, -.2, .3, 1.2, 2.4, 3, 3.6, 2.8, 2.5] : [2, .9, .2, -.6, -.2, .3, 1.2, 2.6, 4.9, 6.4, 4.4, 3], ring = go ? 3.09 : 4.753, n = z.length, cx = 118, cy = 130, R = 100, p = (r, i, o = 0) => { const a = 2 * Math.PI * (i + o) / n - Math.PI / 2; return [f1(cx + r * Math.cos(a)), f1(cy + r * Math.sin(a))]; };
  const line = (r, deg, y, t) => { const a = deg * Math.PI / 180; return `<path class="lead" style="stroke:var(--chance)" d="M${f1(cx + r * Math.cos(a))} ${f1(cy + r * Math.sin(a))}L${cx + R + 12} ${y}"/><text x="${cx + R + 16}" y="${y + 4.7}">${t}</text>`; };
  $("#key").innerHTML = `<svg viewBox="0 0 340 296" role="img" aria-label="Key. Dashed ring: chance, p = .50. Edge of the grey disk: p = .05. Outer rings: smaller p values. Filled dot: p below .05 after correction for all ${WORDS.traits}. Open dot: p below .05 before correction."><circle class="disk" cx="${cx}" cy="${cy}" r="${f1(rad(1.645, R))}"/><circle class="edge" cx="${cx}" cy="${cy}" r="${R}"/><circle class="edge" cx="${cx}" cy="${cy}" r="${f1(rad(ring, R))}"/>${z.map((_, i) => { const [x, y] = p(R, i); return `<line class="spoke" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`; }).join("")}<polygon class="area" points="${z.map((v, i) => p(rad(v, R), i).join()).join(" ")}"/><circle class="zero" cx="${cx}" cy="${cy}" r="${f1(rad(0, R))}"/>${z.map((v, i) => { const s = v > 2.3 ? 2 : v > 1.7 ? 1 : 0, [x, y] = p(rad(v, R), i); return `<circle class="d${s}" cx="${x}" cy="${y}" r="4"/>`; }).join("")}${line(rad(ring, R), -20, 100, go ? "p = .001" : "p = .000001")}${line(rad(1.645, R), 0, 130, "p = .05")}${line(rad(0, R), 30, 160, "p = .50, chance")}<circle class="d2" cx="26" cy="262" r="4.6"/><text x="38" y="266.7">p &lt; .05, corrected for all ${WORDS.traits}</text><circle class="d1" cx="26" cy="284" r="4"/><text x="38" y="288.7">p &lt; .05, not corrected</text></svg>`;
}

/* One section per index */
const low = s => /^(HIV|Parkinson|DNA|mRNA)/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
function summary(d) {
  const on = d.s.map((s, i) => [i, s]).filter(a => a[1] === 2).map(a => a[0]).sort((a, b) => d.z[b] - d.z[a]), n = on.length;
  if (!n) return `None of the ${N} ${WORDS.traits} is enriched.`;
  return `${n} of ${N} ${WORDS.traits} ${n === 1 ? "is" : "are"} enriched${n < 4 ? ":" : ", led by"} ${on.slice(0, 3).map(i => low(T[i].name)).join(", ")}.`;
}
/* An index has one paper, or one per version when versions share a section */
const versions = (d, f) => d.papers.map(([v, doi], k) => `<div class="v">${v ? `<b>${esc(v)}</b><br>` : ""}<span>${f(VERA.papers[doi], doi, k)}</span></div>`).join("");
function authors(p, k, all) {
  const a = p.authors; if (all || a.length <= 8) return esc(a.join(", "));
  return `${esc(a.slice(0, 5).join(", "))}, ... ${esc(a[a.length - 1])} <button type="button" class="text" data-authors="${k}">Show all ${a.length}</button>`;
}
function section(d) {
  const none = !d.s.includes(2);
  return `<article id="${esc(d.id)}" style="--c:${d.colour}"><div class="plot"></div><div class="info">
  <h2>${esc(d.name)}</h2><p class="long">${esc(d.long)}</p><p class="sum">${esc(summary(d))}</p>
  <dl><dt>Trained on</dt><dd>${esc(d.outcome)}</dd><dt>Trained in</dt><dd>${esc(d.trained)}</dd><dt>Method</dt><dd>${esc(d.method)}</dd>
  <dt>Paper</dt><dd>${versions(d, (p, doi) => !doi.startsWith("10.") ? esc(p.title) : `${esc(p.title)}. ${esc(p.journal)}, ${p.year}.<br><a href="https://doi.org/${esc(doi)}" target="_blank" rel="noopener">doi.org/${esc(doi)}</a>`)}</dd>
  <dt>Authors</dt><dd class="authors">${versions(d, (p, doi, k) => authors(p, k))}</dd>
  <dt>CpGs</dt><dd>${num(d.cpgs)} in the index${d.used < d.cpgs ? `<small>The ${num(d.used)} with the largest weights are looked up</small>` : ", all looked up"}</dd><dt>${WORDS.counted}</dt><dd>${num(d.tested)}<small>${WORDS.tested}</small></dd>
  <dt>Most similar</dt><dd><ul class="sims">${d.similar.map(([k, r]) => `<li class="sim" style="--c:${byId[k].colour}"><a href="#${esc(k)}">${esc(byId[k].name)}</a><span>r = ${r.toFixed(2).replace(/^0/, "")}</span><button type="button" data-cmp="${esc(k)}" aria-pressed="false" aria-label="Show ${esc(byId[k].name)} in this plot">Overlay</button></li>`).join("")}</ul>${none ? `<small>No ${WORDS.trait} stands out here, so similarity rests on small differences.</small>` : ""}</dd>
  ${d.note ? `<dt>Note</dt><dd>${esc(d.note)}</dd>` : ""}</dl></div>
  <details><summary>All ${N} ${WORDS.traits} as a table</summary><div class="scroll"></div></details></article>`;
}
function table(d) {
  const o = d.z.map((_, i) => i).sort((a, b) => d.z[b] - d.z[a]);
  return `<table><thead><tr><th scope="col">${go ? "Process" : "Trait"}</th><th scope="col">${WORDS.Unit} of the index</th><th scope="col">Expected by chance</th><th scope="col">p</th><th scope="col">p, corrected</th><th scope="col">${WORDS.col}</th><th scope="col">${go ? "GO term" : "Publications"}</th></tr></thead><tbody>${o.map(i => `<tr${d.s[i] === 2 ? ' class="on"' : ""}><td>${esc(T[i].name)}</td><td>${d.x[i]}</td><td>${ex(d.e[i])}</td><td>${pv(d.p[i]).replace("= ", "")}</td><td>${pv(d.q[i]).replace("= ", "")}</td><td>${num(go ? T[i].size : T[i].cpgs)}</td><td>${go ? `<a href="https://www.ebi.ac.uk/QuickGO/term/${T[i].id}" target="_blank" rel="noopener">${T[i].id}</a>` : T[i].publications}</td></tr>`).join("")}</tbody></table>`;
}
const ex = v => v < .05 ? "< 0.1" : v < 10 ? v.toFixed(1) : Math.round(v);

/* Point at a spoke, tap it, or use the arrow keys */
const tip = $("#tip"); let live = null;
function show(art, i) {
  const d = byId[art.id], svg = $(".plot>svg", art); if (live && live.art !== art) hideTip();
  live = { art, i }; $$(".spoke", svg).forEach((e, k) => e.classList.toggle("on", k === i)); $$("circle[class^=d]:not(.disk)", svg).forEach((e, k) => e.classList.toggle("big", k === i && d.s[k] > 0));
  $$(".name", art).forEach(e => e.classList.toggle("on", +e.dataset.i === i)); svg.classList.toggle("dim", d.z[i] > 0);
  tip.innerHTML = `<b>${esc(T[i].name)}</b>${d.x[i]} of ${num(d.tested)} ${WORDS.unitTip}, ${ex(d.e[i])} expected by chance<br>p ${esc(pv(d.p[i]))}, corrected p ${esc(pv(d.q[i]))}<br>${d.s[i] === 2 ? "Enriched" : d.s[i] === 1 ? "Not enriched after correction" : d.z[i] > 0 ? "Above chance, not significant" : "Not above chance"}`;
  tip.hidden = false; const b = svg.getBoundingClientRect(), [cx, cy, R] = svg.dataset.c.split(",").map(Number), k = b.width / svg.viewBox.baseVal.width, [x, y] = at(cx, cy, rad(d.z[i], R), i), t = tip.getBoundingClientRect();
  let left = b.left + x * k + 16, top = b.top + y * k - t.height - 12; if (left + t.width > document.documentElement.clientWidth - 8) left = Math.max(8, b.left + x * k - t.width - 16); if (top < 56) top = b.top + y * k + 16;
  tip.style.left = left + scrollX + "px"; tip.style.top = top + scrollY + "px";
}
function hideTip() { if (!live) return; const s = $(".plot>svg", live.art); if (s) { $$(".on,.big", live.art).forEach(e => { if (e.closest(".plot")) e.classList.remove("on", "big"); }); s.classList.remove("dim"); } tip.hidden = true; live = null; }
function spokeAt(e) {
  const n = e.target.closest?.(".name"); if (n) return +n.dataset.i; const svg = e.target.closest?.(".plot>svg"); if (!svg) return -1;
  const b = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / b.width, [cx, cy, R] = svg.dataset.c.split(",").map(Number), x = (e.clientX - b.left) * k - cx, y = (e.clientY - b.top) * k - cy, r = Math.hypot(x, y);
  return r > R + 12 || r < 8 ? -1 : (Math.round((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI) * N) + N) % N;
}
const list = $("#list");
list.addEventListener("pointermove", e => { if (e.pointerType === "touch") return; const i = spokeAt(e); i < 0 ? hideTip() : (!live || live.i !== i || live.art !== e.target.closest("article")) && show(e.target.closest("article"), i); });
list.addEventListener("pointerleave", hideTip);
list.addEventListener("focusin", e => { if (e.target.matches(".plot>svg:focus-visible")) show(e.target.closest("article"), 0); });
list.addEventListener("focusout", hideTip);
list.addEventListener("keydown", e => { if (!e.target.matches(".plot>svg")) return; const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (e.key === "Escape") return hideTip(); if (!s) return; e.preventDefault(); show(e.target.closest("article"), ((live ? live.i : -s) + s + N) % N); });
function overlay(art, id) {
  const g = $(".cmp", art); if (!g) return; if (!id) { g.innerHTML = ""; return; }
  const [cx, cy, R] = $(".plot>svg", art).dataset.c.split(",").map(Number); g.innerHTML = `<polygon class="over" style="--o:${byId[id].colour}" points="${shape(byId[id], cx, cy, R)}"/>`;
}
const pressed = art => $("[data-cmp][aria-pressed=true]", art)?.dataset.cmp;
list.addEventListener("click", e => {
  const art = e.target.closest("article"); if (!art) return; const c = e.target.closest("[data-cmp]"), n = e.target.closest(".names button");
  if (c) { const on = c.getAttribute("aria-pressed") === "true"; $$("[data-cmp]", art).forEach(b => b.setAttribute("aria-pressed", b === c && !on)); overlay(art, on ? "" : c.dataset.cmp); }
  else if (e.target.matches("[data-authors]")) { const k = +e.target.dataset.authors; e.target.closest("span").innerHTML = authors(VERA.papers[byId[art.id].papers[k][1]], k, true); }
  else if (n) show(art, +n.dataset.i); else { const i = spokeAt(e); i < 0 ? hideTip() : show(art, i); }
});
for (const [ev, on] of [["pointerover", true], ["pointerout", false]]) list.addEventListener(ev, e => { const s = e.pointerType !== "touch" && e.target.closest(".sim"); if (s) overlay(s.closest("article"), on ? $("[data-cmp]", s).dataset.cmp : pressed(s.closest("article"))); });
list.addEventListener("toggle", e => { const s = $(".scroll", e.target); if (e.target.open && !s.innerHTML) s.innerHTML = table(byId[e.target.closest("article").id]); }, true);

/* Filters: any of the chosen values within a row, and all rows together */
const ROWS = [["Category", d => [d.clock ? "Epigenetic clocks" : "Other indices"], ["Epigenetic clocks", "Other indices"]],
  ["Trained on", d => d.group, ["Chronological age", "Biological aging", "Disease, frailty and mortality", "Traits and exposures", "Cellular aging", "Development"]],
  ["Tissue", d => d.tissue, ["Blood", "Saliva", "Buccal", "Skin", "Brain", "Many tissues", "Cord blood", "Placenta", "Cell culture"]]];
const chosen = ROWS.map(() => new Set()), find = $("#find"), plain = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-_]/g, " ");
const TEXT = Object.fromEntries(I.map(d => [d.id, plain([d.id, d.name, d.long, d.find, d.outcome, d.trained, d.group, d.tissue, d.clock ? "epigenetic clock" : "", d.papers.map(([v, doi]) => [v, VERA.papers[doi].authors, VERA.papers[doi].year, doi].join(" "))].join(" ")) + " " + [d.name, d.id].join(" ").toLowerCase()]));
const fits = (d, skip) => ROWS.every((r, k) => k === skip || !chosen[k].size || r[1](d).some(v => chosen[k].has(v))) && (phrase ? phrase.test(TEXT[d.id]) : plain(find.value).split(/\s+/).every(w => TEXT[d.id].includes(w)));
/* "epigenetic-g": a single letter after another word is searched as part of the whole phrase, if that phrase exists */
let phrase = null;
function setPhrase() { const q = plain(find.value).trim(), r = /\s\S(\s|$)/.test(q) ? new RegExp("(^|\\s)" + q.replace(/[^\w\s]/g, "\\$&") + "(\\s|$)") : null; phrase = r && I.some(d => r.test(TEXT[d.id])) ? r : null; }
function apply() {
  setPhrase();
  const S = I.filter(d => fits(d)), ids = new Set(S.map(d => d.id)), any = chosen.some(c => c.size) || find.value.trim();
  hideTip(); for (const d of I) { $(`#gallery [href="#${CSS.escape(d.id)}"]`).hidden = !ids.has(d.id); document.getElementById(d.id).hidden = !ids.has(d.id); }
  $$(".row").forEach((r, k) => { const G = I.filter(d => fits(d, k)); $$("button", r).forEach(b => { const n = G.filter(d => ROWS[k][1](d).includes(b.value)).length, on = chosen[k].has(b.value); b.setAttribute("aria-pressed", on); b.disabled = !n && !on; $("i", b).textContent = n; }); });
  const t = S.length === I.length ? `All ${I.length} indices` : `${S.length} of ${I.length} indices`; $("#count").textContent = t; $("#clear").hidden = !any; $("#none").hidden = S.length > 0; $("#rail").hidden = !S.length;
  $("#railText").textContent = [t, ...chosen.flatMap(c => [...c]), find.value.trim() && `"${find.value.trim()}"`].filter(Boolean).join(" · ");
  $("#jump").innerHTML = `<option value="">Go to an index</option>` + S.map(d => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join("");
}
$("#rows").innerHTML = ROWS.map(([t, , v], k) => `<div class="row" role="group" aria-label="${t}"><span>${t}</span><div>${v.map(x => `<button type="button" value="${x}" data-k="${k}" aria-pressed="false">${x} <i></i></button>`).join("")}</div></div>`).join("");
$("#rows").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const c = chosen[b.dataset.k]; c.has(b.value) ? c.delete(b.value) : c.add(b.value); apply(); });
find.addEventListener("input", apply); $("#filter").addEventListener("submit", e => e.preventDefault());
const clear = () => { chosen.forEach(c => c.clear()); find.value = ""; apply(); }; $("#clear").addEventListener("click", clear);
$("#jump").addEventListener("change", e => { if (e.target.value) location.hash = e.target.value; e.target.value = ""; });
/* A link to an index that is filtered out (for example from "Most similar") clears the filters first */
const reveal = id => { const a = byId[id] && document.getElementById(id); if (a && a.hidden) { clear(); a.scrollIntoView(); } };
addEventListener("hashchange", () => reveal(decodeURIComponent(location.hash.slice(1))));

/* Back to top: shown once the headline is out of view */
new IntersectionObserver(([e]) => { $("#up").hidden = e.isIntersecting; }).observe($(".pitch"));

/* Start */
$("#total").textContent = I.length; $("#gallery").innerHTML = I.map(d => `<a href="#${esc(d.id)}" style="--c:${d.colour}">${mini(d)}${d.name.includes(" ") ? esc(d.name) : esc(d.name).replace(/([a-z\d])(?=[A-Z][a-z])/g, "$1<wbr>")}</a>`).join("");
list.innerHTML = I.map(section).join("");
const wide = matchMedia("(min-width:641px)"), draw = () => { hideTip(); for (const d of I) { const a = document.getElementById(d.id), on = d.s.map((s, i) => [s, i]).filter(o => d.z[o[1]] > 0); $(".plot", a).innerHTML = spider(d, wide.matches) + LEGEND + (wide.matches || !on.length ? "" : `<div class="names" aria-label="${go ? "Processes" : "Traits"} above chance">${on.map(o => `<button type="button" class="name n${o[0]}" data-i="${o[1]}">${esc(T[o[1]].short)}</button>`).join("")}</div>`); overlay(a, pressed(a)); } };
wide.addEventListener("change", draw); key(); draw(); apply(); if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();

/* Counting with GoatCounter: says that something was used, never what was typed. One visitor counts once in eight hours per action. */
const tally = (what, title) => { try { const g = window.goatcounter; if (g && g.url && !g.filter()) navigator.sendBeacon(g.url({ path: "vera-" + what, title: "Vera: " + title, event: true })); } catch { /* the counter may be blocked */ } };
const opened = () => { const d = byId[decodeURIComponent(location.hash.slice(1))]; if (d) tally("index-" + d.id, d.name); };
addEventListener("hashchange", opened); addEventListener("load", () => setTimeout(opened, 1500));
find.addEventListener("input", () => tally("search", "visitors who used the search box"), { once: true });
$("#rows").addEventListener("click", e => { if (e.target.closest("button")) tally("filter", "visitors who used a filter"); });
list.addEventListener("toggle", e => { if (e.target.open) tally("table", "visitors who opened a table"); }, true);
list.addEventListener("click", e => { if (e.target.closest('a[href^="https://doi.org/"]')) tally("paper", "visitors who went to a paper"); });
