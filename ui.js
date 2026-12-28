import { iso, addDays, toDate, parseNum } from './calc.js';
import { withHaptic } from './haptics.js';

/* Gabarits HTML : toute valeur insérée est échappée, sauf un autre fragment h`` */
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const part = v => v == null || v === false ? '' : v instanceof Html ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v);
export const h = (t, ...v) => new Html(t.reduce((a, s, i) => a + part(v[i - 1]) + s));

export const fmt = (v, d = 0, min = 0) => v == null ? '–' : v.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: min });
export const smart = v => v == null ? '–' : fmt(v, v >= 100 ? 0 : v >= 10 ? 1 : 2);
export const inp = v => v == null ? '' : String(v).replace('.', ',');
export const plural = (n, s, p = s + 's') => `${fmt(n, 1)} ${n >= 2 ? p : s}`;
export const today = () => iso(new Date());
export const dLong = s => toDate(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
export const dShort = s => toDate(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(s.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) });
export const dName = s => ({ [today()]: 'Aujourd’hui', [addDays(today(), -1)]: 'Hier', [addDays(today(), 1)]: 'Demain' })[s] || (t => t[0].toUpperCase() + t.slice(1))(toDate(s).toLocaleDateString('fr-FR', { weekday: 'long' }));

const I = {
  food: '<path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18M19 21V3c-3 1.5-4 5-4 9h4"/>',
  add: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  weight: '<rect x="3" y="4" width="18" height="17" rx="4"/><path d="M8 11a4.5 4.5 0 0 1 8 0zM12 11l1.5-2.5"/>',
  lift: '<path d="M2 12h20M6 5v14M9.5 7.5v9M18 5v14M14.5 7.5v9"/>',
  left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  minus: '<path d="M5 12h14"/>', same: '<path d="M6 9.5h12M6 14.5h12"/>', down: '<path d="m6 9 6 6 6-6"/>', chain: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17"/>',
  up: '<path d="m6 15 6-6 6 6"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', note: '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5"/>',
};
export const icon = n => new Html(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`);

/* Actions : <button data-act="nom" data-…> et <input data-chg="nom"> */
const acts = {}, chgs = {};
export const on = o => Object.assign(acts, o);
export const onChange = o => Object.assign(chgs, o);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = document.activeElement;
  // Sur iPhone, toucher un bouton ne valide pas toujours le champ en cours : on le fait avant d'agir
  if (t && a !== t && a?.matches('[data-chg]:not(select)')) a.blur();
  if (t && !t.disabled) withHaptic(t, e, () => acts[t.dataset.act]?.(t, e));
});
document.addEventListener('change', e => { const t = e.target.closest('[data-chg]'); if (t) chgs[t.dataset.chg]?.(t, e); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[inputmode]')) e.target.blur(); });

/* Champ numérique : renvoie undefined et signale l'erreur si la saisie est invalide, null si vide */
export function readNum(el, max = 1e6) {
  const raw = el.value.trim(), v = raw === '' ? null : parseNum(raw), bad = raw !== '' && (v == null || v > max);
  el.setAttribute('aria-invalid', bad);
  if (bad) { toast(v == null ? 'Entre un nombre, par exemple 82,4.' : `La valeur maximale est ${fmt(max)}.`); return undefined; }
  return v;
}

/* Feuilles modales */
const sheets = [];
export function sheet(title, body, { full = false, onClose, foot } = {}) {
  const d = document.createElement('dialog');
  d.className = 'sheet' + (full ? ' full' : '');
  d.innerHTML = h`<header><h2>${title}</h2><button class="ib" data-act="close" aria-label="Fermer">${icon('x')}</button></header><div class="body"></div>${foot ? h`<footer></footer>` : ''}`;
  d.setAttribute('aria-label', title);
  const api = {
    el: d, body: d.querySelector('.body'),
    set(b, f) { const y = this.body.scrollTop; this.body.innerHTML = b; if (f) d.querySelector('footer').innerHTML = f; this.body.scrollTop = y; },
    title(t) { d.querySelector('h2').textContent = t; },
    close() { d.close(); },
  };
  api.set(body, foot);
  d.addEventListener('close', () => { sheets.splice(sheets.indexOf(api), 1); document.documentElement.classList.toggle('locked', sheets.length > 0); setTimeout(() => d.remove(), 220); onClose?.(); });
  let downOnBackdrop = false;
  d.addEventListener('pointerdown', e => { downOnBackdrop = e.target === d; });
  d.addEventListener('click', e => { if (e.target === d && downOnBackdrop) d.close(); });
  document.body.append(d); sheets.push(api); document.documentElement.classList.add('locked');
  d.showModal();
  if (!d.querySelector('[autofocus]')) d.querySelector('h2').tabIndex = -1, d.querySelector('h2').focus();
  return api;
}
on({ close: el => el.closest('dialog').close() });

let toastT;
export function toast(msg, undo) {
  const t = document.getElementById('toast');
  // Au-dessus d'une feuille modale ouverte, sinon invisible derrière elle
  (sheets.at(-1)?.el || document.body).append(t);
  t.innerHTML = h`<span>${msg}</span>${undo ? h`<button data-act="undo">Annuler</button>` : ''}`;
  acts.undo = () => { t.classList.remove('on'); undo?.(); };
  requestAnimationFrame(() => t.classList.add('on'));
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 3000);
}
// Remet le message dans la page avant que sa feuille ne disparaisse
document.addEventListener('close', e => { const t = e.target.querySelector?.('#toast'); if (t) document.body.append(t); }, true);

export const segmented = (act, list, cur, label) => h`<div class="seg" role="group" aria-label="${label}">${list.map(([v, n]) => h`<button data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${n}</button>`)}</div>`;

/* État partagé : date affichée et onglet courant */
export const app = { date: today(), tab: 'food', render() {} };
export const dateNav = () => h`<div class="datenav">
  <button class="ib" data-act="day" data-v="-1" aria-label="Jour précédent">${icon('left')}</button>
  <label class="date"><b>${dName(app.date)}</b><span>${toDate(app.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span><input type="date" value="${app.date}" data-chg="date" aria-label="Choisir une date"></label>
  <button class="ib" data-act="day" data-v="1" aria-label="Jour suivant">${icon('right')}</button>
  <button class="ib" data-act="settings" aria-label="Objectifs et réglages">${icon('gear')}</button></div>`;
on({ day: el => { app.date = addDays(app.date, +el.dataset.v); app.render(); } });
onChange({ date: el => { if (el.value) { app.date = el.value; app.render(); } } });
