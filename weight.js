import { S, day, put, settings, goalOn } from './db.js';
import { signed as sg, budgetView, goalInput } from './steps.js';
import { addDays, dateRange, avg7, weeklyPace, dayKcal, daysBetween, monday } from './calc.js';
import { h, fmt, inp, on, onChange, app, dateNav, readNum, segmented, dShort, today, icon } from './ui.js';
import { timeChart } from './charts.js';

const w = d => S.days.get(d)?.weight ?? null;
let range = '30', animate = true, shown = 30;
const signed = (v, d = 1) => sg(v, d);
const GOALS = { perte: 'Perte de poids', maintien: 'Maintien', prise: 'Prise de masse' };

export function render() {
  const d = day(app.date), g = settings();
  return h`<section class="stage">${dateNav()}
    <div class="entry">
      <label class="weigh"><span>Poids du matin</span><span class="unit"><input inputmode="decimal" autocomplete="off" data-chg="dayNum" data-k="weight" data-max="400" value="${inp(d.weight)}" placeholder="–"><i>kg</i></span></label>
      <label class="weigh small"><span>Pas</span><span class="unit"><input inputmode="numeric" autocomplete="off" data-chg="dayNum" data-k="steps" data-max="200000" value="${d.steps == null ? '' : fmt(d.steps)}" placeholder="–"></span>${goalOn(app.date).steps ? h`<small>objectif ${fmt(goalOn(app.date).steps)}</small>` : ''}</label>
      <button class="btn import" data-act="importSteps">Importer les pas de l’iPhone</button>
      <label class="notef"><span>Commentaire</span><textarea rows="2" data-chg="dayNote" placeholder="Restaurant, nuit courte, voyage…">${d.note}</textarea></label>
      <p class="saved" id="saved" role="status"></p>
    </div></section>
  <section class="stage budget" id="budget">${budgetView(app.date)}</section>
  <section class="stage charts"><div id="wstats">${stats()}</div>
    ${segmented('range', [['30', '30 j'], ['90', '3 mois'], ['365', '1 an'], ['all', 'Tout']], range, 'Période affichée')}
    <p class="readout" id="read" aria-live="polite"></p>
    <div class="legend"><span><i class="k dot"></i>pesée</span><span><i class="k line"></i>moyenne sur 7 jours</span><span><i class="k flag"></i>commentaire</span><span><i class="k ref"></i>objectif</span></div>
    <div id="chart"></div></section>
  <section class="block"><header><h2>Objectifs</h2><button class="btn quiet" data-act="settings">Modifier</button></header>${goals(g)}</section>
  <section class="block"><h2>Journal</h2><div id="journal">${journal()}</div></section>`;
}
function goals(g) {
  const cur = avg7(w, today()) ?? lastWeight(), gap = g.targetWeight && cur ? g.targetWeight - cur : null;
  if (!g.goal && !g.kcal && !g.steps && !g.targetWeight) return h`<p class="empty">Choisis un objectif général, un nombre de calories et un nombre de pas : ils s’afficheront sur les graphiques.</p>`;
  return h`<dl class="goals"><div><dt>Général</dt><dd>${GOALS[g.goal] || 'À définir'}</dd></div>
    <div><dt>Poids visé</dt><dd>${g.targetWeight ? `${fmt(g.targetWeight, 1)} kg` : 'À définir'}${gap != null ? h`<small>${Math.abs(gap) < .1 ? 'atteint' : `${signed(gap)} kg à faire`}</small>` : ''}</dd></div>
    <div><dt>Calories par jour</dt><dd>${g.kcal ? fmt(g.kcal) + ' kcal' : 'À définir'}</dd></div><div><dt>Pas par jour</dt><dd>${g.steps ? fmt(g.steps) : 'À définir'}</dd></div></dl>`;
}
const sorted = () => [...S.days.values()].filter(d => d.id <= today()).sort((a, b) => a.id < b.id ? -1 : 1);
const lastWeight = () => sorted().findLast(d => d.weight != null)?.weight ?? null;
function span() {
  const all = sorted().filter(d => d.weight != null || d.steps != null || d.note || dayKcal(d) != null);
  const end = today(), first = all[0]?.id ?? end;
  let from = range === 'all' ? first : addDays(end, 1 - range);
  // Pas de grand vide à gauche quand le suivi vient de commencer
  if (from < first) from = first;
  if (daysBetween(from, end) < 13) from = addDays(end, -13);
  return [from, end];
}
function stats() {
  const [from, end] = span(), pts = dateRange(from, end).map(d => [d, w(d)]).filter(p => p[1] != null);
  const now = avg7(w, end) ?? pts.at(-1)?.[1], start = pts.length ? avg7(w, pts[0][0]) : null, pace = weeklyPace(pts.filter(p => p[0] > addDays(end, -28)));
  return h`<dl class="figures"><div><dt>Moyenne 7 jours</dt><dd>${now == null ? '–' : fmt(now, 1, 1) + ' kg'}</dd></div><div><dt>Sur la période</dt><dd>${pts.length > 1 ? signed(now - start) + ' kg' : '–'}</dd></div><div><dt>Rythme actuel</dt><dd>${pace == null ? '–' : h`${signed(pace, 2)} kg<small>par semaine</small>`}</dd></div></dl>`;
}
function journal() {
  const l = sorted().reverse().map(d => ({ ...d, kcal: dayKcal(d) })).filter(d => d.weight != null || d.steps != null || d.note || d.kcal != null);
  if (!l.length) return h`<p class="empty">Tes pesées, tes pas et tes commentaires s’afficheront ici, jour après jour.</p>`;
  return h`<ul class="rows log">${l.slice(0, shown).map(d => h`<li><button data-act="goDay" data-d="${d.id}"><span class="t">${dShort(d.id)}${d.note ? h`<small class="n">${d.note}</small>` : ''}</span><span class="v">${d.weight == null ? '–' : fmt(d.weight, 2, 1) + ' kg'}<small>${[d.kcal != null && fmt(d.kcal) + ' kcal', d.steps != null && fmt(d.steps) + ' pas'].filter(Boolean).join(', ')}</small></span></button></li>`)}</ul>
    ${l.length > shown ? h`<button class="btn quiet wide" data-act="moreDays">Afficher plus de jours</button>` : ''}`;
}

