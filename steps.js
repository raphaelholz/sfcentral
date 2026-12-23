// Objectifs du jour, budget de pas et import des pas de l'iPhone. Partagé par Alimentation et Poids.
import { S, day, goalOn, saveGoal, putMany } from './db.js';
import { stepBudget, parseSteps, addDays, dateRange, toDate, BUDGET_DAYS } from './calc.js';
import { h, fmt, inp, on, onChange, app, sheet, toast, readNum, today, dShort, dLong, plural } from './ui.js';

export const signed = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d);
export const goalInput = (k, date) => h`<label class="goal"><span>Objectif</span><input inputmode="numeric" autocomplete="off" data-chg="dayGoal" data-g="${k}" value="${goalOn(date)[k] == null ? '' : fmt(goalOn(date)[k])}" placeholder="à fixer" aria-label="${k === 'kcal' ? 'Objectif de calories par jour' : 'Objectif de pas par jour'}"></label>`;
onChange({
  dayGoal(el) {
    const k = el.dataset.g, v = readNum(el, k === 'kcal' ? 2e4 : 2e5); if (v === undefined) return;
    const past = app.date < today(); saveGoal(app.date, k, v ? Math.round(v) : null);
    // Laisse le champ suivant prendre le focus avant de redessiner, puis le lui rend
    setTimeout(() => { const next = document.activeElement?.dataset?.g; app.render(); if (next) document.querySelector(`[data-g=${next}]`)?.focus(); });
    toast(past ? `Objectif modifié pour le ${dShort(app.date)} seulement` : 'Objectif enregistré');
  },
});
// Barre de remplissage. Au-delà de l'objectif, la part en trop passe en rouge après le repère.
export function fillBar(v, goal, cls, over = false) {
  const max = Math.max(goal || 0, v || 0) || 1, main = goal ? Math.min(v, goal) : 0, extra = goal && v > goal ? v - goal : 0;
  return h`<div class="fill ${cls}" role="img" aria-label="${goal ? `${fmt(v / goal * 100)} % de l’objectif` : 'Pas d’objectif fixé'}"><i class="${over ? '' : 'solo'}" style="width:${main / max * 100}%"></i>${extra ? h`<i class="${over ? 'over' : 'more'}" style="width:${extra / max * 100}%"></i>` : ''}</div>`;
}

const rows = () => [...S.days.values()].filter(d => d.steps != null).sort((a, b) => a.id < b.id ? -1 : 1).map(d => [d.id, d.steps]);
const stepGoal = d => goalOn(d).steps;
export const budget = (asOf, list = rows()) => stepBudget(list, stepGoal, asOf, today());
// Pas à faire aujourd'hui pour finir la journée sans retard, budget compris
export function advice(date) {
  const g = stepGoal(date); if (!g || date !== today()) return '';
  const before = budget(date, rows().filter(r => r[0] < date)).total, done = day(date).steps || 0, need = Math.max(0, g - before);
  if (done >= need) return before > 0 && done < g ? 'Avec ton budget, ta journée est déjà couverte.' : 'Objectif du jour atteint.';
  return before ? `Encore ${fmt(need - done)} pas aujourd’hui pour être à l’équilibre, budget compris.` : `Encore ${fmt(need - done)} pas aujourd’hui.`;
}
const short = v => signed(Math.abs(v) >= 1000 ? v / 1000 : v, Math.abs(v) >= 1000 ? 1 : 0) + (Math.abs(v) >= 1000 ? 'k' : '');
export function budgetView(date) {
  if (!stepGoal(date)) return h`<h2>Budget de pas</h2><p class="hint">Fixe un objectif de pas pour lancer ton budget.</p>${goalInput('steps', date)}`;
  const b = budget(date), week = dateRange(addDays(date, -BUDGET_DAYS + 1), date).map(d => { const s = S.days.get(d)?.steps, g = stepGoal(d); return { d, v: s == null || !g ? null : s - g, live: d >= today() && s < g }; });
  const max = Math.max(1, ...week.map(x => Math.abs(x.v || 0)));
  return h`<h2>Budget de pas</h2><div class="headline"><p class="big mid">${signed(b.total)}</p><p>${b.total > 0 ? 'pas d’avance' : b.total < 0 ? 'pas de retard' : 'à l’équilibre'}<br><span>${advice(date)}</span></p></div>
    <ol class="diffs">${week.map(x => h`<li><span class="up">${x.v > 0 ? h`<b>${short(x.v)}</b><i style="height:${x.v / max * 100}%"></i>` : ''}</span><span class="down ${x.live ? 'live' : ''}">${x.v < 0 ? h`<i style="height:${-x.v / max * 100}%"></i><b>${short(x.v)}</b>` : ''}</span><span aria-hidden="true">${toDate(x.d).toLocaleDateString('fr-FR', { weekday: 'short' }).slice(0, 3)}</span><span class="sr">${dLong(x.d)} : ${x.v == null ? 'pas non notés' : signed(x.v) + ' pas' + (x.live ? ', journée en cours' : '')}</span></li>`)}</ol>
    ${b.lots.length ? h`<ul class="lots">${b.lots.map(l => h`<li><b>${signed(l.left)}</b> du ${dShort(l.date)}, ${l.left > 0 ? 'utilisables' : 'à rattraper'} jusqu’au ${dShort(l.until)}</li>`)}</ul>` : ''}
    <details class="how"><summary>Comment ça marche</summary><p class="hint">Chaque jour, l’écart avec ton objectif entre dans le budget. Une avance rembourse d’abord un retard, et un jour plus calme puise dans ton avance. Ce qui reste disparaît au bout de 7 jours. Un jour sans pas notés ne compte pas, et la journée en cours ne crée pas de retard.</p></details>`;
}

