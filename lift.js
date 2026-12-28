import { S, put, del, settings, uid, workouts, exo, allExos, putMany } from './db.js';
import { MUSCLES, monday, addDays, volume, workSets, exerciseHistory, isWork, setCount, topSet, compareSets, groups, removeItem, moveUp, norm, parseNum, dateRange } from './calc.js';
import { STARTERS } from './exercises.js';
import { h, fmt, inp, icon, on, onChange, sheet, toast, app, segmented, readNum, plural, dShort, dLong, today } from './ui.js';
import { timeChart } from './charts.js';
import { signed } from './steps.js';

let sub = 'wo', week = null, muscle = null, ex = null, animate = true;
const byDate = () => workouts().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.at || 0) - (a.at || 0));
const nm = id => exo(id)?.name || 'Exercice supprimé';
export const resetAnim = () => { animate = true; };

export function render() {
  week ||= monday(today());
  return h`${segBar()}${{ wo: pageWo, vol: pageVol, load: pageLoad }[sub]()}`;
}
const segBar = () => h`<div class="stage subnav"><div class="datenav">${segmented('sub', [['wo', 'Séances'], ['vol', 'Volume'], ['load', 'Charges']], sub, 'Partie de la musculation')}<button class="ib" data-act="settings" aria-label="Objectifs et réglages">${icon('gear')}</button></div></div>`;

/* ---------- Séances ---------- */
function pageWo() {
  const m = monday(today()), wk = workouts().filter(w => w.date >= m && w.date <= addDays(m, 6)), list = byDate(), tpls = [...S.tpls.values()];
  const n = wk.reduce((a, w) => a + workSets(w), 0);
  return h`<section class="stage"><div class="headline"><p class="big">${fmt(n)}</p><p>${n > 1 ? 'séries' : 'série'} cette semaine<br><span>en ${plural(wk.length, 'séance')}</span></p></div>
    <ol class="week">${dateRange(m, addDays(m, 6)).map((d, i) => { const s = wk.filter(w => w.date === d).reduce((a, w) => a + workSets(w), 0), on = wk.some(w => w.date === d); return h`<li class="${on ? 'on' : ''} ${d === today() ? 'now' : ''}"><i>${on ? s : ''}</i><span aria-hidden="true">${'LMMJVSD'[i]}</span><span class="sr">${dLong(d)} : ${on ? plural(s, 'série') : 'pas de séance'}</span></li>`; })}</ol></section>
  <section class="block"><header><h2>Séances types</h2><button class="btn quiet" data-act="newTpl">${icon('plus')}Créer</button></header>
    ${tpls.length ? h`<ul class="tpls">${tpls.map(t => h`<li><div><b>${t.name}</b><small>${groups(t.items).map(g => g.map(i => nm(t.items[i].ex)).join(' + ')).join(', ') || 'Aucun exercice'}</small></div><button class="btn quiet" data-act="editTpl" data-id="${t.id}">Modifier</button><button class="btn main" data-act="start" data-id="${t.id}">Commencer</button></li>`)}</ul>`
      : h`<p class="empty">Une séance type garde ta liste d’exercices : tu la lances, puis tu remplis tes charges.</p><button class="btn" data-act="starters">Partir d’un Push, Pull, Legs</button>`}
    <button class="btn quiet wide" data-act="start">Séance libre</button></section>
  <section class="block"><h2>Historique</h2>${list.length ? h`<ul class="rows">${list.slice(0, 60).map(w => h`<li><button data-act="openWo" data-id="${w.id}"><span class="t">${w.name}<small>${dShort(w.date)}${w.note ? ', ' + w.note : ''}</small></span><span class="v">${plural(workSets(w), 'série')}<small>${plural(w.items.filter(i => i.sets.some(isWork)).length, 'exercice')}</small></span></button></li>`)}</ul>` : h`<p class="empty">Aucune séance pour l’instant. Lance une séance type ou une séance libre.</p>`}</section>`;
}

