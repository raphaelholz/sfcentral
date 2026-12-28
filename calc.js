// Calculs purs : aucune dépendance au navigateur, testés dans tests/calc.test.mjs

/* ---------- Dates (chaînes locales AAAA-MM-JJ) ---------- */
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const monday = s => addDays(s, -((toDate(s).getDay() + 6) % 7));
export const dateRange = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };

/* ---------- Nombres saisis ---------- */
export const parseNum = s => {
  const t = String(s ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (!/^\d*\.?\d*$/.test(t) || !/\d/.test(t)) return null;
  return parseFloat(t);
};

/* ---------- Nutrition ---------- */
// ref : valeur de référence UE (règlement 1169/2011) ; max : repère à ne pas dépasser
export const NUTRIENTS = [
  { k: 'kcal', n: 'Calories', u: 'kcal', off: 'energy-kcal' },
  { k: 'prot', n: 'Protéines', u: 'g', off: 'proteins' },
  { k: 'carb', n: 'Glucides', u: 'g', off: 'carbohydrates' },
  { k: 'fat', n: 'Lipides', u: 'g', off: 'fat' },
  { k: 'fiber', n: 'Fibres', u: 'g', off: 'fiber' },
  { k: 'sugar', n: 'Sucres', u: 'g', off: 'sugars', g: 'Détail des macros', max: 90 },
  { k: 'sat', n: 'Acides gras saturés', u: 'g', off: 'saturated-fat', g: 'Détail des macros', max: 20 },
  { k: 'mono', n: 'Acides gras mono-insaturés', u: 'g', off: 'monounsaturated-fat', g: 'Détail des macros' },
  { k: 'poly', n: 'Acides gras poly-insaturés', u: 'g', off: 'polyunsaturated-fat', g: 'Détail des macros' },
  { k: 'chol', n: 'Cholestérol', u: 'mg', off: 'cholesterol', g: 'Détail des macros' },
  { k: 'salt', n: 'Sel', u: 'g', off: 'salt', g: 'Détail des macros', max: 6 },
  { k: 'va', n: 'Vitamine A', u: 'µg', off: 'vitamin-a', g: 'Vitamines', ref: 800 },
  { k: 'b1', n: 'Vitamine B1', u: 'mg', off: 'vitamin-b1', g: 'Vitamines', ref: 1.1 },
  { k: 'b2', n: 'Vitamine B2', u: 'mg', off: 'vitamin-b2', g: 'Vitamines', ref: 1.4 },
  { k: 'b3', n: 'Vitamine B3', u: 'mg', off: 'vitamin-pp', g: 'Vitamines', ref: 16 },
  { k: 'b5', n: 'Vitamine B5', u: 'mg', off: 'pantothenic-acid', g: 'Vitamines', ref: 6 },
  { k: 'b6', n: 'Vitamine B6', u: 'mg', off: 'vitamin-b6', g: 'Vitamines', ref: 1.4 },
  { k: 'b9', n: 'Vitamine B9', u: 'µg', off: 'vitamin-b9', g: 'Vitamines', ref: 200 },
  { k: 'b12', n: 'Vitamine B12', u: 'µg', off: 'vitamin-b12', g: 'Vitamines', ref: 2.5 },
  { k: 'vc', n: 'Vitamine C', u: 'mg', off: 'vitamin-c', g: 'Vitamines', ref: 80 },
  { k: 'vd', n: 'Vitamine D', u: 'µg', off: 'vitamin-d', g: 'Vitamines', ref: 5 },
  { k: 've', n: 'Vitamine E', u: 'mg', off: 'vitamin-e', g: 'Vitamines', ref: 12 },
  { k: 'vk', n: 'Vitamine K', u: 'µg', off: 'vitamin-k', g: 'Vitamines', ref: 75 },
  { k: 'ca', n: 'Calcium', u: 'mg', off: 'calcium', g: 'Minéraux', ref: 800 },
  { k: 'cu', n: 'Cuivre', u: 'mg', off: 'copper', g: 'Minéraux', ref: 1 },
  { k: 'fe', n: 'Fer', u: 'mg', off: 'iron', g: 'Minéraux', ref: 14 },
  { k: 'iod', n: 'Iode', u: 'µg', off: 'iodine', g: 'Minéraux', ref: 150 },
  { k: 'mg', n: 'Magnésium', u: 'mg', off: 'magnesium', g: 'Minéraux', ref: 375 },
  { k: 'mn', n: 'Manganèse', u: 'mg', off: 'manganese', g: 'Minéraux', ref: 2 },
  { k: 'p', n: 'Phosphore', u: 'mg', off: 'phosphorus', g: 'Minéraux', ref: 700 },
  { k: 'k', n: 'Potassium', u: 'mg', off: 'potassium', g: 'Minéraux', ref: 2000 },
  { k: 'se', n: 'Sélénium', u: 'µg', off: 'selenium', g: 'Minéraux', ref: 55 },
  { k: 'zn', n: 'Zinc', u: 'mg', off: 'zinc', g: 'Minéraux', ref: 10 },
];
export const MACROS = ['prot', 'carb', 'fat', 'fiber'];

// Totaux + nombre d'aliments pour lesquels la valeur est connue (une donnée absente n'est pas un zéro)
export function sumEntries(entries) {
  const total = {}, known = {};
  for (const e of entries) for (const { k } of NUTRIENTS) {
    const v = e.n[k];
    if (v == null) continue;
    total[k] = (total[k] || 0) + v * e.qty / 100;
    known[k] = (known[k] || 0) + 1;
  }
  return { total, known, count: entries.length };
}
// Plat ou repas composé : valeurs ramenées à 100 g. `cooked` : poids une fois cuit, s'il diffère de la somme des ingrédients
export function compose(items, portions = 1, cooked = null) {
  const total = sumEntries(items).total, weight = cooked || items.reduce((a, e) => a + e.qty, 0);
  return { total, weight, portion: +(weight / portions).toFixed(1), n: Object.fromEntries(Object.entries(total).map(([k, v]) => [k, +(v / weight * 100).toFixed(4)])) };
}
export const MEALS = [['pdj', 'Petit-déjeuner'], ['dej', 'Déjeuner'], ['col', 'Collation'], ['din', 'Dîner']];
export const dayEntries = day => MEALS.flatMap(([m]) => day?.food?.[m] || []);
// null si rien n'est saisi : un jour vide ne compte pas comme un jour à 0 kcal
export const dayKcal = day => { const e = dayEntries(day); return e.length ? sumEntries(e).total.kcal || 0 : null; };

const UNIT = { g: 1, mg: 1e3, 'µg': 1e6 };
export function offToFood(p) {
  const nt = p.nutriments || {}, n = {};
  for (const d of NUTRIENTS) {
    const v = Number.parseFloat(nt[d.off + '_100g']);
    if (Number.isFinite(v) && v >= 0) n[d.k] = +(v * (UNIT[d.u] || 1)).toPrecision(4);
  }
  if (n.kcal == null) { const kj = Number.parseFloat(nt['energy-kj_100g'] ?? nt.energy_100g); if (Number.isFinite(kj)) n.kcal = Math.round(kj / 4.184); }
  const name = p.product_name_fr || p.product_name;
  if (!name || n.kcal == null) return null;
  const brand = (Array.isArray(p.brands) ? p.brands : String(p.brands || '').split(',')).map(b => b.replace(/^\w\w:/, '').trim()).filter(Boolean)[0] || '';
  const portion = Number.parseFloat(p.serving_quantity);
  return { id: 'off:' + p.code, src: 'off', name: String(name), brand, n, portion: portion > 0 ? portion : null };
}

/* ---------- Recherche d'aliments ---------- */
export const norm = s => String(s).toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const stem = w => w.length > 3 ? w.replace(/[sx]$/, '') : w;
export function searchFoods(list, query, limit = 15) {
  const qs = norm(query).split(/[^a-z0-9%]+/).filter(w => w && !['de', 'du', 'des', 'la', 'le', 'les', 'a', 'au', 'aux', 'd', 'l', 'et'].includes(w)).map(stem);
  if (!qs.length) return [];
  const out = [];
  for (const f of list) {
    const text = f._s ??= norm(f.name + ' ' + (f.brand || ''));
    let score = 0, ok = true;
    qs.forEach((q, i) => {
      const at = text.search(new RegExp('(^|[^a-z0-9])' + q.replace(/%/g, '\\%')));
      if (at < 0) { ok = false; return; }
      if (at === 0) score += i === 0 ? 40 : 15;
      const after = text[text.indexOf(q, at) + q.length];
      if (!after || /[^a-z0-9]/.test(after) || /^[sx]?([^a-z0-9]|$)/.test(text.slice(text.indexOf(q, at) + q.length))) score += 12;
      score -= Math.min(at, 40) / 4;
    });
    if (ok) out.push([score - text.length / 6 + Math.min(f.used || 0, 20) * 3, f]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
}

/* ---------- Poids ---------- */
// Moyenne des pesées sur les 7 jours finissant à `date`
export function avg7(get, date) {
  let s = 0, c = 0;
  for (let i = 0; i < 7; i++) { const w = get(addDays(date, -i)); if (w != null) { s += w; c++; } }
  return c ? s / c : null;
}
// Pente en kg/semaine par régression linéaire ; null si moins de 5 pesées ou moins de 10 jours couverts
export function weeklyPace(points) {
  if (points.length < 5) return null;
  const x0 = points[0][0], xs = points.map(p => daysBetween(x0, p[0])), ys = points.map(p => p[1]);
  if (xs.at(-1) - xs[0] < 10) return null;
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let a = 0, b = 0;
  xs.forEach((x, i) => { a += (x - mx) * (ys[i] - my); b += (x - mx) ** 2; });
  return 7 * a / b;
}

/* ---------- Musculation ---------- */
export const MUSCLES = ['Pectoraux', 'Dos', 'Épaules', 'Trapèzes', 'Biceps', 'Triceps', 'Avant-bras', 'Abdos', 'Quadriceps', 'Ischios', 'Fessiers', 'Mollets'];
export const isWork = s => !!s.ok && !s.warm && s.r > 0;          // série de travail validée
export const oneRM = (w, r) => r <= 1 ? w : w * (1 + r / 30);      // formule d'Epley
// Séries faites sur un exercice. `n` : nombre indiqué à la main quand seule la meilleure série (top set) est notée.
export const setCount = it => { const k = it.sets.filter(isWork).length; return k ? Math.max(k, it.n || 0) : 0; };
export const workSets = wo => wo.items.reduce((n, it) => n + setCount(it), 0);
// Meilleure série : la plus lourde, puis le plus de répétitions
export const topSet = sets => sets.filter(isWork).reduce((a, s) => !a || (s.w || 0) > (a.w || 0) || ((s.w || 0) === (a.w || 0) && s.r > a.r) ? s : a, null);
// Écart avec la dernière fois. sens : 1 mieux, -1 moins bien, 0 pareil (à charge différente, le 1RM estimé tranche)
export function compareSets(cur, prev) {
  const w = +((cur.w || 0) - (prev.w || 0)).toFixed(2), r = cur.r - prev.r;
  const d = w && r && Math.sign(w) !== Math.sign(r) ? +(oneRM(cur.w || 0, cur.r) - oneRM(prev.w || 0, prev.r)).toFixed(2) : w || r;
  return { w, r, sens: Math.sign(d) };
}
// Supersets : `ss` relie un exercice au précédent. Renvoie les positions groupées : [[0], [1, 2], [3]]
export const groups = items => items.reduce((g, it, i) => { it.ss && i ? g.at(-1).push(i) : g.push([i]); return g; }, []);
export function removeItem(items, i) { i = +i; const [x] = items.splice(i, 1); if (items[i] && !x.ss) items[i].ss = false; }
// L'ordre change, mais les liens restent à leur place
export function moveUp(items, i) { i = +i; const a = items[i - 1], b = items[i]; items[i - 1] = { ...b, ss: !!a.ss }; items[i] = { ...a, ss: !!b.ss }; }

// Séries par muscle entre deux dates : 1 pour un muscle principal, 0,5 pour un muscle secondaire
export function volume(workouts, exo, from, to) {
  const v = Object.fromEntries(MUSCLES.map(m => [m, { main: 0, sec: 0 }]));
  for (const wo of workouts) {
    if (wo.date < from || wo.date > to) continue;
    for (const it of wo.items) {
      const e = exo(it.ex), n = setCount(it);
      if (!e || !n) continue;
      e.main.forEach(m => v[m] && (v[m].main += n));
      e.sec.forEach(m => v[m] && (v[m].sec += n / 2));
    }
  }
  return v;
}
// Historique d'un exercice, du plus ancien au plus récent
export function exerciseHistory(workouts, exId) {
  return workouts.filter(w => w.items.some(i => i.ex === exId))
    .map(w => {
      const its = w.items.filter(i => i.ex === exId), sets = its.flatMap(i => i.sets).filter(isWork);
      if (!sets.length) return null;
      return { id: w.id, date: w.date, sets, count: its.reduce((a, i) => a + setCount(i), 0), topW: Math.max(...sets.map(s => s.w || 0)), rm: Math.max(...sets.map(s => oneRM(s.w || 0, s.r))), topR: Math.max(...sets.map(s => s.r)) };
    }).filter(Boolean).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}

/* ---------- Graduations ---------- */
export function ticks(min, max, n = 4) {
  if (max <= min) max = min + 1;
  const raw = (max - min) / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw - 1e-9);
  const out = [];
  for (let i = Math.ceil(min / step - 1e-9); i * step <= max + 1e-9; i++) out.push(+(i * step).toFixed(6));
  return out;
}

/* ---------- Objectifs datés : changer d'objectif ne réécrit pas le passé ---------- */
const DAWN = '0000-01-01', NOGOAL = { kcal: null, steps: null };
export const goalAt = (list, date) => list.findLast(g => g.from <= date) || NOGOAL;
// Aujourd'hui ou plus tard : vaut à partir de ce jour. Jour passé : ne vaut que pour ce jour.
export function setGoal(list, date, today, key, value) {
  let l = (list.length ? list : [{ from: DAWN, ...NOGOAL }]).map(g => ({ ...g }));
  if (l.every(g => g[key] == null)) return l.map(g => ({ ...g, [key]: value })); // tout premier objectif
  const cur = goalAt(l, date), next = addDays(date, 1);
  if (date < today && !l.some(g => g.from === next)) l.push({ ...cur, from: next });
  l = l.filter(g => g.from !== date); l.push({ ...cur, from: date, [key]: value });
  return l.sort((a, b) => a.from < b.from ? -1 : 1);
}

/* ---------- Budget de pas ---------- */
export const BUDGET_DAYS = 7;
/* Chaque jour noté ajoute (pas − objectif). Un surplus éponge d'abord le retard le plus ancien, et inversement.
   Ce qui reste est utilisable les 7 jours suivants puis disparaît. Un jour sans pas notés est ignoré,
   et la journée en cours ne crée pas de retard tant qu'elle n'est pas finie. */
export function stepBudget(rows, goal, asOf, today) {
  let lots = [];
  const expire = d => { lots = lots.filter(l => daysBetween(l.date, d) <= BUDGET_DAYS); };
  for (const [date, steps] of rows) {
    if (date > asOf) break;
    const g = goal(date); if (steps == null || !g) continue;
    expire(date);
    let diff = steps - g; if (date >= today && diff < 0) continue;
    while (diff && lots.length && Math.sign(lots[0].left) !== Math.sign(diff)) {
      const use = Math.min(Math.abs(diff), Math.abs(lots[0].left)) * Math.sign(diff);
      diff -= use; lots[0].left += use; if (!lots[0].left) lots.shift();
    }
    if (diff) lots.push({ date, left: diff, until: addDays(date, BUDGET_DAYS) });
  }
  expire(asOf);
  return { total: lots.reduce((a, l) => a + l.left, 0), lots };
}

/* ---------- Pas collés depuis l'iPhone : « 2026-12-23 8576 » par ligne ---------- */
const MONTHS = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];
export function parseSteps(text, today) {
  const out = new Map(), lines = String(text).split(/[\n\r;]+/).map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    let t = norm(line), date = null, m;
    if (m = t.match(/(\d{4})-(\d{2})-(\d{2})(t\S*)?/)) date = [m[1], m[2], m[3]];
    else if (m = t.match(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/)) date = [m[3], m[2], m[1]];
    else if ((m = t.match(/\b(\d{1,2})(?:er)? ([a-z]{3,9})\.? (\d{4})\b/)) && MONTHS.some(x => m[2].startsWith(x))) date = [m[3], MONTHS.findIndex(x => m[2].startsWith(x)) + 1, m[1]];
    if (date) t = t.replace(m[0], ' '); else if (lines.length > 1) continue;
    const id = date ? date.map((x, i) => String(x).padStart(i ? 2 : 4, '0')).join('-') : today;
    if (date && iso(toDate(id)) !== id || id > today) continue;
    const n = t.replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ').match(/\d[\d\s\u00a0\u202f.,]*/)?.[0].replace(/[\s\u00a0\u202f]/g, '').replace(/[.,]+$/, '');
    if (!n) continue;
    const v = Math.round(/^\d{1,3}([.,]\d{3})+$/.test(n) ? +n.replace(/[.,]/g, '') : parseFloat(n.replace(',', '.')));
    if (v >= 0) out.set(id, (out.get(id) || 0) + v);
  }
  const l = [...out].filter(x => x[1] <= 200000).sort((a, b) => a[0] < b[0] ? -1 : 1);
  // « 7 derniers jours » commence en cours de journée : le jour le plus ancien est incomplet
  return l.length >= 3 ? l.slice(1) : l;
}
