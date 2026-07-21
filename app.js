import { computeTimes, fmtHM, fmtDecimal, FIELDS as ORDER } from './flighttime.js';

const LABELS = {
  start: 'Start — mise en route',
  takeoff: 'Take off — décollage',
  landing: 'Landing — atterrissage',
  off: 'Off — arrêt moteur',
};
const STORAGE_KEY = 'flytime.v1';
const HOLD_MS = 600;

const state = {
  buffers: { start: '', takeoff: '', landing: '', off: '' },
  active: 'start', // field receiving digits, or null when everything is filled
  armed: false,    // true → next digit rewrites the active field from scratch
};

// --- persistence -----------------------------------------------------------

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    for (const f of ORDER) {
      const v = saved?.[f];
      if (typeof v === 'string' && /^\d{0,4}$/.test(v)) state.buffers[f] = v;
    }
  } catch {
    // corrupt or unavailable storage: start fresh
  }
  state.active = ORDER.find((f) => state.buffers[f].length < 4) ?? null;
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.buffers));
  } catch {
    // storage full or unavailable: the app still works, it just won't restore
  }
}

// --- input logic -----------------------------------------------------------

function advance() {
  const i = ORDER.indexOf(state.active);
  for (let k = 1; k <= ORDER.length; k++) {
    const f = ORDER[(i + k) % ORDER.length];
    if (state.buffers[f].length < 4) {
      state.active = f;
      return;
    }
  }
  state.active = null;
}

function onDigit(d) {
  if (state.active === null) return;
  if (state.armed) {
    state.buffers[state.active] = '';
    state.armed = false;
  }
  const buf = state.buffers[state.active];
  if (buf.length >= 4) return;
  state.buffers[state.active] = buf + d;
  if (state.buffers[state.active].length === 4) advance();
  persist();
  render();
}

function onBackspace() {
  state.armed = false;
  let f = state.active;
  if (f === null || state.buffers[f].length === 0) {
    // Step back to the nearest earlier field that still holds digits.
    const from = (f === null ? ORDER.length : ORDER.indexOf(f)) - 1;
    let target = null;
    for (let i = from; i >= 0; i--) {
      if (state.buffers[ORDER[i]].length > 0) {
        target = ORDER[i];
        break;
      }
    }
    if (target === null) {
      if (f === null) state.active = 'start';
      render();
      return;
    }
    f = target;
  }
  state.buffers[f] = state.buffers[f].slice(0, -1);
  state.active = f;
  persist();
  render();
}

function onFieldTap(f) {
  state.active = f;
  state.armed = state.buffers[f].length > 0;
  render();
}

function clearAll() {
  for (const f of ORDER) state.buffers[f] = '';
  state.active = 'start';
  state.armed = false;
  persist();
  render();
}

// --- rendering -------------------------------------------------------------

const fieldEls = {};
for (const f of ORDER) {
  const root = document.querySelector(`[data-field="${f}"]`);
  fieldEls[f] = { root, slots: [...root.querySelectorAll('.slot')] };
  root.addEventListener('click', () => onFieldTap(f));
}
const warnEl = document.getElementById('warn');

function fieldDesc(buf, invalid) {
  if (buf.length === 0) return 'vide';
  if (buf.length < 4) return `saisie partielle ${buf.split('').join(' ')}`;
  return `${buf.slice(0, 2)}:${buf.slice(2)}${invalid ? ', heure invalide' : ''}`;
}

function setResult(name, min) {
  document.getElementById(`${name}-hm`).textContent = min != null ? fmtHM(min) : '–:––';
  document.getElementById(`${name}-dec`).textContent = min != null ? fmtDecimal(min) : '–.–';
}

