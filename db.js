// Données en mémoire, chaque écriture recopiée dans IndexedDB (sur l'appareil, rien n'est envoyé).
import { EXERCISES } from './exercises.js';
import { iso, goalAt, setGoal } from './calc.js';
export const DEMO = new URLSearchParams(location.search).has('demo');
const STORES = ['days', 'foods', 'exos', 'tpls', 'wos', 'settings'];
export const DEFAULTS = { id: 'main', goal: null, targetWeight: null, steps: null, kcal: null, prot: null, carb: null, fat: null, fiber: null, volMin: 10, volMax: 20 };
export const S = Object.fromEntries(STORES.map(s => [s, new Map()]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// Identifiants internes d'origine (« fonte ») : ne pas les renommer, les données et sauvegardes existantes en dépendent.
let db, onError = () => {};

export const setErrorHandler = f => { onError = f; };
export async function open() {
  db = await new Promise((ok, ko) => {
    const r = indexedDB.open(DEMO ? 'fonte-demo' : 'fonte', 1);
    r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
  const tx = db.transaction(STORES);
  await Promise.all(STORES.map(s => new Promise((ok, ko) => {
    const r = tx.objectStore(s).getAll();
    r.onsuccess = () => { r.result.forEach(o => S[s].set(o.id, o)); ok(); }; r.onerror = () => ko(r.error);
  })));
}
function write(fn) {
  return new Promise((ok, ko) => {
    const tx = db.transaction(STORES, 'readwrite'); fn(tx);
    tx.oncomplete = ok; tx.onerror = tx.onabort = () => ko(tx.error);
  }).catch(e => { onError(e); throw e; });
}
const clean = o => JSON.parse(JSON.stringify(o, (k, v) => k === '_s' ? undefined : v));
export const put = (store, obj) => { S[store].set(obj.id, obj); return write(tx => tx.objectStore(store).put(clean(obj))).catch(() => {}); };
export const del = (store, id) => { S[store].delete(id); return write(tx => tx.objectStore(store).delete(id)).catch(() => {}); };

// Objectifs de calories et de pas : une liste datée. Les anciennes versions n'avaient qu'une valeur.
function goals() { const r = S.settings.get('main'); return r?.goals || (r?.kcal || r?.steps ? [{ from: '0000-01-01', kcal: r.kcal ?? null, steps: r.steps ?? null }] : []); }
export const goalOn = date => goalAt(goals(), date);
export const settings = () => { const { kcal, steps } = goalOn(iso(new Date())); return { ...DEFAULTS, ...S.settings.get('main'), kcal, steps }; };
export const saveGoal = (date, key, value) => put('settings', { ...settings(), goals: setGoal(goals(), date, iso(new Date()), key, value) });
export const day = d => S.days.get(d) || { id: d, weight: null, steps: null, note: '', food: {} };
export const workouts = () => [...S.wos.values()];
const builtin = new Map(EXERCISES.map(e => [e.id, e]));
export const exo = id => S.exos.get(id) || builtin.get(id);
export const allExos = () => [...EXERCISES, ...S.exos.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));

export const dump = () => ({ app: 'fonte', version: 1, exported: new Date().toISOString(), data: Object.fromEntries(STORES.map(s => [s, [...S[s].values()].map(clean)])) });
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
export function checkBackup(j) {
  if (j?.app !== 'fonte' || !isObj(j.data)) return false;
  const ok = {
    days: o => /^\d{4}-\d\d-\d\d$/.test(o.id) && isObj(o.food) && Object.values(o.food).every(l => Array.isArray(l) && l.every(e => isObj(e) && isObj(e.n) && e.qty >= 0)),
    foods: o => isObj(o.n), exos: o => Array.isArray(o.main) && Array.isArray(o.sec), tpls: o => Array.isArray(o.items),
    wos: o => Array.isArray(o.items) && o.items.every(i => Array.isArray(i?.sets)), settings: o => o.goals === undefined || (Array.isArray(o.goals) && o.goals.every(g => typeof g?.from === 'string')) };
  return STORES.every(s => Array.isArray(j.data[s]) && j.data[s].every(o => isObj(o) && typeof o.id === 'string' && ok[s](o)));
}
// Remplacement en une seule transaction : si elle échoue, les données en place restent intactes.
export async function restore(j) {
  await write(tx => STORES.forEach(s => { const st = tx.objectStore(s); st.clear(); j.data[s].forEach(o => st.put(o)); }));
  STORES.forEach(s => { S[s].clear(); j.data[s].forEach(o => S[s].set(o.id, o)); });
}
export async function putMany(store, list) { list.forEach(o => S[store].set(o.id, o)); await write(tx => list.forEach(o => tx.objectStore(store).put(clean(o)))); }