export function after() {
  const host = document.getElementById('chart'); if (!host) return;
  const g = settings(), [from, end] = span(); let dates = dateRange(from, end);
  const weekly = dates.length > 120; // au-delà, une barre par semaine reste lisible
  const mean = (list, f) => { const v = list.map(f).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b) / v.length : null; };
  const kc = d => S.days.has(d) ? dayKcal(S.days.get(d)) : null, st = d => S.days.get(d)?.steps ?? null, nt = d => S.days.get(d)?.note || '';
  let groups = dates.map(d => [d]);
  if (weekly) { const m = new Map(); dates.forEach(d => { const k = monday(d); m.has(k) ? m.get(k).push(d) : m.set(k, [d]); }); groups = [...m.values()]; dates = groups.map(x => x[0]); }
  const we = groups.map(x => mean(x, w)), av = groups.map(x => { const l = x.findLast(d => w(d) != null); return l ? avg7(w, l) : null; });
  const ka = groups.map(x => mean(x, kc)), sa = groups.map(x => mean(x, st)), no = groups.map(x => x.map(nt).filter(Boolean));
  const kg = groups.map(x => mean(x, d => goalOn(d).kcal)), sgl = groups.map(x => mean(x, d => goalOn(d).steps)), lab = a => a.at(-1) && `Objectif ${fmt(a.at(-1))}`;
  const read = document.getElementById('read');
  read.textContent = 'Touche le graphique pour lire un jour précis.';
  const per = weekly ? ', moyenne par semaine' : '';
  timeChart(host, { dates, animate, label: 'Évolution du poids, des calories et des pas. Les valeurs sont aussi dans le journal ci-dessous.',
    panels: [
      { title: 'Poids (kg)', h: innerWidth > 900 ? 300 : 230, series: [{ v: we, cls: 's-dot', kind: 'dot' }, { v: av, cls: 's-line', area: true }], ref: g.targetWeight && { v: g.targetWeight, label: `Objectif ${fmt(g.targetWeight, 1)} kg` }, flags: no.map(x => x.length), empty: 'Ta première pesée lancera la courbe.' },
      { title: `Calories${per}`, h: 110, zero: true, series: [{ v: ka, cls: 's-kcal', kind: 'bar' }], goal: { v: kg, label: lab(kg) }, empty: 'Remplis tes repas pour voir tes calories.' },
      { title: `Pas${per}`, h: 110, zero: true, series: [{ v: sa, cls: 's-steps', kind: 'bar' }], goal: { v: sgl, label: lab(sgl) }, empty: 'Note tes pas pour voir ton activité.' }],
    onPick: i => { read.innerHTML = h`<b>${weekly ? 'Semaine du ' : ''}${dShort(dates[i])}</b> ${[we[i] != null && `${fmt(we[i], weekly ? 1 : 2, 1)} kg`, av[i] != null && `moyenne ${fmt(av[i], 1, 1)} kg`, ka[i] != null && `${fmt(ka[i])} kcal${kg[i] ? ` sur ${fmt(kg[i])}` : ''}`, sa[i] != null && `${fmt(sa[i])} pas${sgl[i] ? ` sur ${fmt(sgl[i])}` : ''}`].filter(Boolean).join(', ') || 'rien de noté'}${no[i].length ? h`<span>${icon('note')}${no[i].join(' / ')}</span>` : ''}`; } });
  animate = false;
}
// Mise à jour partielle : le champ suivant garde le clavier ouvert
function refresh() { document.getElementById('wstats').innerHTML = stats(); document.getElementById('journal').innerHTML = journal(); document.getElementById('budget').innerHTML = budgetView(app.date); after(); }
const saved = () => { const s = document.getElementById('saved'); s.textContent = 'Enregistré'; clearTimeout(saved.t); saved.t = setTimeout(() => { s.textContent = ''; }, 2000); };
export const resetAnim = () => { animate = true; };
onChange({
  dayNum(el) {
    const v = readNum(el, +el.dataset.max); if (v === undefined) return;
    const d = structuredClone(day(app.date)); d[el.dataset.k] = el.dataset.k === 'steps' && v != null ? Math.round(v) : v;
    if (el.dataset.k === 'weight' && v === 0) d.weight = null, el.value = '';
    put('days', d); saved(); refresh();
  },
  dayNote(el) { const d = structuredClone(day(app.date)); d.note = el.value.trim(); put('days', d); saved(); refresh(); },
});
on({
  range(el) { range = el.dataset.v; animate = true; el.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); document.getElementById('wstats').innerHTML = stats(); after(); },
  goDay(el) { app.date = el.dataset.d; app.render(); scrollTo(0, 0); },
  moreDays() { shown += 60; document.getElementById('journal').innerHTML = journal(); },
});
