/* Vibrations légères. Android : navigator.vibrate. iPhone (iOS 17.4+) : la seule vibration permise à une app web est celle
   d'un interrupteur natif, et depuis iOS 26.5 seulement sous un vrai toucher. On pose donc sur les boutons utiles une étiquette
   transparente reliée à un interrupteur invisible (principe de ios-haptics, licence MIT, github.com/tijnjh/ios-haptics). */
const ACTS = ['saveEntry', 'quickAdd', 'addMealNow', 'saveCompose', 'copyMeal', 'setQty', 'delEntry', 'saveFood', 'tick', 'addSet', 'setsN', 'start', 'gotExo', 'saveExo', 'saveTpl', 'readSteps', 'undo', 'tab'];
const SEL = ACTS.map(a => `button[data-act="${a}"]`).join();
const ios = 'switch' in HTMLInputElement.prototype && navigator.maxTouchPoints > 0;

function equip(b) {
  if (b.querySelector(':scope > .hap')) return;
  const l = document.createElement('label'), i = document.createElement('input');
  l.className = 'hap'; l.setAttribute('aria-hidden', 'true');
  i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1;
  // L'interrupteur ne doit déclencher aucune action de l'app
  for (const t of ['click', 'input', 'change']) i.addEventListener(t, e => e.stopPropagation());
  l.append(i); b.append(l);
}
if (ios) {
  const scan = () => document.querySelectorAll(SEL).forEach(equip);
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); scan();
}

/* Lance l'action d'un bouton. Sur iPhone, juste après la vibration : l'action peut retirer le bouton de la page, ce qui l'annulerait. */
export function withHaptic(btn, e, run) {
  if (e.target.closest('.hap')) return void setTimeout(run);
  if (!ios && e.isTrusted && btn.matches(SEL)) navigator.vibrate?.(10);
  run();
}