function render() {
  const { parsed, flight, block, incoherent } = computeTimes(state.buffers);
  for (const f of ORDER) {
    const { root, slots } = fieldEls[f];
    const buf = state.buffers[f];
    slots.forEach((el, i) => {
      el.textContent = buf[i] ?? '–';
      el.classList.toggle('ph', buf[i] === undefined);
    });
    const invalid = buf.length === 4 && parsed[f] === null;
    root.classList.toggle('active', state.active === f);
    root.classList.toggle('armed', state.active === f && state.armed);
    root.classList.toggle('invalid', invalid);
    // aria-label replaces the button's text content, so it must carry the value
    root.setAttribute('aria-label', `${LABELS[f]}, ${fieldDesc(buf, invalid)}`);
  }
  setResult('flight', flight);
  setResult('block', block);
  warnEl.hidden = !incoherent;
}

// --- toast -----------------------------------------------------------------

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
}

// --- wiring ----------------------------------------------------------------

const keypadEl = document.querySelector('.keypad');
keypadEl.addEventListener('click', (e) => {
  const key = e.target.closest('.key')?.dataset.key;
  if (!key || key === 'clear') return; // C has its own guarded handlers below
  if (key === 'back') onBackspace();
  else onDigit(key);
});

// iOS only applies :active on touch when a touch listener exists, so drive a
// .pressed class from pointer events to get key flashes on every platform.
keypadEl.addEventListener('pointerdown', (e) => {
  e.target.closest('.key')?.classList.add('pressed');
});
const releasePressed = () => {
  for (const el of keypadEl.querySelectorAll('.key.pressed')) el.classList.remove('pressed');
};
window.addEventListener('pointerup', releasePressed);
window.addEventListener('pointercancel', releasePressed);

const clearBtn = document.querySelector('[data-key="clear"]');
let holdTimer = null;
let held = false;
let cPressed = false; // a primary pointer is currently down on C
let cPointerSeen = false; // the next click on C comes from a pointer, not the keyboard
let kbClearArmed = false;

clearBtn.addEventListener('pointerdown', (e) => {
  clearTimeout(holdTimer); // a stale timer must never survive a new press
  cPointerSeen = true;
  if (!e.isPrimary) return; // second finger: abort the hold, don't re-arm it
  e.preventDefault();
  cPressed = true;
  held = false;
  holdTimer = setTimeout(() => {
    held = true;
    clearAll();
  }, HOLD_MS);
});
clearBtn.addEventListener('pointerup', (e) => {
  clearTimeout(holdTimer);
  if (!e.isPrimary || !cPressed) return;
  cPressed = false;
  if (!held) toast('Maintenir C pour tout effacer');
});
const abortHold = () => {
  clearTimeout(holdTimer);
  cPressed = false;
};
clearBtn.addEventListener('pointercancel', abortHold);
clearBtn.addEventListener('pointerleave', abortHold);

// Keyboard/AT activation reaches C only as a click with no pointer events:
// require a second activation as the equivalent of the long-press guard.
clearBtn.addEventListener('click', () => {
  if (cPointerSeen) {
    cPointerSeen = false;
    return;
  }
  if (kbClearArmed) {
    kbClearArmed = false;
    clearAll();
  } else {
    kbClearArmed = true;
    toast('Activer à nouveau pour tout effacer');
    setTimeout(() => {
      kbClearArmed = false;
    }, 1600);
  }
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

load();
render();

if ('serviceWorker' in navigator) {
  // On the first install, tell the pilot when offline mode is actually armed —
  // the whole point of the app is working in airplane mode.
  const firstInstall = !navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      if (!firstInstall) return;
      const sw = reg.installing || reg.waiting || reg.active;
      if (!sw) return;
      if (sw.state === 'activated') {
        toast('Disponible hors ligne ✓');
        return;
      }
      sw.addEventListener('statechange', () => {
        if (sw.state === 'activated') toast('Disponible hors ligne ✓');
        if (sw.state === 'redundant') toast('Hors ligne non activé — rouvrir en ligne');
      });
    })
    .catch(() => {
      toast('Hors ligne non activé — rouvrir en ligne');
    });
}
