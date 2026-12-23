import { S, day, put, del, settings, goalOn, uid } from './db.js';
import { goalInput, fillBar, budget, advice, signed } from './steps.js';
import { NUTRIENTS, MACROS, MEALS, sumEntries, dayEntries, searchFoods, offToFood, addDays, parseNum } from './calc.js';
import { h, fmt, smart, inp, icon, on, onChange, sheet, toast, app, dateNav, readNum, plural, dShort } from './ui.js';

const N = Object.fromEntries(NUTRIENTS.map(n => [n.k, n]));
let ciqual = [];
export const catalog = () => ciqual;
export async function loadCiqual() {
  const r = await fetch('data/ciqual.json'); if (!r.ok) throw new Error(r.status);
  const { keys, foods } = await r.json();
  ciqual = foods.map(f => ({ id: 'cq:' + f[0], src: 'ciqual', name: f[1], brand: '', portion: null, n: Object.fromEntries(keys.map((k, i) => [k, f[i + 2]]).filter(x => x[1] != null)) }));
}

/* ---------- Page ---------- */
export function render() {
  const d = day(app.date), g = { ...settings(), ...goalOn(app.date) }, all = dayEntries(d), { total: t, known, count } = sumEntries(all);
  const kcal = t.kcal || 0, left = g.kcal ? g.kcal - kcal : null, b = budget(app.date).total;
  return h`<section class="stage">${dateNav()}
    <div class="headline"><p class="big">${fmt(left == null ? kcal : Math.abs(left))}</p>
      <p>${left == null ? 'kcal mangées' : left >= 0 ? 'kcal restantes' : 'kcal en trop'}</p></div>
    ${fillBar(kcal, g.kcal, 'kcal', true)}
    <div class="under"><p><b>${fmt(kcal)}</b> mangées</p>${goalInput('kcal', app.date)}</div>
    <dl class="macros">${MACROS.map(k => h`<div class="${k}">${fillBar(t[k] || 0, g[k], 'mini')}<dt>${N[k].n}</dt><dd><b>${fmt(t[k] || 0)}</b>${g[k] ? ` / ${fmt(g[k])}` : ''} g</dd></div>`)}</dl>
    <div class="stepline"><div class="under"><p><b>${fmt(d.steps)}</b> pas</p>${goalInput('steps', app.date)}</div>${fillBar(d.steps || 0, g.steps, 'steps')}
      ${g.steps ? h`<p class="hint">Budget de pas : <b>${signed(b)}</b>. ${advice(app.date)}</p>` : ''}</div></section>
  <div class="cols">${MEALS.map(([m, name]) => meal(d, m, name))}</div>
  ${count ? h`<section class="block"><h2>Micronutriments</h2><p class="hint">Part des apports de référence européens (adulte). Les fiches ne donnent pas toutes chaque valeur : « 3/5 » signifie que 3 aliments sur 5 la renseignent, le vrai total est donc sans doute plus haut.</p>
    <div class="cols">${['Détail des macros', 'Vitamines', 'Minéraux'].map(gr => h`<div><h3>${gr}</h3><ul class="micros">${NUTRIENTS.filter(n => n.g === gr).map(n => micro(n, t[n.k], known[n.k] || 0, count))}</ul></div>`)}</div></section>` : ''}
  <p class="credits">Aliments de base : table Ciqual 2025, Anses. Produits : Open Food Facts (ODbL).</p>`;
}
function meal(d, m, name) {
  const list = d.food[m] || [], prev = day(addDays(app.date, -1)).food[m] || [];
  return h`<section class="block meal"><header><h2>${name}</h2>${list.length ? h`<b>${fmt(sumEntries(list).total.kcal || 0)} kcal</b>` : ''}</header>
    ${list.length ? h`<ul class="rows">${list.map(e => h`<li><button data-act="editEntry" data-m="${m}" data-id="${e.id}"><span class="t">${e.name}<small>${fmt(e.qty, 1)} g, ${fmt(e.n.prot * e.qty / 100 || 0)} g de protéines</small></span><span class="v">${fmt(e.n.kcal * e.qty / 100)}</span></button></li>`)}</ul>` : ''}
    <div class="actions"><button class="btn" data-act="addFood" data-m="${m}">${icon('plus')}Ajouter</button>${!list.length && prev.length ? h`<button class="btn quiet" data-act="copyMeal" data-m="${m}">Copier la veille</button>` : ''}</div></section>`;
}
function micro(n, v, known, count) {
  const cap = n.ref || n.max, pct = cap && v != null ? v / cap : null, over = n.max && pct > 1;
  return h`<li><span>${n.n}</span><span class="v">${v == null ? 'Non renseigné' : h`${smart(v)} ${n.u}${known < count ? h` <small>${known}/${count}</small>` : ''}`}</span>
    ${cap ? h`<i class="meter ${over ? 'over' : ''}"><i style="transform:scaleX(${Math.min(1, pct || 0)})"></i></i><small class="pct">${v == null ? '' : n.ref ? `${fmt(pct * 100)} %` : over ? `max ${n.max} g dépassé` : `max ${n.max} g`}</small>` : ''}</li>`;
}