/* ---------- Import depuis l'iPhone ---------- */
let im = null;
on({
  importSteps() {
    im = sheet('Pas de l’iPhone', h`<p class="hint">Lance ton raccourci iPhone, puis colle ici : les pas des derniers jours se remplissent d’un coup.</p>
      ${navigator.clipboard?.readText ? h`<button class="btn main wide" data-act="pasteSteps">Coller mes pas</button>` : ''}
      <label class="field"><span>Ou colle le texte à la main</span><textarea id="stx" rows="4" placeholder="2026-12-22 8576&#10;2026-12-23 10240"></textarea></label><button class="btn wide" data-act="readSteps">Enregistrer ces pas</button>
      <h3>Créer le raccourci, une seule fois</h3><p class="hint">Une app web n’a pas accès à Apple Santé. L’app Raccourcis, si. Les noms peuvent varier un peu selon ta version d’iOS.</p>
      <ol class="how-to"><li>Dans l’app <b>Raccourcis</b>, touche + et ajoute l’action qui recherche des <b>échantillons de santé</b>.</li><li>Règle-la sur <b>Pas</b>, date de début dans les <b>7 derniers jours</b>, regrouper par <b>jour</b>.</li><li>Ajoute <b>Répéter avec chaque élément</b>. À l’intérieur, ajoute une action <b>Texte</b> avec la date de début de l’élément, un espace, puis sa valeur. Format de date personnalisé : <b>yyyy-MM-dd</b>.</li><li>Après la répétition, ajoute <b>Copier dans le presse-papiers</b> avec les résultats de la répétition.</li><li>Nomme-le « Mes pas », lance-le et autorise l’accès aux pas.</li></ol>
      <p class="hint">Le jour le plus ancien de la liste est ignoré, car il est souvent incomplet. Si un jour a déjà un nombre plus élevé, il est gardé.</p>`, { full: true });
  },
  async pasteSteps() { let t; try { t = await navigator.clipboard.readText(); } catch { return toast('Collage refusé. Colle le texte dans la case.'); } applySteps(t); },
  readSteps() { applySteps(im.body.querySelector('#stx').value); },
});
function applySteps(text) {
  const list = parseSteps(text, today());
  if (!list.length) return toast('Aucun pas reconnu. Il faut une ligne par jour : 2026-12-23 8576.');
  const old = list.map(([d]) => structuredClone(day(d))), up = list.filter(([d, v]) => v > (day(d).steps ?? -1));
  putMany('days', up.map(([d, v]) => ({ ...structuredClone(day(d)), steps: v }))).then(() => {
    im.close(); app.render();
    toast(up.length ? `Pas importés pour ${plural(up.length, 'jour')}` : 'Tes pas étaient déjà à jour', up.length ? () => { putMany('days', old).then(app.render, () => {}); } : null);
  }, () => {});
}
