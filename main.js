import { open, setErrorHandler, DEMO } from './db.js';
import { h, icon, on, app, toast, today } from './ui.js';
import * as food from './food.js';
import * as add from './add.js';
import * as weight from './weight.js';
import * as lift from './lift.js';
import './settings.js';

const TABS = { food: ['Alimentation', food], add: ['Ajouter', add], weight: ['Poids', weight], lift: ['Musculation', lift] };
const view = document.getElementById('view'), nav = document.getElementById('tabs');
app.render = () => {
  const [name, mod] = TABS[app.tab];
  view.innerHTML = h`<h1 class="sr">${name}</h1>${DEMO ? h`<p class="demo">Données d’exemple, séparées des tiennes. <a href="./">Quitter</a></p>` : ''}${mod.render()}`;
  mod.after?.();
};
function tab(t, push = true) {
  app.tab = TABS[t] ? t : 'food';
  nav.innerHTML = h`${Object.entries(TABS).map(([k, [n]]) => h`<button data-act="tab" data-v="${k}" ${k === app.tab ? h`aria-current="page"` : ''}>${icon(k)}<span>${n}</span></button>`)}`;
  if (push) history.replaceState(null, '', '#' + app.tab);
  TABS[app.tab][1].resetAnim?.(); app.render(); scrollTo(0, 0);
}
on({ tab: el => { tab(el.dataset.v); nav.querySelector('[aria-current]').focus({ preventScroll: true }); } });

setErrorHandler(e => toast(e?.name === 'QuotaExceededError' ? 'Stockage plein : exporte une sauvegarde puis libère de la place.' : 'L’enregistrement a échoué. Recharge l’app avant de continuer.'));
try {
  const base = add.loadCiqual().catch(() => toast('La base d’aliments n’a pas pu être chargée. Recharge l’app.'));
  await open();
  if (DEMO) { await base; await (await import('./demo.js')).seed(add.catalog()); }
  tab(location.hash.slice(1), false);
  navigator.storage?.persist?.();
} catch (e) {
  console.error(e);
  view.innerHTML = h`<p class="empty">Tes données n’ont pas pu être ouvertes. Vérifie que tu n’es pas en navigation privée, puis recharge la page.</p>`;
}
addEventListener('hashchange', () => tab(location.hash.slice(1), false));
let W = innerWidth, seen = today();
addEventListener('resize', () => { if (innerWidth !== W) { W = innerWidth; TABS[app.tab][1].after?.(); } });
// L'app reste ouverte des jours sur iPhone : au réveil, passer au jour courant
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== seen) { if (app.date === seen) app.date = today(); seen = today(); if (!document.querySelector('dialog[open]')) app.render(); } });
if ('serviceWorker' in navigator) {
  // Nouvelle version installée : l'afficher tout de suite si rien n'est en cours de saisie
  const had = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input, textarea')) location.reload(); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
