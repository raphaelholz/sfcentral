import { S, day, settings, goalOn, uid } from './db.js';
import { goalInput, fillBar, budget, advice, signed } from './steps.js';
import { NUTRIENTS, MACROS, MEALS, sumEntries, dayEntries, addDays } from './calc.js';
import { saveDay, openPicker, openQty, openCompose } from './add.js';
import { emoji } from './emoji.js';
import { h, fmt, smart, icon, on, toast, app, dateNav } from './ui.js';

const N = Object.fromEntries(NUTRIENTS.map(n => [n.k, n]));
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
    ${list.length ? h`<ul class="rows">${list.map(e => h`<li><button data-act="editEntry" data-m="${m}" data-id="${e.id}"><span class="em" aria-hidden="true">${emoji(e)}</span><span class="t">${e.name}<small>${fmt(e.qty, 1)} g, ${fmt(e.n.prot * e.qty / 100 || 0)} g de protéines</small></span><span class="v">${fmt(e.n.kcal * e.qty / 100)}</span></button></li>`)}</ul>` : ''}
    <div class="actions"><button class="btn" data-act="addFood" data-m="${m}">${icon('plus')}Ajouter</button>${!list.length && prev.length ? h`<button class="btn quiet" data-act="copyMeal" data-m="${m}">Copier la veille</button>` : ''}${list.length > 1 ? h`<button class="btn quiet" data-act="saveMeal" data-m="${m}">Garder ce repas</button>` : ''}</div></section>`;
}
function micro(n, v, known, count) {
  const cap = n.ref || n.max, pct = cap && v != null ? v / cap : null, over = n.max && pct > 1;
  return h`<li><span>${n.n}</span><span class="v">${v == null ? 'Non renseigné' : h`${smart(v)} ${n.u}${known < count ? h` <small>${known}/${count}</small>` : ''}`}</span>
    ${cap ? h`<i class="meter ${over ? 'over' : ''}"><i style="transform:scaleX(${Math.min(1, pct || 0)})"></i></i><small class="pct">${v == null ? '' : n.ref ? `${fmt(pct * 100)} %` : over ? `max ${n.max} g dépassé` : `max ${n.max} g`}</small>` : ''}</li>`;
}

/* ---------- Écriture ---------- */
on({
  copyMeal(el) { const m = el.dataset.m; saveDay(d => { d.food[m] = day(addDays(app.date, -1)).food[m].map(e => ({ ...structuredClone(e), id: uid() })); }); app.render(); toast('Repas de la veille copié'); },
  addFood: el => openPicker(el.dataset.m),
  saveMeal: el => openCompose('repas', null, day(app.date).food[el.dataset.m]),
  editEntry(el) {
    const { m, id } = el.dataset, e = day(app.date).food[m].find(x => x.id === id);
    openQty({ ...e, id: e.foodId, portion: S.foods.get(e.foodId)?.portion, src: S.foods.get(e.foodId)?.src }, { meal: m, entry: e });
  },
});
