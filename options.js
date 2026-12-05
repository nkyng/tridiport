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
  const status = document.getElementById('status');
  status.classList.add('show');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.classList.remove('show'); }, 1400);
}

document.addEventListener('DOMContentLoaded', () => {
  load();
  for (const f of FIELDS) document.getElementById(f).addEventListener('change', save);
});
