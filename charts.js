// Graphiques SVG. Les textes sont posés via textContent, les dates servent d'axe commun.
import { ticks, toDate, daysBetween } from './calc.js';
import { fmt } from './ui.js';
const NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function el(p, name, a = {}, text) {
  const e = document.createElementNS(NS, name);
  for (const k in a) e.setAttribute(k, a[k]);
  if (text != null) e.textContent = text;
  p.append(e); return e;
}
const md = s => toDate(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/* panels : [{ title, h, type:'line'|'bar', series:[{v:[…], cls, kind}], ref:{v,label}, zero, flags:[bool], fmt }]
   Tous les panneaux partagent les dates et le curseur ; onPick(i) alimente la ligne de lecture. */
export function timeChart(host, { dates, panels, onPick, animate, label }) {
  host.textContent = '';
  const W = Math.max(280, host.clientWidth), L = 44, R = 14, gap = 34, n = dates.length;
  const span = Math.max(1, daysBetween(dates[0], dates.at(-1))) + 1, bw = (W - L - R) / span;
  const X = i => L + (daysBetween(dates[0], dates[i]) + .5) * bw;
  const H = panels.reduce((a, p) => a + p.h + gap, 0) + 22;
  const s = el(host, 'svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', tabindex: 0, 'aria-label': label });
  let top = 0; const dots = [];
  for (const p of panels) {
    const y0 = top + gap - 4, goals = (p.goal?.v || []).filter(v => v != null), vals = [...p.series.flatMap(x => x.v).filter(v => v != null), ...goals];
    let lo = p.zero ? 0 : Math.min(...vals), hi = Math.max(...vals);
    if (!vals.length) lo = 0, hi = 1;
    if (p.ref && (p.zero || Math.min(Math.abs(p.ref.v - lo), Math.abs(p.ref.v - hi)) <= Math.max(1.5, (hi - lo) * .8))) lo = Math.min(lo, p.ref.v), hi = Math.max(hi, p.ref.v);
    const pad = p.zero ? 0 : Math.max((hi - lo) * .1, .4); lo -= pad; hi += p.zero ? hi * .06 : pad;
    const Y = v => y0 + p.h - (v - lo) / (hi - lo) * p.h;
    el(s, 'text', { x: 14, y: top + 16, class: 'c-title' }, p.title);
    if (!vals.length) { el(s, 'text', { x: W / 2, y: y0 + p.h / 2, class: 'c-empty', 'text-anchor': 'middle' }, p.empty); top += p.h + gap; continue; }
    for (const t of ticks(lo, hi, p.h > 150 ? 5 : 2)) {
      el(s, 'line', { x1: L, x2: W - R, y1: Y(t), y2: Y(t), class: 'c-grid' });
      el(s, 'text', { x: L - 6, y: Y(t) + 4, class: 'c-tick', 'text-anchor': 'end' }, fmt(t, 1));
    }
    for (const se of p.series) {
      const pts = se.v.map((v, i) => v == null ? null : [X(i), Y(v), i]).filter(Boolean);
      if (se.kind === 'bar') {
        const slot = n > 1 ? (X(n - 1) - X(0)) / (n - 1) : 24, w = Math.max(1, Math.min(24, slot - Math.min(2, slot * .3)));
        for (const [x, y, i] of pts) { const b = y0 + p.h, r = Math.min(4, w / 2, b - y); el(s, 'path', { d: `M${x - w / 2} ${b}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${b}z`, class: se.cls, 'data-i': i }); }
      } else if (se.kind === 'dot') pts.forEach(([x, y]) => el(s, 'circle', { cx: x, cy: y, r: n > 100 ? 1.8 : 3, class: se.cls }));
      else if (pts.length) {
        const d = 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');
        if (se.area) el(s, 'path', { d: `${d}V${y0 + p.h}H${pts[0][0]}z`, class: se.cls + ' area' });
        const l = el(s, 'path', { d, class: se.cls, pathLength: 1 });
        if (animate && !calm.matches) l.animate([{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 700, easing: 'cubic-bezier(.2,.7,.2,1)' });
        const e = pts.at(-1); el(s, 'circle', { cx: e[0], cy: e[1], r: 5, class: se.cls + ' end' });
      }
    }
    if (p.ref && p.ref.v >= lo && p.ref.v <= hi) {
      const y = Y(p.ref.v); el(s, 'line', { x1: L, x2: W - R, y1: y, y2: y, class: 'c-ref' });
      el(s, 'text', { x: W - R, y: p.zero ? top + 16 : y - 5 < y0 + 4 ? y + 14 : y - 5, class: 'c-reflab', 'text-anchor': 'end' }, p.ref.label);
    }
    if (goals.length) {
      let d = '', pen = false;
      p.goal.v.forEach((v, i) => { if (v == null) { pen = false; return; } const a = i ? (X(i - 1) + X(i)) / 2 : L, b = i < n - 1 ? (X(i) + X(i + 1)) / 2 : W - R; d += `${pen ? 'L' : 'M'}${a} ${Y(v)}H${b}`; pen = true; });
      el(s, 'path', { d, class: 'c-halo' }); el(s, 'path', { d, class: 'c-goal' });
      if (p.goal.label) el(s, 'text', { x: W - R, y: top + 16, class: 'c-reflab', 'text-anchor': 'end' }, p.goal.label);
    }
    p.flags?.forEach((f, i) => f && el(s, 'path', { d: `M${X(i)} ${y0 + p.h - 8}l5 9h-10z`, class: 'c-flag' }));
    top += p.h + gap;
  }
  // Axe des dates : libellés espacés d'au moins 70 px
  let last = -99;
  dates.forEach((d, i) => { const x = Math.min(Math.max(X(i), L + 16), W - R - 18); if (x - last >= 70 && (i === 0 || i === n - 1 || W - R - 18 - x > 60)) { el(s, 'text', { x, y: H - 8, class: 'c-tick', 'text-anchor': 'middle' }, md(d)); last = x; } });
  const cur = el(s, 'line', { x1: 0, x2: 0, y1: 22, y2: H - 24, class: 'c-cursor' });
  let at = -1;
  const pick = i => { i = Math.max(0, Math.min(n - 1, i)); if (i === at) return; at = i; cur.setAttribute('x1', X(i)); cur.setAttribute('x2', X(i)); cur.style.opacity = 1; onPick(i); };
  const near = e => { const x = (e.clientX - s.getBoundingClientRect().left) * W / s.getBoundingClientRect().width; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(X(i) - x) < Math.abs(X(b) - x)) b = i; pick(b); };
  s.addEventListener('pointerdown', near); s.addEventListener('pointermove', near);
  s.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); pick((at < 0 ? n - 1 : at) + k); } });
}
