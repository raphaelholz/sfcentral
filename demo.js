// Données fictives pour ?demo, dans une base séparée des vraies données.
import { S, putMany, put, uid } from './db.js';
import { addDays, compose } from './calc.js';
import { STARTERS } from './exercises.js';
import { today } from './ui.js';
const pick = ({ n, portion }) => ({ n, portion });
export async function seed(ciqual) {
  if (S.days.size) return;
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, r = (a, b) => a + rnd() * (b - a);
  const f = re => ciqual.find(x => re.test(x.name)), e = (x, qty) => x && { id: uid(), foodId: x.id, name: x.name, brand: '', qty: Math.round(qty / 5) * 5, n: x.n };
  const av = f(/^Flocons d'avoine$/), ba = f(/^Banane, chair/), po = f(/^Poulet, filet sans peau grill/), ri = f(/^Riz blanc, cuit/), hu = f(/^Huile d'olive/), br = f(/^Brocoli.*cuit/), sa = f(/^Saumon.*cuit/), oe = f(/^Oeuf dur/), fb = f(/^Fromage blanc/), am = f(/^Amande/), pt = f(/^Pomme de terre.*cuite/);
  const notes = { 9: 'Restaurant entre amis', 23: 'Nuit courte, beaucoup de stress', 41: 'Week-end en voyage, pas de balance', 66: 'Repas de famille', 88: 'Reprise après un rhume' }, days = [];
  for (let i = 119; i >= 0; i--) {
    const big = notes[i] && i !== 23 ? 1.5 : 1, k = big * r(.88, 1.1), skip = i === 41 || i === 40;
    days.push({ id: addDays(today(), -i), weight: skip ? null : +(82.2 + i * .042 + Math.sin(i / 6) * .35 + r(-.5, .5) + (notes[i + 1] ? .8 : 0)).toFixed(1), steps: Math.round(r(5200, 13500)), note: notes[i] || '',
      food: { pdj: [e(av, 80), e(fb, 200 * k), e(ba, 120)], dej: [e(po, 170 * k), e(ri, 250 * k), e(br, 150), e(hu, 10)], col: [e(am, 25 * k), e(oe, 110)], din: i === 0 ? [] : [e(sa, 150 * k), e(pt, 260 * k), e(hu, 10)] } });
    for (const m in days.at(-1).food) days.at(-1).food[m] = days.at(-1).food[m].filter(Boolean);
  }
  const tpls = STARTERS.map(([name, it]) => ({ id: uid(), name, items: it.map(([ex, sets, reps]) => ({ ex, sets, reps })) }));
  const base = { dc: 80, dih: 28, deh: 22, el: 10, ep: 27.5, tract: 0, rb: 70, th: 60, pdr: 40, ch: 14, sq: 100, sdr: 90, le: 55, lca: 40, md: 80 }, wos = [];
  for (let i = 118, n = 0; i >= 0; i -= n % 3 ? 2 : 1, n++) { const t = tpls[n % 3], p = (118 - i) / 118;
    wos.push({ id: uid(), at: n, date: addDays(today(), -i), name: t.name, note: '', items: t.items.map(it => ({ ex: it.ex, reps: it.reps, sets: Array.from({ length: it.sets }, (_, j) => ({ w: Math.round(base[it.ex] * (1 + p * .16) / 2.5) * 2.5, r: Math.max(4, parseInt(it.reps) + Math.round(r(0, 2.4)) - (j > 1 ? 1 : 0)), ok: true })) })) }); }
  // Séances récentes façon « top set », avec un superset
  tpls[0].items[4].ss = true; for (const w of wos.slice(-9)) { w.items.forEach(it => { it.n = it.sets.length; it.sets = [it.sets[0]]; }); if (w.name === 'Push') w.items[4].ss = true; }
  wos.at(-1).note = 'Bonne séance, garder les mêmes charges';
  const items = [e(av, 80), e(fb, 200), e(ba, 120)].filter(Boolean), dish = [e(po, 600), e(ri, 900), e(br, 500), e(hu, 30)].filter(Boolean);
  await putMany('foods', [{ id: 'me:repas', src: 'repas', name: 'Petit-déj. de semaine', brand: '', items, last: 2, ...pick(compose(items)) }, { id: 'me:plat', src: 'plat', name: 'Poulet riz brocoli', brand: '', items: dish, portions: 4, cooked: null, last: 1, ...pick(compose(dish, 4)) }]);
  await putMany('days', days); await putMany('tpls', tpls); await putMany('wos', wos);
  await put('settings', { id: 'main', goal: 'perte', targetWeight: 80, goals: [{ from: '0000-01-01', kcal: 2500, steps: 8000 }, { from: addDays(today(), -20), kcal: 2300, steps: 9500 }], prot: 180, carb: 230, fat: 70, fiber: 30, volMin: 10, volMax: 20 });
}
