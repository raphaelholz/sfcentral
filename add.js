// Onglet Ajouter : recherche, ajout rapide, quantités, fiches d'aliments, plats et repas préparés.
// Un plat (src « plat ») se pèse comme un aliment ; un repas (src « repas ») ajoute tous ses aliments d'un coup. Les deux vivent dans S.foods.
import { S, day, put, del, goalOn, uid } from './db.js';
import { NUTRIENTS, MACROS, MEALS, sumEntries, dayEntries, searchFoods, offToFood, parseNum, compose } from './calc.js';
import { h, fmt, inp, icon, on, onChange, sheet, toast, app, dateNav, readNum, plural, segmented } from './ui.js';
import { emoji } from './emoji.js';

const N = Object.fromEntries(NUTRIENTS.map(n => [n.k, n]));
const mealName = m => MEALS.find(x => x[0] === m)[1];
let ciqual = [];
export const catalog = () => ciqual;
export async function loadCiqual() {
  const r = await fetch('ciqual.json'); if (!r.ok) throw new Error(r.status);
  const { keys, foods } = await r.json();
  ciqual = foods.map(f => ({ id: 'cq:' + f[0], src: 'ciqual', name: f[1], brand: '', portion: null, n: Object.fromEntries(keys.map((k, i) => [k, f[i + 2]]).filter(x => x[1] != null)) }));
}

/* ---------- Écriture ---------- */
export function saveDay(fn, date = app.date) { const d = structuredClone(day(date)); fn(d); return put('days', d); }
function remember(f, qty) {
  const old = S.foods.get(f.id);
  put('foods', { ...f, _s: undefined, used: (old?.used || 0) + 1, last: Date.now(), lastQty: qty });
}
const entryOf = (f, qty) => ({ id: uid(), foodId: f.id, name: f.name, brand: f.brand, qty, n: f.n });
// Ajoute un aliment, un plat ou tout un repas, avec possibilité d'annuler
function addTo(meal, f, qty) {
  const date = app.date, es = f.src === 'repas' ? f.items.map(e => ({ ...structuredClone(e), id: uid() })) : [entryOf(f, qty)], ids = new Set(es.map(e => e.id));
  saveDay(d => (d.food[meal] ||= []).push(...es)); remember(f, qty); changed();
  toast(`${f.name} : ajouté (${mealName(meal).toLowerCase()})`, () => { saveDay(d => { d.food[meal] = (d.food[meal] || []).filter(e => !ids.has(e.id)); }, date); changed(); });
  return { date, id: es[0].id };
}
// Sur l'onglet Ajouter, seul le total bouge : la liste ne doit pas sauter sous le doigt
const changed = () => { if (app.tab === 'add') summary(); else app.render(); };

/* ---------- Page ---------- */
const byHour = () => { const t = new Date().getHours(); return t < 11 ? 'pdj' : t < 15 ? 'dej' : t < 18 ? 'col' : 'din'; };
const page = { page: true, meal: byHour(), tab: 'rec', q: '', off: [], state: '' };
export const resetAnim = () => { stop(page); Object.assign(page, { meal: byHour(), q: '', off: [], state: '' }); };
export const render = () => h`<section class="stage">${dateNav()}${segmented('addMeal', [['pdj', 'Petit-déj.'], ...MEALS.slice(1)], page.meal, 'Repas à remplir')}<p class="hint" id="sum" aria-live="polite"></p></section>
  <section class="block" id="add">${pickerBody(page)}</section>`;
export function after() { page.root = document.getElementById('add'); bind(page); summary(); }
function summary() {
  const d = day(app.date), l = d.food[page.meal] || [], g = goalOn(app.date).kcal, left = g ? g - (sumEntries(dayEntries(d)).total.kcal || 0) : null;
  document.getElementById('sum').innerHTML = h`${mealName(page.meal)} : ${l.length ? h`<b>${fmt(sumEntries(l).total.kcal || 0)} kcal</b>, ${plural(l.length, 'aliment')}` : 'rien pour l’instant'}.${left == null ? '' : left >= 0 ? h` Il te reste <b>${fmt(left)} kcal</b> sur la journée.` : h` <b>${fmt(-left)} kcal</b> en trop sur la journée.`}`;
}