/* ---------- Volume ---------- */
function pageVol() {
  const g = settings(), v = volume(workouts(), exo, week, addDays(week, 6)), tot = m => v[m].main + v[m].sec;
  const max = Math.max(g.volMax * 1.2, ...MUSCLES.map(tot)), pc = x => (x / max * 100).toFixed(2) + '%';
  muscle ||= MUSCLES[0];
  return h`<section class="stage"><div class="datenav"><button class="ib" data-act="week" data-v="-7" aria-label="Semaine précédente">${icon('left')}</button>
      <p class="date"><b>${week === monday(today()) ? 'Cette semaine' : `Semaine du ${dShort(week)}`}</b><span>${dShort(week)} au ${dShort(addDays(week, 6))}</span></p>
      <button class="ib" data-act="week" data-v="7" aria-label="Semaine suivante">${icon('right')}</button></div>
    <div class="legend"><span><i class="k main"></i>muscle principal</span><span><i class="k sec"></i>muscle secondaire (½ série)</span><span><i class="k zone"></i>zone visée, ${g.volMin} à ${g.volMax}</span></div>
    <ul class="vol">${MUSCLES.map(m => { const t = tot(m), s = t < g.volMin ? 'sous la zone' : t > g.volMax ? 'au-dessus de la zone' : 'dans la zone'; return h`<li><button data-act="muscle" data-m="${m}" aria-pressed="${m === muscle}" aria-label="${m} : ${plural(t, 'série')}, ${s}">
      <span class="t">${m}</span><span class="track"><i class="zone" style="left:${pc(g.volMin)};width:${pc(g.volMax - g.volMin)}"></i><i class="main" style="width:${pc(v[m].main)}"></i><i class="sec" style="width:${pc(v[m].sec)}"></i></span><span class="v">${fmt(t, 1)}</span></button></li>`; })}</ul></section>
  <section class="stage charts"><h2>${muscle}, 12 dernières semaines</h2><p class="readout" id="read" aria-live="polite">Touche un muscle ci-dessus pour changer de courbe.</p><div id="chart"></div></section>
  <section class="block"><p class="hint">Pour chaque exercice validé, c’est le nombre de séries indiqué à côté de ton top set qui compte. La zone visée se règle dans les objectifs.</p></section>`;
}