/* ---------- Écriture ---------- */
function saveDay(fn) { const d = structuredClone(day(app.date)); fn(d); return put('days', d); }
function remember(f, qty) {
  const old = S.foods.get(f.id);
  put('foods', { ...f, _s: undefined, used: (old?.used || 0) + 1, last: Date.now(), lastQty: qty });
}
on({
  copyMeal(el) { const m = el.dataset.m; saveDay(d => { d.food[m] = day(addDays(app.date, -1)).food[m].map(e => ({ ...structuredClone(e), id: uid() })); }); app.render(); toast('Repas de la veille copié'); },
  addFood: el => openPicker(el.dataset.m),
  editEntry(el) {
    const { m, id } = el.dataset, e = day(app.date).food[m].find(x => x.id === id);
    openQty({ ...e, id: e.foodId, portion: S.foods.get(e.foodId)?.portion }, m, e);
  },
});

/* ---------- Recherche ---------- */
let pk = null; // { sheet, meal, off, state, ctrl, timer, q }
const FOODS = new Map();
function openPicker(meal) {
  pk = { meal, q: '', off: [], state: '' };
  pk.sheet = sheet(MEALS.find(x => x[0] === meal)[1], h`<div class="searchbar">${icon('search')}<input id="q" type="search" autofocus autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="Aliment, marque ou code-barres" aria-label="Rechercher un aliment"></div><div id="res"></div>`,
    { full: true, onClose() { clearTimeout(pk.timer); pk.ctrl?.abort(); }, foot: h`<button class="btn wide quiet" data-act="newFood">${icon('plus')}Créer un aliment</button>` });
  pk.sheet.body.querySelector('#q').addEventListener('input', e => { pk.q = e.target.value.trim(); pk.off = []; pk.state = ''; schedule(); results(); });
  results();
}
const isCode = q => /^\d{8,14}$/.test(q);
function schedule() {
  clearTimeout(pk.timer); pk.ctrl?.abort();
  if (pk.q.length < 3) return;
  pk.state = 'load';
  pk.timer = setTimeout(fetchOff, isCode(pk.q) ? 100 : 600);
}
const FIELDS = 'code,product_name,product_name_fr,brands,nutriments,serving_quantity';
async function product(code, signal) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, { signal });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status);
  const j = await r.json(); return j.product ? offToFood({ code, ...j.product }) : null;
}
async function fetchOff() {
  const p = pk, c = p.ctrl = new AbortController(), t = setTimeout(() => c.abort('timeout'), 12000);
  try {
    if (isCode(p.q)) p.off = [await product(p.q, c.signal)].filter(Boolean);
    else {
      const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(p.q.replace(/[^\p{L}\p{N}%]+/gu, " ").trim() || "x")}&langs=fr&page_size=24&fields=${FIELDS}`, { signal: c.signal });
      if (!r.ok) throw new Error(r.status);
      const seen = new Set();
      p.off = (await r.json()).hits.map(offToFood).filter(f => f && !seen.has(f.name + f.brand) && seen.add(f.name + f.brand));
    }
    if (p.ctrl === c) p.state = p.off.length ? '' : 'none';
  } catch { if (p.ctrl !== c || (c.signal.aborted && c.signal.reason !== 'timeout')) return; p.state = 'err'; }
  finally { clearTimeout(t); }
  if (p.ctrl === c && p.sheet.el.open) results();
}
const foodRow = f => { FOODS.set(f.id, f); return h`<li><button data-act="pickFood" data-id="${f.id}"><span class="t">${f.name}<small>${f.brand ? f.brand + ', ' : ''}${fmt(f.n.prot ?? null)} P, ${fmt(f.n.carb ?? null)} G, ${fmt(f.n.fat ?? null)} L</small></span><span class="v">${fmt(f.n.kcal)}<small>/ 100 g</small></span></button></li>`; };
const group = (t, l) => l.length ? h`<h3>${t}</h3><ul class="rows">${l.map(foodRow)}</ul>` : '';
function results() {
  const box = pk.sheet.body.querySelector('#res'), mine = [...S.foods.values()];
  if (!pk.q) {
    const rec = mine.filter(f => f.last || f.src === 'perso').sort((a, b) => (b.last || 0) - (a.last || 0)).slice(0, 40);
    box.innerHTML = rec.length ? group('Mes aliments récents', rec) : h`<p class="empty">Cherche un aliment de base (« blanc de poulet », « riz cuit »), un produit de marque, ou tape les chiffres d’un code-barres.</p>`; return;
  }
  const m = searchFoods(mine, pk.q, 8), have = new Set(m.map(f => f.id));
  const c = searchFoods(ciqual, pk.q, 12).filter(f => !have.has(f.id)), o = pk.off.filter(f => !have.has(f.id));
  box.innerHTML = h`${group('Mes aliments', m)}${group('Aliments de base', c)}${group('Produits de marque', o)}
    ${pk.state === 'load' ? h`<p class="hint">Recherche des produits de marque…</p>` : ''}
    ${pk.state === 'none' ? h`<p class="hint">${isCode(pk.q) ? 'Ce code-barres n’est pas dans Open Food Facts. Tu peux créer l’aliment à partir de son étiquette.' : 'Aucun produit de marque trouvé sur Open Food Facts.'}</p>` : ''}
    ${pk.state === 'err' ? h`<p class="hint">Open Food Facts ne répond pas. Tes aliments et les aliments de base restent disponibles. <button class="link" data-act="retryOff">Réessayer</button></p>` : ''}`;
}
on({
  retryOff() { pk.state = 'load'; results(); fetchOff(); },
  async pickFood(el) {
    const f = S.foods.get(el.dataset.id) || FOODS.get(el.dataset.id); openQty(f, pk.meal);
    // La recherche ne renvoie que les macros : on complète avec la fiche entière
    if (f.src === 'off' && !S.foods.has(f.id)) try { const full = await product(f.id.slice(4)); if (full) { Object.assign(f, { n: { ...f.n, ...full.n }, portion: full.portion }); if (qs?.food.id === f.id) { qs.food = { ...qs.food, n: f.n, portion: f.portion }; quick(); preview(); } } } catch { /* les macros suffisent */ }
  },
});

/* ---------- Quantité ---------- */
let qs = null;
function openQty(food, meal, entry) {
  const qty = entry?.qty ?? food.lastQty ?? food.portion ?? 100;
  qs = { food, meal, entry };
  qs.sheet = sheet(food.name, h`${food.brand ? h`<p class="hint">${food.brand}</p>` : ''}
    <div class="duo"><label class="field qty"><span>Quantité</span><span class="unit"><input id="qty" inputmode="decimal" autocomplete="off" value="${inp(qty)}"><i>g</i></span></label>
    <label class="field"><span>Repas</span><select id="qmeal">${MEALS.map(([k, n]) => h`<option value="${k}" ${k === meal ? h`selected` : ''}>${n}</option>`)}</select></label></div>
    <div class="chips" id="quick"></div><dl class="macros plain" id="prev"></dl>
    ${food.src === 'perso' && S.foods.has(food.id) ? h`<button class="link" data-act="editFood">Modifier la fiche de cet aliment</button>` : ''}`,
    { foot: h`${entry ? h`<button class="btn quiet danger" data-act="delEntry">Supprimer</button>` : ''}<button class="btn main" data-act="saveEntry">${entry ? 'Enregistrer' : 'Ajouter au repas'}</button>` });
  const i = qs.sheet.body.querySelector('#qty'); i.addEventListener('input', preview); i.addEventListener('focus', () => i.select());
  quick(); preview();
}
function quick() {
  const p = qs.food.portion;
  qs.sheet.body.querySelector('#quick').innerHTML = h`${p ? h`<button data-act="setQty" data-v="${p}">1 portion (${fmt(p, 1)} g)</button>` : ''}${[50, 100, 150, 200].map(v => h`<button data-act="setQty" data-v="${v}">${v} g</button>`)}`;
}
function preview() {
  const q = parseNum(qs.sheet.body.querySelector('#qty').value) || 0;
  qs.sheet.body.querySelector('#prev').innerHTML = h`${['kcal', ...MACROS].map(k => h`<div class="${k}"><dt>${N[k].n}</dt><dd><b>${qs.food.n[k] == null ? '–' : fmt(qs.food.n[k] * q / 100, k === 'kcal' ? 0 : 1)}</b> ${k === 'kcal' ? '' : 'g'}</dd></div>`)}`;
}
on({
  setQty(el) { qs.sheet.body.querySelector('#qty').value = inp(+el.dataset.v); preview(); },
  saveEntry() {
    const el = qs.sheet.body.querySelector('#qty'), qty = readNum(el, 10000), to = qs.sheet.body.querySelector('#qmeal').value, { food, entry, meal } = qs;
    if (qty === undefined) return;
    if (!qty) { el.setAttribute('aria-invalid', true); toast('Indique une quantité en grammes.'); return; }
    saveDay(d => {
      const e = { id: entry?.id || uid(), foodId: food.id, name: food.name, brand: food.brand, qty, n: food.n };
      const same = entry && to === meal, list = d.food[meal] || [];
      if (same) list[list.findIndex(x => x.id === entry.id)] = e;
      else { if (entry) d.food[meal] = list.filter(x => x.id !== entry.id); (d.food[to] ||= []).push(e); }
    });
    if (!entry) remember(food, qty);
    qs.sheet.close(); if (!entry) pk?.sheet.el.open && pk.sheet.close();
    app.render(); toast(entry ? 'Enregistré' : `${food.name} ajouté`);
  },
  delEntry() {
    const { entry, meal } = qs, date = app.date, i = day(date).food[meal].findIndex(x => x.id === entry.id);
    saveDay(d => d.food[meal].splice(i, 1)); qs.sheet.close(); app.render();
    toast('Aliment retiré', () => { const d = structuredClone(day(date)); (d.food[meal] ||= []).splice(i, 0, entry); put('days', d); app.render(); });
  },
});

/* ---------- Créer / modifier un aliment ---------- */
let ff = null;
function openFood(food, prefill = '') {
  const f = food || { n: {} }, field = n => h`<label class="field"><span>${n.n}${n.k === 'kcal' ? ' (obligatoire)' : ''}</span><span class="unit"><input inputmode="decimal" autocomplete="off" data-n="${n.k}" value="${inp(f.n[n.k])}"><i>${n.u}</i></span></label>`;
  ff = { food };
  ff.sheet = sheet(food ? 'Modifier l’aliment' : 'Créer un aliment', h`<label class="field"><span>Nom (obligatoire)</span><input id="fname" type="text" autocomplete="off" value="${f.name || prefill}"></label>
    <div class="duo"><label class="field"><span>Marque</span><input id="fbrand" type="text" autocomplete="off" value="${f.brand || ''}"></label><label class="field"><span>Une portion pèse</span><span class="unit"><input id="fportion" inputmode="decimal" value="${inp(f.portion)}"><i>g</i></span></label></div>
    <h3>Pour 100 g</h3><div class="grid2">${NUTRIENTS.filter(n => !n.g || n.k === 'sugar' || n.k === 'sat' || n.k === 'salt').map(field)}</div>
    ${['Détail des macros', 'Vitamines', 'Minéraux'].map(g => h`<details><summary>${g === 'Détail des macros' ? 'Autres graisses' : g}</summary><div class="grid2">${NUTRIENTS.filter(n => n.g === g && !['sugar', 'sat', 'salt'].includes(n.k)).map(field)}</div></details>`)}`,
    { full: true, foot: h`${food ? h`<button class="btn quiet danger" data-act="delFood">Supprimer</button>` : ''}<button class="btn main" data-act="saveFood">Enregistrer l’aliment</button>` });
}
on({
  newFood: () => openFood(null, isCode(pk.q) ? '' : pk.q),
  editFood() { const f = S.foods.get(qs.food.id); qs.sheet.close(); openFood(f); },
  delFood() { const f = ff.food; del('foods', f.id); ff.sheet.close(); if (pk?.sheet.el.open) results(); toast('Aliment supprimé de ta liste', () => { put('foods', f); if (pk?.sheet.el.open) results(); }); },
  saveFood() {
    const b = ff.sheet.body, name = b.querySelector('#fname'), n = {};
    if (!name.value.trim()) { name.setAttribute('aria-invalid', true); name.focus(); toast('Donne un nom à cet aliment.'); return; }
    for (const i of b.querySelectorAll('[data-n]')) { const v = readNum(i, 1e5); if (v === undefined) { i.closest('details')?.setAttribute('open', ''); i.focus(); return; } if (v != null) n[i.dataset.n] = v; }
    if (n.kcal == null) { const i = b.querySelector('[data-n=kcal]'); i.setAttribute('aria-invalid', true); i.focus(); toast('Indique les calories pour 100 g.'); return; }
    const portion = readNum(b.querySelector('#fportion'), 1e4); if (portion === undefined) return;
    const f = { ...ff.food, id: ff.food?.id || 'me:' + uid(), src: 'perso', name: name.value.trim(), brand: b.querySelector('#fbrand').value.trim(), portion: portion || null, n };
    delete f._s; put('foods', f); const fresh = !ff.food; ff.sheet.close();
    if (pk?.sheet.el.open) { results(); if (fresh) openQty(f, pk.meal); }
    toast('Aliment enregistré');
  },
});