/* ---------- Recherche, commune à l'onglet et aux feuilles ---------- */
const open = [];                                                  // feuilles de recherche empilées
const P = () => open.findLast(p => p.sheet.el.open) || page;
const FOODS = new Map();
const TABS = [['rec', 'Récents'], ['plat', 'Plats'], ['repas', 'Repas']];
const pickerBody = p => h`<div class="searchbar">${icon('search')}<input class="q" type="search" ${p.page ? '' : h`autofocus`} autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${p.q}" placeholder="Aliment, marque ou code-barres" aria-label="Rechercher un aliment"></div><div class="res"></div>`;
function bind(p) {
  p.root.querySelector('.q').addEventListener('input', e => { p.q = e.target.value.trim(); p.off = []; p.state = ''; schedule(p); results(p); });
  results(p);
}
const stop = p => { clearTimeout(p.timer); p.ctrl?.abort(); };
// onPick : choix d'un ingrédient pour un plat ou un repas, au lieu d'un ajout au journal
export function openPicker(meal, onPick) {
  const p = { meal, onPick, tab: 'rec', q: '', off: [], state: '' };
  p.sheet = sheet(onPick ? 'Ajouter un ingrédient' : mealName(meal), pickerBody(p), { full: true, onClose() { stop(p); open.splice(open.indexOf(p), 1); }, foot: h`<button class="btn main" data-act="close">Terminé</button>` });
  p.root = p.sheet.body; open.push(p); bind(p);
}
const isCode = q => /^\d{8,14}$/.test(q);
function schedule(p) {
  stop(p); if (p.q.length < 3) return;
  p.state = 'load'; p.timer = setTimeout(fetchOff, isCode(p.q) ? 100 : 600, p);
}
const FIELDS = 'code,product_name,product_name_fr,brands,nutriments,serving_quantity';
async function product(code, signal) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, { signal });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status);
  const j = await r.json(); return j.product ? offToFood({ code, ...j.product }) : null;
}
async function fetchOff(p) {
  const c = p.ctrl = new AbortController(), t = setTimeout(() => c.abort('timeout'), 12000);
  try {
    if (isCode(p.q)) p.off = [await product(p.q, c.signal)].filter(Boolean);
    else {
      const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(p.q.replace(/[^\p{L}\p{N}%]+/gu, ' ').trim() || 'x')}&langs=fr&page_size=24&fields=${FIELDS}`, { signal: c.signal });
      if (!r.ok) throw new Error(r.status);
      const seen = new Set();
      p.off = (await r.json()).hits.map(offToFood).filter(f => f && !seen.has(f.name + f.brand) && seen.add(f.name + f.brand));
    }
    if (p.ctrl === c) p.state = p.off.length ? '' : 'none';
  } catch { if (p.ctrl !== c || (c.signal.aborted && c.signal.reason !== 'timeout')) return; p.state = 'err'; }
  finally { clearTimeout(t); }
  if (p.ctrl === c && p.root.isConnected) results(p);
}
// La recherche ne renvoie que les macros : on complète avec la fiche entière
async function complete(f) {
  if (f.src !== 'off' || S.foods.has(f.id)) return null;
  try { const full = await product(f.id.slice(4)); if (!full) return null; Object.assign(f, { n: { ...f.n, ...full.n }, portion: full.portion }); return f; } catch { return null; /* les macros suffisent */ }
}
const defQty = f => f.src === 'repas' ? f.portion : f.lastQty ?? f.portion ?? 100;
const get = id => S.foods.get(id) || FOODS.get(id);
const foodRow = f => {
  FOODS.set(f.id, f); const q = defQty(f), g = k => fmt(f.n[k] == null ? null : f.n[k] * q / 100), what = f.src === 'repas' ? plural(f.items.length, 'aliment') : `${fmt(q, 1)} g`;
  return h`<li><button data-act="pickFood" data-id="${f.id}"><span class="em" aria-hidden="true">${emoji(f)}</span><span class="t">${f.name}<small>${f.brand ? f.brand + ', ' : ''}${g('prot')} P, ${g('carb')} G, ${g('fat')} L</small></span><span class="v">${g('kcal')}<small>${what}</small></span></button><button class="ib plus" data-act="quickAdd" data-id="${f.id}" aria-label="Ajouter ${f.name}, ${what}">${icon('plus')}</button></li>`;
};
const group = (t, l) => l.length ? h`<h3>${t}</h3><ul class="rows foods">${l.map(foodRow)}</ul>` : '';
const EMPTY = {
  rec: 'Cherche un aliment de base (« blanc de poulet », « riz cuit »), un produit de marque, ou tape les chiffres d’un code-barres.',
  plat: 'Un plat est une recette que tu pèses à l’assiette : chili, gratin, porridge… Tu entres les ingrédients une fois, puis tu l’ajoutes comme un aliment.',
  repas: 'Un repas regroupe plusieurs aliments avec leurs quantités, et s’ajoute en un geste. Pratique pour ton petit-déjeuner habituel.',
};
function results(p) {
  const box = p.root.querySelector('.res'), mine = [...S.foods.values()].filter(f => !p.onPick || (f.src !== 'repas' && f.id !== dc?.f?.id));
  if (!p.q) {
    const l = (p.tab === 'rec' ? mine.filter(f => f.last || f.src === 'perso') : mine.filter(f => f.src === p.tab)).sort((a, b) => (b.last || 0) - (a.last || 0)).slice(0, 40);
    const [act, label] = { rec: ['newFood', 'Créer un aliment'], plat: ['newDish', 'Créer un plat'], repas: ['newMeal', 'Créer un repas'] }[p.tab];
    box.innerHTML = h`${segmented('pickTab', p.onPick ? TABS.slice(0, 2) : TABS, p.tab, 'Type d’aliments')}
      ${l.length ? h`<ul class="rows foods">${l.map(foodRow)}</ul>` : h`<p class="empty">${EMPTY[p.tab]}</p>`}
      ${p.onPick && p.tab !== 'rec' ? '' : h`<button class="btn wide quiet" data-act="${act}">${icon('plus')}${label}</button>`}`; return;
  }
  const m = searchFoods(mine, p.q, 8), have = new Set(m.map(f => f.id));
  const c = searchFoods(ciqual, p.q, 12).filter(f => !have.has(f.id)), o = p.off.filter(f => !have.has(f.id));
  box.innerHTML = h`${group('Mes aliments, plats et repas', m)}${group('Aliments de base', c)}${group('Produits de marque', o)}
    ${p.state === 'load' ? h`<p class="hint">Recherche des produits de marque…</p>` : ''}
    ${p.state === 'none' ? h`<p class="hint">${isCode(p.q) ? 'Ce code-barres n’est pas dans Open Food Facts. Tu peux créer l’aliment à partir de son étiquette.' : 'Aucun produit de marque trouvé sur Open Food Facts.'}</p>` : ''}
    ${p.state === 'err' ? h`<p class="hint">Open Food Facts ne répond pas. Tes aliments et les aliments de base restent disponibles. <button class="link" data-act="retryOff">Réessayer</button></p>` : ''}
    <button class="btn wide quiet" data-act="newFood">${icon('plus')}Créer un aliment</button>`;
}
// Après une création, une modification ou une suppression
const refresh = () => { for (const p of [...open, page]) if (p.root?.isConnected) results(p); };
on({
  addMeal(el) { page.meal = el.dataset.v; app.render(); },
  pickTab(el) { const p = P(); p.tab = el.dataset.v; results(p); p.root.querySelector(`[data-act=pickTab][data-v=${p.tab}]`).focus({ preventScroll: true }); },
  retryOff() { const p = P(); p.state = 'load'; results(p); fetchOff(p); },
  async pickFood(el) {
    const p = P(), f = get(el.dataset.id); if (f.src === 'repas') return openMealCard(f, p.meal);
    openQty(f, p);
    if (await complete(f) && qs?.food.id === f.id && qs.sheet.el.open) { qs.food = { ...qs.food, n: f.n, portion: f.portion }; quick(); preview(); }
  },
  async quickAdd(el) {
    const p = P(), f = get(el.dataset.id), qty = defQty(f), full = complete(f);
    el.innerHTML = icon('check'); el.classList.add('done'); setTimeout(() => { el.innerHTML = icon('plus'); el.classList.remove('done'); }, 1200);
    if (p.onPick) { p.onPick(f, qty); toast(`${f.name} ajouté`); return; }
    const { date, id } = addTo(p.meal, f, qty);
    if (await full) { saveDay(d => { for (const l of Object.values(d.food)) for (const e of l) if (e.id === id) e.n = f.n; }, date); put('foods', { ...S.foods.get(f.id), n: f.n, portion: f.portion }); }
  },
});

/* ---------- Quantité ---------- */
let qs = null;
export function openQty(food, { meal, entry, onPick }) {
  const qty = entry?.qty ?? defQty(food), src = S.foods.get(food.id)?.src;
  qs = { food, meal, entry, onPick };
  qs.sheet = sheet(food.name, h`${food.brand ? h`<p class="hint">${food.brand}</p>` : ''}
    <div class="${onPick ? '' : 'duo'}"><label class="field qty"><span>Quantité</span><span class="unit"><input id="qty" inputmode="decimal" autocomplete="off" value="${inp(qty)}"><i>g</i></span></label>
    ${onPick ? '' : mealSelect(meal)}</div>
    <div class="chips" id="quick"></div><dl class="macros plain" id="prev"></dl>
    ${src === 'perso' ? h`<button class="link" data-act="editFood">Modifier la fiche de cet aliment</button>` : src === 'plat' && !onPick ? h`<button class="link" data-act="editDish">Modifier la recette de ce plat</button>` : ''}`,
    { foot: h`${entry ? h`<button class="btn quiet danger" data-act="delEntry">Supprimer</button>` : ''}<button class="btn main" data-act="saveEntry">${entry ? 'Enregistrer' : onPick ? 'Ajouter cet ingrédient' : 'Ajouter au repas'}</button>` });
  const i = qs.sheet.body.querySelector('#qty'); i.addEventListener('input', preview); i.addEventListener('focus', () => i.select());
  quick(); preview();
}
const mealSelect = meal => h`<label class="field"><span>Repas</span><select id="qmeal">${MEALS.map(([k, n]) => h`<option value="${k}" ${k === meal ? h`selected` : ''}>${n}</option>`)}</select></label>`;
function quick() {
  const p = qs.food.portion, l = p ? (qs.food.src === 'plat' ? [[p / 2, '½ portion'], [p, '1 portion'], [p * 2, '2 portions']] : [[p, `1 portion (${fmt(p, 1)} g)`]]) : [];
  qs.sheet.body.querySelector('#quick').innerHTML = h`${[...l, ...[50, 100, 150, 200].map(v => [v, `${v} g`])].map(([v, n]) => h`<button data-act="setQty" data-v="${+(+v).toFixed(1)}">${n}</button>`)}`;
}
const macroLine = (n, q) => h`${['kcal', ...MACROS].map(k => h`<div class="${k}"><dt>${N[k].n}</dt><dd><b>${n[k] == null ? '–' : fmt(n[k] * q / 100, k === 'kcal' ? 0 : 1)}</b> ${k === 'kcal' ? '' : 'g'}</dd></div>`)}`;
function preview() { qs.sheet.body.querySelector('#prev').innerHTML = macroLine(qs.food.n, parseNum(qs.sheet.body.querySelector('#qty').value) || 0); }
on({
  setQty(el) { qs.sheet.body.querySelector('#qty').value = inp(+el.dataset.v); preview(); },
  saveEntry() {
    const el = qs.sheet.body.querySelector('#qty'), qty = readNum(el, 10000), to = qs.sheet.body.querySelector('#qmeal')?.value, { food, entry, meal, onPick } = qs;
    if (qty === undefined) return;
    if (!qty) { el.setAttribute('aria-invalid', true); toast('Indique une quantité en grammes.'); return; }
    if (onPick) { onPick(food, qty); qs.sheet.close(); toast(`${food.name} ajouté`); return; }
    if (!entry) { const p = P(); qs.sheet.close(); p.sheet?.close(); addTo(to, food, qty); if (app.tab === 'add') { page.meal = to; app.render(); } return; }
    saveDay(d => {
      const e = { id: entry.id, foodId: food.id, name: food.name, brand: food.brand, qty, n: food.n }, list = d.food[meal] || [];
      if (to === meal) list[list.findIndex(x => x.id === entry.id)] = e;
      else { d.food[meal] = list.filter(x => x.id !== entry.id); (d.food[to] ||= []).push(e); }
    });
    qs.sheet.close(); app.render(); toast('Enregistré');
  },
  delEntry() {
    const { entry, meal } = qs, date = app.date, i = day(date).food[meal].findIndex(x => x.id === entry.id);
    saveDay(d => d.food[meal].splice(i, 1)); qs.sheet.close(); app.render();
    toast('Aliment retiré', () => { saveDay(d => (d.food[meal] ||= []).splice(i, 0, entry), date); app.render(); });
  },
});

/* ---------- Repas préparé : aperçu avant ajout ---------- */
let mc = null;
function openMealCard(f, meal) {
  mc = { f }; mc.sheet = sheet(f.name, h`<ul class="rows foods">${f.items.map(e => h`<li class="line"><span class="em" aria-hidden="true">${emoji(e)}</span><span class="t">${e.name}<small>${fmt(e.qty, 1)} g</small></span><span class="v">${fmt(e.n.kcal * e.qty / 100)}</span></li>`)}</ul>
    <dl class="macros plain">${macroLine(f.n, f.portion)}</dl>${mealSelect(meal)}`, { foot: h`<button class="btn quiet" data-act="editMeal">Modifier</button><button class="btn main" data-act="addMealNow">Ajouter le repas</button>` });
}
on({
  editMeal() { mc.sheet.close(); openCompose('repas', mc.f); },
  addMealNow() { const p = P(), to = mc.sheet.body.querySelector('#qmeal').value; mc.sheet.close(); p.sheet?.close(); addTo(to, mc.f, mc.f.portion); if (app.tab === 'add') { page.meal = to; app.render(); } },
});

/* ---------- Composer un plat ou un repas ---------- */
let dc = null; // { kind, f, name, items, portions, cooked, sheet }
export function openCompose(kind, f, items) {
  dc = { kind, f, name: f?.name || '', items: structuredClone(items || f?.items || []), portions: f?.portions || 1, cooked: f?.cooked || null };
  const what = kind === 'plat' ? 'plat' : 'repas';
  dc.sheet = sheet(`${f ? 'Modifier le' : 'Créer un'} ${what}`, '', { full: true, onClose() { dc = null; }, foot: h`${f ? h`<button class="btn quiet danger" data-act="delFood">Supprimer</button>` : ''}<button class="btn main" data-act="saveCompose">Enregistrer le ${what}</button>` });
  if (f) ff = { food: f, sheet: dc.sheet };
  drawCompose();
}
const readName = () => { const i = dc.sheet.body.querySelector('#dname'); if (i) dc.name = i.value.trim(); };
function drawCompose() {
  const plat = dc.kind === 'plat'; readName();
  dc.sheet.set(h`<label class="field"><span>Nom</span><input id="dname" type="text" data-chg="dcName" autocomplete="off" value="${dc.name}" placeholder="${plat ? 'Chili, gratin de pâtes…' : 'Petit-déj. de semaine…'}"></label>
    <h3>${plat ? 'Ingrédients' : 'Aliments'}</h3>${dc.items.length ? h`<ul class="rows foods">${dc.items.map((e, i) => h`<li class="line"><span class="em" aria-hidden="true">${emoji(e)}</span><span class="t">${e.name}</span><span class="unit"><input inputmode="decimal" autocomplete="off" data-chg="dcQty" data-i="${i}" value="${inp(e.qty)}" aria-label="Quantité de ${e.name} en grammes"><i>g</i></span><button class="ib" data-act="dcRm" data-i="${i}" aria-label="Retirer ${e.name}">${icon('x')}</button></li>`)}</ul>` : h`<p class="hint">${plat ? 'Ajoute les ingrédients de toute la recette, avec leur poids.' : 'Ajoute les aliments que tu manges ensemble, avec leur quantité.'}</p>`}
    <button class="btn wide" data-act="dcAdd">${icon('plus')}Ajouter ${plat ? 'un ingrédient' : 'un aliment'}</button>
    ${plat ? h`<div class="duo"><label class="field"><span>Nombre de portions</span><input inputmode="decimal" data-chg="dcPortions" value="${inp(dc.portions)}"></label><label class="field"><span>Poids une fois cuit</span><span class="unit"><input inputmode="decimal" data-chg="dcCooked" value="${inp(dc.cooked)}" placeholder="facultatif"><i>g</i></span></label></div><p class="hint">Le riz ou les pâtes prennent du poids à la cuisson, la viande en perd. Pèse le plat fini pour que tes portions soient justes.</p>` : ''}
    <div id="dtot"></div>`);
  dcTotal();
}
function dcTotal() {
  const box = dc.sheet.body.querySelector('#dtot'); if (!dc.items.length) { box.innerHTML = ''; return; }
  const c = compose(dc.items, dc.portions, dc.cooked);
  box.innerHTML = h`<h3>${dc.kind === 'plat' ? `Une portion (${fmt(c.portion)} g)` : 'Total du repas'}</h3><dl class="macros plain">${macroLine(c.n, c.portion)}</dl>`;
}
on({
  newDish: () => openCompose('plat'), newMeal: () => openCompose('repas'),
  editDish() { const f = S.foods.get(qs.food.id); qs.sheet.close(); openCompose('plat', f); },
  dcAdd: () => openPicker(null, (f, qty) => { dc.items.push(entryOf(f, qty)); drawCompose(); }),
  dcRm(el) { dc.items.splice(el.dataset.i, 1); drawCompose(); },
  saveCompose() {
    readName();
    const { kind, f, items, portions, cooked, name } = dc, i = dc.sheet.body.querySelector('#dname');
    if (dc.sheet.body.querySelector('[aria-invalid=true]:not(#dname)')) return toast('Corrige la valeur encadrée en rouge.');
    if (!name) { i.setAttribute('aria-invalid', true); i.focus(); return toast(`Donne un nom à ce ${kind}.`); }
    if (!items.length) return toast('Ajoute au moins un aliment.');
    const { n, portion } = compose(items, portions, cooked);
    put('foods', { ...f, _s: undefined, id: f?.id || 'me:' + uid(), src: kind, name, brand: '', items, n, portion, lastQty: f?.portion === portion ? f.lastQty : undefined, ...(kind === 'plat' && { portions, cooked }) });
    dc.sheet.close(); const p = P(); if (!p.onPick) p.tab = kind; refresh();
    toast(kind === 'plat' ? 'Plat enregistré' : 'Repas enregistré');
  },
});
const dcNum = (k, max, min) => el => { const v = readNum(el, max); if (v === undefined) return; if (min && !v) { el.setAttribute('aria-invalid', true); return toast('Entre un nombre plus grand que zéro.'); } dc[k] = v || null; dcTotal(); };
onChange({
  dcName(el) { dc.name = el.value.trim(); if (dc.name) el.removeAttribute('aria-invalid'); },
  dcQty(el) { const v = readNum(el, 10000); if (v === undefined) return; if (!v) { el.setAttribute('aria-invalid', true); return toast('Indique une quantité en grammes.'); } dc.items[el.dataset.i].qty = v; dcTotal(); },
  dcPortions: dcNum('portions', 100, true), dcCooked: dcNum('cooked', 50000),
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
  newFood: () => openFood(null, isCode(P().q) ? '' : P().q),
  editFood() { const f = S.foods.get(qs.food.id); qs.sheet.close(); openFood(f); },
  delFood() { const f = ff.food; del('foods', f.id); ff.sheet.close(); refresh(); toast(`${f.name} : supprimé de ta liste`, () => { put('foods', f); refresh(); }); },
  saveFood() {
    const b = ff.sheet.body, name = b.querySelector('#fname'), n = {};
    if (!name.value.trim()) { name.setAttribute('aria-invalid', true); name.focus(); toast('Donne un nom à cet aliment.'); return; }
    for (const i of b.querySelectorAll('[data-n]')) { const v = readNum(i, 1e5); if (v === undefined) { i.closest('details')?.setAttribute('open', ''); i.focus(); return; } if (v != null) n[i.dataset.n] = v; }
    if (n.kcal == null) { const i = b.querySelector('[data-n=kcal]'); i.setAttribute('aria-invalid', true); i.focus(); toast('Indique les calories pour 100 g.'); return; }
    const portion = readNum(b.querySelector('#fportion'), 1e4); if (portion === undefined) return;
    const f = { ...ff.food, id: ff.food?.id || 'me:' + uid(), src: 'perso', name: name.value.trim(), brand: b.querySelector('#fbrand').value.trim(), portion: portion || null, n };
    delete f._s; put('foods', f); const fresh = !ff.food; ff.sheet.close();
    refresh(); const p = P(); if (fresh && (p.sheet || app.tab === 'add')) openQty(f, p);
    toast('Aliment enregistré');
  },
});