/* ---------- Charges ---------- */
function pageLoad() {
  const done = [...new Set(byDate().flatMap(w => w.items.filter(i => i.sets.some(isWork)).map(i => i.ex)))];
  if (!done.length) return h`<section class="stage"><p class="empty">Valide au moins une série dans une séance pour suivre tes charges ici.</p></section>`;
  if (!done.includes(ex)) ex = done[0];
  const hist = exerciseHistory(workouts(), ex), body = hist.every(x => !x.topW), best = hist.reduce((a, b) => (body ? b.topR > a.topR : b.rm > a.rm) ? b : a);
  const sorted = done.map(id => [id, nm(id)]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  return h`<section class="stage charts"><label class="field"><span>Exercice</span><select data-chg="ex">${sorted.map(([id, n]) => h`<option value="${id}" ${id === ex ? h`selected` : ''}>${n}</option>`)}</select></label>
    <dl class="figures">${body ? h`<div><dt>Record</dt><dd>${best.topR} reps</dd></div>` : h`<div><dt>Charge max</dt><dd>${fmt(Math.max(...hist.map(x => x.topW)), 2)} kg</dd></div><div><dt>Meilleur 1RM estimé</dt><dd>${fmt(best.rm, 1)} kg</dd></div>`}<div><dt>Séances</dt><dd>${hist.length}</dd></div></dl>
    <p class="readout" id="read" aria-live="polite"></p>${body ? '' : h`<div class="legend"><span><i class="k dot"></i>charge la plus lourde</span><span><i class="k line"></i>1RM estimé</span></div>`}<div id="chart"></div></section>
  <section class="block"><h2>Toutes les séances</h2><ul class="rows">${hist.toReversed().map(x => h`<li><button data-act="openWo" data-id="${x.id}"><span class="t">${dShort(x.date)}<small>${setsText(x.sets, x.count)}</small></span><span class="v">${body ? `${x.topR} reps` : `${fmt(x.rm, 1)} kg`}<small>${body ? 'meilleure série' : '1RM estimé'}</small></span></button></li>`)}</ul>
    <p class="hint">Le 1RM estimé est la charge que tu pourrais soulever une fois, calculée avec la formule d’Epley. Il permet de comparer 80 kg × 8 et 85 kg × 5.</p></section>`;
}
// 80 kg × 8, 8, 7 ; 75 kg × 10
// Avec le nombre de séries faites s'il dépasse celles qui sont détaillées
export const setsText = (sets, count = 0) => { const g = []; for (const s of sets) g.at(-1)?.[0] === (s.w || 0) ? g.at(-1)[1].push(s.r) : g.push([s.w || 0, [s.r]]); return g.map(([w, r]) => `${w ? fmt(w, 2) + ' kg × ' : ''}${r.join(', ')}${w ? '' : ' reps'}`).join(' ; ') + (count > sets.length ? `, ${plural(count, 'série')}` : ''); };

export function after() {
  const host = document.getElementById('chart'); if (!host) return;
  const read = document.getElementById('read');
  if (sub === 'vol') {
    const dates = Array.from({ length: 12 }, (_, i) => addDays(week, (i - 11) * 7)), v = dates.map(d => { const x = volume(workouts(), exo, d, addDays(d, 6))[muscle]; return x.main + x.sec; });
    timeChart(host, { dates, label: `Séries par semaine : ${muscle}`, onPick: i => { read.textContent = `Semaine du ${dShort(dates[i])} : ${plural(v[i], 'série')}`; }, panels: [{ title: 'Séries', h: 150, zero: true, series: [{ v, cls: 's-main', kind: 'bar' }], ref: { v: settings().volMin, label: `Minimum visé ${settings().volMin}` } }] });
  } else if (sub === 'load') {
    const hist = exerciseHistory(workouts(), ex), body = hist.every(x => !x.topW);
    read.textContent = 'Touche le graphique pour lire une séance.';
    timeChart(host, { dates: hist.map(x => x.date), animate, label: `Progression : ${nm(ex)}. Les valeurs sont dans la liste ci-dessous.`, onPick: i => { read.innerHTML = h`<b>${dShort(hist[i].date)}</b> ${setsText(hist[i].sets, hist[i].count)}${body ? '' : `, 1RM estimé ${fmt(hist[i].rm, 1)} kg`}`; },
      panels: [{ title: body ? 'Répétitions' : 'Charge (kg)', h: innerWidth > 900 ? 300 : 230, series: body ? [{ v: hist.map(x => x.topR), cls: 's-line' }] : [{ v: hist.map(x => x.topW), cls: 's-dot', kind: 'dot' }, { v: hist.map(x => x.rm), cls: 's-line' }] }] });
    animate = false;
  }
}
on({
  sub(el) { sub = el.dataset.v; animate = true; app.render(); },
  week(el) { week = addDays(week, +el.dataset.v); app.render(); },
  muscle(el) { muscle = el.dataset.m; const m = muscle; app.render(); document.querySelector(`[data-m="${m}"]`)?.focus({ preventScroll: true }); },
  starters() { putMany('tpls', STARTERS.map(([name, it]) => ({ id: uid(), name, items: it.map(([ex, sets, reps]) => ({ ex, sets, reps })) }))).then(() => { app.render(); toast('Trois séances types ajoutées'); }, () => {}); },
});
onChange({ ex(el) { ex = el.value; animate = true; app.render(); } });

/* ---------- Séance en cours : enregistrée à chaque modification ---------- */
let wk = null; // { wo, sheet }
const cur = () => S.wos.get(wk.id);
const save = fn => { const w = structuredClone(cur()); fn(w); put('wos', w); };
// Dernière séance où l'exercice a été fait, avant ou le même jour que celle-ci
function last(exId) {
  const w = cur(); if (!w) return null;
  for (const x of byDate()) if (x.id !== w.id && x.date <= w.date) { const it = x.items.find(i => i.ex === exId && i.sets.some(isWork)); if (it) return { date: x.date, sets: it.sets.filter(isWork), top: topSet(it.sets), count: setCount(it) }; }
  return null;
}
const empty = () => ({ w: null, r: null, ok: false });
function openWo(id) {
  wk = { id }; wk.sheet = sheet('Séance', '', { full: true, onClose: () => app.render(), foot: h`<button class="btn quiet danger" data-act="delWo">Supprimer</button><button class="btn main" data-act="close">Terminer</button>` }); drawWo();
}
// Une seule ligne par exercice : le top set, et le nombre de séries faites à côté
const single = it => it.sets.length === 1;
const chain = (act, i, on) => h`<button class="chain" data-act="${act}" data-i="${i}" aria-pressed="${on}">${icon('chain')}${on ? 'Séparer' : 'Lier en superset'}</button>`;
// Regroupe les exercices liés dans un même cadre, avec le bouton pour lier ou séparer entre deux
const stack = (items, act, view) => groups(items).map((g, k) => {
  const inner = g.map((i, n) => h`${n ? chain(act, i, true) : ''}${view(items[i], i)}`);
  return h`${k ? chain(act, g[0], false) : ''}${g.length > 1 ? h`<div class="superset"><p>Superset</p>${inner}</div>` : inner}`;
});
function verdict(it, l) {
  const t = topSet(it.sets); if (!t || !l) return '';
  const { w, r, sens } = compareSets(t, l.top), d = [w && `${signed(w, 2)} kg`, r && `${signed(r)} ${Math.abs(r) > 1 ? 'reps' : 'rep'}`].filter(Boolean).join(', ');
  return h`<p class="verdict ${sens > 0 ? 'up' : sens < 0 ? 'down' : ''}">${icon(sens > 0 ? 'up' : sens < 0 ? 'down' : 'same')}${d ? `${d} par rapport au ${dShort(l.date)}` : `Comme le ${dShort(l.date)}`}</p>`;
}
function woExo(it, i) {
  const l = last(it.ex), one = single(it), p0 = l?.top;
  return h`<section class="exo"><header><h3>${nm(it.ex)}</h3><button class="ib" data-act="rmExo" data-i="${i}" aria-label="Retirer ${nm(it.ex)}">${icon('x')}</button></header>
    ${it.reps || !l ? h`<p class="hint">${[!l && 'Première fois sur cet exercice.', it.reps && `Objectif : ${it.reps} reps.`].filter(Boolean).join(' ')}</p>` : ''}
    <div class="set head" aria-hidden="true"><span></span><span>kg</span><span>Reps</span><span></span></div>
    ${l ? h`<div class="set prev"><span>Dernière<small>${dShort(l.date)}</small></span><b>${p0.w ? fmt(p0.w, 2) : '–'}</b><b>${p0.r}</b><span><small>${plural(l.count, 'série')}</small></span></div>` : ''}
    ${it.sets.map((s, j) => { const k = it.sets.slice(0, j).filter(x => !x.warm).length, p = one ? p0 : l?.sets[Math.min(k, l.sets.length - 1)], name = one ? 'top set' : `série ${j + 1}`; return h`<div class="set ${s.ok ? 'ok' : ''}">${one ? h`<span class="num">Top set</span>` : h`<button class="num" data-act="warm" data-i="${i}" data-j="${j}" aria-label="Série ${j + 1}, ${s.warm ? 'échauffement' : 'travail'}. Changer le type">${s.warm ? 'Échauff.' : `Série ${k + 1}`}</button>`}
      <input inputmode="decimal" autocomplete="off" data-chg="setVal" data-k="w" data-i="${i}" data-j="${j}" value="${inp(s.w)}" placeholder="${p ? inp(p.w || 0) : ''}" aria-label="Charge en kg, ${name}"><input inputmode="numeric" autocomplete="off" data-chg="setVal" data-k="r" data-i="${i}" data-j="${j}" value="${inp(s.r)}" placeholder="${p ? p.r : ''}" aria-label="Répétitions, ${name}">
      <button class="tick" data-act="tick" data-i="${i}" data-j="${j}" aria-pressed="${!!s.ok}" aria-label="Valider : ${name}">${icon('check')}</button></div>`; })}
    <div class="vd" aria-live="polite">${verdict(it, l)}</div>
    ${one ? h`<div class="steps"><span>Séries faites</span><button class="ib" data-act="setsN" data-i="${i}" data-v="-1" aria-label="Une série de moins">${icon('minus')}</button><b>${it.n || 1}</b><button class="ib" data-act="setsN" data-i="${i}" data-v="1" aria-label="Une série de plus">${icon('plus')}</button><button class="link" data-act="addSet" data-i="${i}">Détailler</button></div>`
      : h`<div class="actions"><button class="btn quiet" data-act="addSet" data-i="${i}">${icon('plus')}Série</button><button class="btn quiet" data-act="rmSet" data-i="${i}">Retirer la dernière</button></div>`}</section>`;
}
function drawWo() {
  const w = cur(), before = byDate().find(x => x.id !== w.id && x.name === w.name && x.date <= w.date); wk.sheet.title(w.name);
  wk.sheet.set(h`${before ? h`<p class="hint">Dernière séance ${before.name} : ${dShort(before.date)}, ${plural(workSets(before), 'série')}.${before.note ? ` Tu avais noté : « ${before.note} »` : ''}</p>` : ''}
    ${stack(w.items, 'woLink', woExo)}
    ${w.items.length ? '' : h`<p class="empty">Ajoute ton premier exercice.</p>`}
    <div class="duo adds"><button class="btn" data-act="woExo">${icon('plus')}Exercice</button><button class="btn" data-act="woSuper">${icon('chain')}Superset</button></div>
    ${w.items.length ? h`<p class="hint">Note ta charge et tes reps, ou touche ✓ pour reprendre celles de la dernière fois.${w.items.some(it => !single(it)) ? ' Touche « Série 1 » pour la passer en échauffement : elle ne compte pas dans le volume.' : ''}</p>` : ''}
    <label class="field"><span>Commentaire</span><textarea rows="2" data-chg="woNote" placeholder="Sensations, douleur, matériel occupé…">${w.note || ''}</textarea></label>
    <div class="duo"><label class="field"><span>Nom</span><input type="text" data-chg="woName" value="${w.name}"></label><label class="field"><span>Date</span><input type="date" data-chg="woDate" max="${today()}" value="${w.date}"></label></div>`);
}
// Deux exercices choisis à la suite, le second lié au premier
const pickSuper = cb => pickExo(a => pickExo(b => cb(a, b), 'Superset : deuxième exercice'), 'Superset : premier exercice');
const newItem = (id, ss = false) => ({ ex: id, ss, n: last(id)?.count || 3, sets: [empty()] });
const showVerdict = (el, i) => { const it = cur().items[i]; el.closest('.exo').querySelector('.vd').innerHTML = h`${verdict(it, last(it.ex))}`; };
on({
  start(el) { const t = S.tpls.get(el.dataset.id), w = { id: uid(), at: Date.now(), date: today(), name: t?.name || 'Séance libre', note: '', items: (t?.items || []).map(i => ({ ex: i.ex, reps: i.reps, ss: !!i.ss, n: i.sets, sets: [empty()] })) }; put('wos', w); openWo(w.id); },
  openWo: el => openWo(el.dataset.id),
  delWo() { const w = cur(); del('wos', w.id); wk.sheet.close(); toast('Séance supprimée', () => { put('wos', w); app.render(); }); },
  addSet(el) { save(w => { const it = w.items[el.dataset.i]; it.sets.push(empty()); delete it.n; }); drawWo(); },
  setsN(el) { save(w => { const it = w.items[el.dataset.i]; it.n = Math.min(20, Math.max(1, (it.n || 1) + +el.dataset.v)); }); drawWo(); wk.sheet.body.querySelector(`[data-act=setsN][data-i="${el.dataset.i}"][data-v="${el.dataset.v}"]`).focus({ preventScroll: true }); },
  woLink(el) { save(w => { const it = w.items[el.dataset.i]; it.ss = !it.ss; }); drawWo(); },
  rmSet(el) { const old = structuredClone(cur()); save(w => w.items[el.dataset.i].sets.pop()); drawWo(); if (old.items[el.dataset.i].sets.at(-1).ok) toast('Série retirée', () => { put('wos', old); if (wk.sheet.el.open) drawWo(); else app.render(); }); },
  rmExo(el) { const old = structuredClone(cur()); save(w => removeItem(w.items, el.dataset.i)); drawWo(); toast('Exercice retiré', () => { put('wos', old); if (wk.sheet.el.open) drawWo(); else app.render(); }); },
  warm(el) { save(w => { const s = w.items[el.dataset.i].sets[el.dataset.j]; s.warm = !s.warm; }); drawWo(); },
  tick(el) {
    const { i, j } = el.dataset, row = el.parentNode, [iw, ir] = row.querySelectorAll('input'), s = cur().items[i].sets[j];
    if (!s.ok) { const r = parseNum(ir.value) ?? parseNum(ir.placeholder); if (!r) { ir.setAttribute('aria-invalid', true); ir.focus(); toast('Indique le nombre de répétitions.'); return; } }
    save(w => { const t = w.items[i].sets[j]; t.ok = !t.ok; if (t.ok) { t.r ??= parseNum(ir.placeholder); t.w ??= parseNum(iw.placeholder) ?? 0; iw.value = inp(t.w); ir.value = inp(t.r); } });
    const ok = cur().items[i].sets[j].ok; row.classList.toggle('ok', ok); el.setAttribute('aria-pressed', ok); showVerdict(el, i);
  },
  woExo: () => pickExo(id => { save(w => w.items.push(newItem(id))); drawWo(); }),
  woSuper: () => pickSuper((a, b) => { save(w => w.items.push(newItem(a), newItem(b, true))); drawWo(); }),
});
onChange({
  woName(el) { save(w => { w.name = el.value.trim() || 'Séance'; }); wk.sheet.title(cur().name); },
  woDate(el) { if (el.value) { save(w => { w.date = el.value; }); drawWo(); } },
  woNote(el) { save(w => { w.note = el.value.trim(); }); },
  setVal(el) {
    const { i, j, k } = el.dataset, v = readNum(el, k === 'w' ? 1000 : 500); if (v === undefined) return;
    save(w => { const s = w.items[i].sets[j]; s[k] = k === 'r' && v != null ? Math.round(v) : v; if (k === 'r') s.ok = v > 0; });
    const s = cur().items[i].sets[j], row = el.parentNode; if (k === 'r') el.value = inp(s.r);
    // Une série validée sans charge saisie reprend la charge proposée
    if (k === 'r' && s.ok && s.w == null) { const iw = row.querySelector('[data-k=w]'), p = parseNum(iw.placeholder); if (p != null) { save(w => { w.items[i].sets[j].w = p; }); iw.value = inp(p); } }
    row.classList.toggle('ok', s.ok); row.querySelector('.tick').setAttribute('aria-pressed', s.ok); showVerdict(el, i);
  },
});

/* ---------- Choix et création d'exercice ---------- */
let px = null;
function pickExo(cb, title = 'Choisir un exercice') {
  px = { cb, q: '' };
  px.sheet = sheet(title, h`<div class="searchbar">${icon('search')}<input id="xq" type="search" autocomplete="off" autocorrect="off" placeholder="Nom ou muscle" aria-label="Rechercher un exercice"></div><div id="xres"></div>`, { full: true, foot: h`<button class="btn quiet wide" data-act="newExo">${icon('plus')}Créer un exercice</button>` });
  px.sheet.body.querySelector('#xq').addEventListener('input', e => { px.q = e.target.value; listExo(); }); listExo();
}
function listExo() {
  const q = norm(px.q).trim().split(/\s+/), l = allExos().filter(e => { const t = norm([e.name, ...e.main].join(' ')); return q.every(w => t.includes(w)); });
  px.sheet.body.querySelector('#xres').innerHTML = h`${MUSCLES.map(m => { const g = l.filter(e => e.main[0] === m); return g.length ? h`<h3>${m}</h3><ul class="rows">${g.map(e => h`<li><button data-act="gotExo" data-id="${e.id}"><span class="t">${e.name}${e.sec.length || e.main[1] ? h`<small>aussi ${[...e.main.slice(1), ...e.sec].join(', ').toLowerCase()}</small>` : ''}</span></button></li>`)}</ul>` : ''; })}${l.length ? '' : h`<p class="empty">Aucun exercice ne correspond. Tu peux le créer.</p>`}`;
}
on({
  gotExo(el) { px.sheet.close(); px.cb(el.dataset.id); },
  newExo() {
    const boxes = n => h`<div class="checks">${MUSCLES.map(m => h`<label><input type="checkbox" name="${n}" value="${m}"><span>${m}</span></label>`)}</div>`;
    px.form = sheet('Créer un exercice', h`<label class="field"><span>Nom</span><input id="xname" type="text" value="${px.q}"></label><fieldset><legend>Muscles principaux (1 série chacun)</legend>${boxes('main')}</fieldset><fieldset><legend>Muscles secondaires (½ série chacun)</legend>${boxes('sec')}</fieldset>`, { full: true, foot: h`<button class="btn main" data-act="saveExo">Enregistrer l’exercice</button>` });
  },
  saveExo() {
    const b = px.form.body, name = b.querySelector('#xname').value.trim(), get = n => [...b.querySelectorAll(`[name=${n}]:checked`)].map(c => c.value), main = get('main');
    if (!name) return toast('Donne un nom à cet exercice.'); if (!main.length) return toast('Choisis au moins un muscle principal.');
    const e = { id: 'x' + uid(), name, main, sec: get('sec').filter(m => !main.includes(m)) }; put('exos', e); px.form.close(); px.sheet.close(); px.cb(e.id);
  },
});

/* ---------- Séance type ---------- */
let tp = null;
function openTpl(t) {
  tp = { t: structuredClone(t), isNew: !S.tpls.has(t.id) };
  tp.sheet = sheet(tp.isNew ? 'Nouvelle séance type' : 'Modifier la séance type', '', { full: true, foot: h`${tp.isNew ? '' : h`<button class="btn quiet danger" data-act="delTpl">Supprimer</button>`}<button class="btn main" data-act="saveTpl">Enregistrer la séance type</button>` }); drawTpl();
}
function drawTpl() {
  tp.sheet.set(h`<label class="field"><span>Nom</span><input type="text" data-chg="tplName" value="${tp.t.name}" placeholder="Haut du corps, Push…"></label>
    ${stack(tp.t.items, 'tplLink', (it, i) => h`<section class="exo"><header><h3>${nm(it.ex)}</h3>${i ? h`<button class="ib" data-act="tplUp" data-i="${i}" aria-label="Monter ${nm(it.ex)}">${icon('up')}</button>` : ''}<button class="ib" data-act="tplRm" data-i="${i}" aria-label="Retirer ${nm(it.ex)}">${icon('x')}</button></header>
      <div class="duo"><label class="field"><span>Séries</span><input inputmode="numeric" data-chg="tplSets" data-i="${i}" value="${it.sets}"></label><label class="field"><span>Répétitions visées</span><input type="text" data-chg="tplReps" data-i="${i}" value="${it.reps || ''}" placeholder="8-12"></label></div></section>`)}
    <div class="duo adds"><button class="btn" data-act="tplExo">${icon('plus')}Exercice</button><button class="btn" data-act="tplSuper">${icon('chain')}Superset</button></div>`);
}
on({
  newTpl: () => openTpl({ id: uid(), name: '', items: [] }), editTpl: el => openTpl(S.tpls.get(el.dataset.id)),
  tplExo: () => pickExo(id => { tp.t.items.push({ ex: id, sets: 3, reps: '8-12' }); drawTpl(); }),
  tplSuper: () => pickSuper((a, b) => { tp.t.items.push({ ex: a, sets: 3, reps: '8-12' }, { ex: b, sets: 3, reps: '8-12', ss: true }); drawTpl(); }),
  tplLink(el) { const it = tp.t.items[el.dataset.i]; it.ss = !it.ss; drawTpl(); },
  tplRm(el) { removeItem(tp.t.items, el.dataset.i); drawTpl(); },
  tplUp(el) { moveUp(tp.t.items, el.dataset.i); drawTpl(); },
  saveTpl() { if (!tp.t.name.trim()) return toast('Donne un nom à cette séance type.'); if (!tp.t.items.length) return toast('Ajoute au moins un exercice.'); put('tpls', tp.t); tp.sheet.close(); app.render(); toast('Séance type enregistrée'); },
  delTpl() { const t = S.tpls.get(tp.t.id); del('tpls', t.id); tp.sheet.close(); app.render(); toast('Séance type supprimée', () => { put('tpls', t); app.render(); }); },
});
onChange({
  tplName(el) { tp.t.name = el.value.trim(); }, tplReps(el) { tp.t.items[el.dataset.i].reps = el.value.trim(); },
  tplSets(el) { const v = readNum(el, 20); if (v) tp.t.items[el.dataset.i].sets = Math.max(1, Math.round(v)); else el.value = tp.t.items[el.dataset.i].sets; },
});
