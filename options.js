const KEY = 'ffc5Settings';
const OPT_DEFAULTS = {
  targetPrinterId: 'creator5',
  nozzleDiameter: '0.4',
  bedType: 'textured_pei',
  filamentBrand: 'generic',
  recenterIfDifferentBed: true,
  autoSelect: true,
};
const FIELDS = Object.keys(OPT_DEFAULTS);
const api = typeof browser !== 'undefined' && browser?.storage ? browser : chrome;

// Snapmaker U1 settings are read by the U1 converter as top-level keys.
const U1_DEFAULTS = {
  printProfileMode: 'preserve',
  forcedProfileId: '0.20mm-standard',
  filamentPresetMode: 'preserve',
  forceBrimOff: true,
  forceExcludeObject: true,
  autoFixOrganicVariableLayer: true,
  fixMultiPlatePositioning: true,
  orcaCompatibility: false,
};
const U1_TOGGLES = [
  'forceBrimOff', 'forceExcludeObject', 'autoFixOrganicVariableLayer',
  'fixMultiPlatePositioning', 'orcaCompatibility',
];

function syncGet(defaults) {
  return new Promise(resolve => {
    const maybe = api.storage.sync.get(defaults, resolve);
    if (maybe && typeof maybe.then === 'function') maybe.then(resolve);
  });
}

function syncSet(values) {
  return new Promise(resolve => {
    const maybe = api.storage.sync.set(values, resolve);
    if (maybe && typeof maybe.then === 'function') maybe.then(resolve);
  });
}

async function loadU1Profiles(selected) {
  const sel = document.getElementById('u1ProfileChoice');
  try {
    const list = await fetch(chrome.runtime.getURL('assets/profiles.json')).then(r => r.json());
    for (const p of list.filter(x => String(x.nozzle || '0.4') === '0.4')) {
      const o = document.createElement('option');
      o.value = p.id;
      o.textContent = `Sempre ${p.display.replace(/^(\d+)\.(\d+)mm/, '$1,$2 mm')}`;
      sel.appendChild(o);
    }
  } catch (err) {
    console.warn('[TridiPort] U1 profiles not loaded', err);
  }
  sel.value = selected;
  if (sel.value !== selected) sel.value = 'preserve';
}

async function loadU1() {
  const s = await syncGet(U1_DEFAULTS);
  for (const k of U1_TOGGLES) document.getElementById(k).checked = !!s[k];
  document.getElementById('filamentPresetMode').value = s.filamentPresetMode;
  await loadU1Profiles(s.printProfileMode === 'force' ? s.forcedProfileId : 'preserve');
}

async function saveU1() {
  const values = {};
  for (const k of U1_TOGGLES) values[k] = document.getElementById(k).checked;
  values.filamentPresetMode = document.getElementById('filamentPresetMode').value;
  const choice = document.getElementById('u1ProfileChoice').value;
  values.printProfileMode = choice === 'preserve' ? 'preserve' : 'force';
  if (choice !== 'preserve') values.forcedProfileId = choice;
  await syncSet(values);
  showSaved();
}

function storageGet() {
  return new Promise(resolve => {
    const maybe = api.storage.sync.get({ [KEY]: {} }, resolve);
    if (maybe && typeof maybe.then === 'function') maybe.then(resolve);
  });
}

function storageSet(value) {
  return new Promise(resolve => {
    const maybe = api.storage.sync.set({ [KEY]: value }, resolve);
    if (maybe && typeof maybe.then === 'function') maybe.then(resolve);
  });
}

function updatePrinterCount() {
  const help = document.querySelector('label[for="targetPrinterId"] .row-help');
  if (help) help.textContent = `${FFC5_PRINTERS.length} modelos`;
}

function toggleSections() {
  const p = FFC5_PRINTERS.find(x => x.id === document.getElementById('targetPrinterId').value);
  const isU1 = p && p.engine === 'u1';
  document.getElementById('ffOnly').hidden = isU1;
  document.getElementById('u1Only').hidden = !isU1;
}

async function load() {
  const sel = document.getElementById('targetPrinterId');
  for (const p of FFC5_PRINTERS) {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.engine === 'u1' ? p.label : `Flashforge ${p.label}`;
    o.dataset.engine = p.engine;
    sel.appendChild(o);
  }
  const data = await storageGet();
  const settings = { ...OPT_DEFAULTS, ...(data?.[KEY] || {}) };
  for (const f of FIELDS) {
    const el = document.getElementById(f);
    if (el.type === 'checkbox') el.checked = !!settings[f];
    else el.value = settings[f];
  }
  toggleSections();
  updatePrinterCount();
}

let statusTimer = null;
async function save() {
  const value = {};
  for (const f of FIELDS) {
    const el = document.getElementById(f);
    value[f] = el.type === 'checkbox' ? el.checked : el.value;
  }
  await storageSet(value);
  toggleSections();
  showSaved();
}

function showSaved() {
  const status = document.getElementById('status');
  status.classList.add('show');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.classList.remove('show'); }, 1400);
}

document.addEventListener('DOMContentLoaded', () => {
  load();
  loadU1();
  for (const f of FIELDS) document.getElementById(f).addEventListener('change', save);
  for (const id of [...U1_TOGGLES, 'filamentPresetMode', 'u1ProfileChoice']) {
    document.getElementById(id).addEventListener('change', saveU1);
  }
});
