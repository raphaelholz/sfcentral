import { settings, saveGoal, put, dump, checkBackup, restore, DEMO } from './db.js';
import { h, fmt, inp, on, onChange, sheet, toast, app, readNum, today } from './ui.js';
let st = null;
const F = [['targetWeight', 'Poids visé', 'kg', 400], ['steps', 'Pas par jour', '', 2e5], ['kcal', 'Calories par jour', 'kcal', 2e4], ['prot', 'Protéines', 'g', 2e3], ['carb', 'Glucides', 'g', 3e3], ['fat', 'Lipides', 'g', 1e3], ['fiber', 'Fibres', 'g', 500], ['volMin', 'Minimum', 'séries', 100], ['volMax', 'Maximum', 'séries', 100]];
const field = k => { const [, n, u] = F.find(f => f[0] === k); return h`<label class="field"><span>${n}</span><span class="unit"><input inputmode="decimal" autocomplete="off" data-chg="goal" data-k="${k}" value="${inp(settings()[k])}"><i>${u}</i></span></label>`; };
function hint() {
  const g = settings(); if (!g.prot && !g.carb && !g.fat) return 'Laisse une case vide pour ne pas fixer d’objectif.';
  const k = (g.prot || 0) * 4 + (g.carb || 0) * 4 + (g.fat || 0) * 9;
  return `Ces macros représentent ${fmt(k)} kcal` + (g.kcal ? `, soit ${fmt(Math.abs(k - g.kcal))} kcal de ${k >= g.kcal ? 'plus' : 'moins'} que ton objectif.` : '.');
}
on({
  settings() {
    const g = settings();
    st = sheet('Objectifs et réglages', h`<fieldset><legend>Objectif général</legend><div class="checks three">${[['perte', 'Perte de poids'], ['maintien', 'Maintien'], ['prise', 'Prise de masse']].map(([v, n]) => h`<label><input type="radio" name="goal" value="${v}" data-chg="goalType" ${g.goal === v ? h`checked` : ''}><span>${n}</span></label>`)}</div></fieldset>
      <div class="grid2">${['targetWeight', 'steps'].map(field)}</div>
      <h3>Alimentation, par jour</h3><div class="grid2">${['kcal', 'prot', 'carb', 'fat', 'fiber'].map(field)}</div><p class="hint" id="mh">${hint()}</p>
      <h3>Volume visé par muscle et par semaine</h3><div class="grid2">${['volMin', 'volMax'].map(field)}</div>
      <h3>Tes données</h3><p class="hint">Tout reste sur cet appareil. Exporte une sauvegarde de temps en temps, et sers-t’en pour passer du PC à l’iPhone.</p>
      <div class="actions"><button class="btn" data-act="export">Exporter une sauvegarde</button><label class="btn quiet file">Importer une sauvegarde<input type="file" accept=".json,application/json" data-chg="import"></label></div>
      ${DEMO ? h`<a class="link" href="./">Quitter la démo</a>` : h`<a class="link" href="./?demo">Voir l’app avec des données d’exemple</a>`}`,
      { full: true, onClose: () => app.render(), foot: h`<button class="btn main" data-act="close">Terminé</button>` });
  },
  async export() {
    const f = new File([JSON.stringify(dump())], `sf-central-${today()}.json`, { type: 'application/json' });
    // Sur iPhone, la feuille de partage permet d'enregistrer dans Fichiers
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') toast('Le partage a échoué. Réessaie.'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); toast('Sauvegarde téléchargée');
  },
  doImport() { const j = st.pending; st.conf.close(); restore(j).then(() => { st.close(); toast('Sauvegarde importée'); }, () => toast('Import impossible, tes données n’ont pas changé.')); },
});
onChange({
  goalType: el => put('settings', { ...settings(), goal: el.value }),
  goal(el) {
    const k = el.dataset.k; let v = readNum(el, F.find(f => f[0] === k)[3]); if (v === undefined) return;
    if (k.startsWith('vol')) { const g = { ...settings(), [k]: v }; if (v == null || g.volMin >= g.volMax) { el.value = inp(settings()[k]); return toast('Le minimum doit rester sous le maximum.'); } }
    if (k === 'kcal' || k === 'steps') saveGoal(today(), k, v || null);
    else put('settings', { ...settings(), [k]: v || (k === 'volMin' ? 0 : null) }); st.body.querySelector('#mh').textContent = hint();
  },
  async import(el) {
    let j; try { j = JSON.parse(await el.files[0].text()); } catch { /* traité juste après */ } el.value = '';
    if (!checkBackup(j)) return toast('Ce fichier n’est pas une sauvegarde SF Central.');
    st.pending = j;
    st.conf = sheet('Importer cette sauvegarde ?', h`<p>Elle contient ${fmt(j.data.days.length)} jours et ${fmt(j.data.wos.length)} séances. Elle remplacera tout ce qui est sur cet appareil.</p>`, { foot: h`<button class="btn quiet" data-act="close">Annuler</button><button class="btn main" data-act="doImport">Remplacer mes données</button>` });
  },
});
