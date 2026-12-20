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

async function loadU1() {
  const s = await syncGet(U1_DEFAULTS);
  for (const k of U1_TOGGLES) document.getElementById(k).checked = !!s[k];
  document.getElementById('filamentPresetMode').value = s.filamentPresetMode;
}

async function saveU1() {
  const values = {};
  for (const k of U1_TOGGLES) values[k] = document.getElementById(k).checked;
  values.filamentPresetMode = document.getElementById('filamentPresetMode').value;
  values.printProfileMode = 'preserve';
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

function selectedPrinter() {
  const id = document.getElementById('targetPrinterId').value;
  return FFC5_PRINTERS.find(x => x.id === id) || FFC5_PRINTERS[0];
}

function printerOptionText(p) {
  // Flashforge labels predate the brand prefix ("Creator 5"); Orca labels carry it.
  if (p.engine === 'bridge') return `Flashforge ${p.label}`;
  return p.label;
}

// Only the nozzles this printer has official profiles for.
function fillNozzles(preferred) {
  const sel = document.getElementById('nozzleDiameter');
  const nozzles = selectedPrinter().nozzles || ['0.4'];
  sel.innerHTML = '';
  for (const n of nozzles) {
    const o = document.createElement('option');
    o.value = n;
    o.textContent = `${String(n).replace('.', ',')} mm`;
    sel.appendChild(o);
  }
  sel.value = nozzles.includes(preferred) ? preferred : (nozzles.includes('0.4') ? '0.4' : nozzles[0]);
}

function toggleSections() {
  const p = selectedPrinter();
  const isU1 = p && p.engine === 'u1';
  document.getElementById('ffOnly').hidden = isU1;
  document.getElementById('u1Only').hidden = !isU1;
  const vendorOption = document.getElementById('filamentVendorOption');
  if (vendorOption) vendorOption.textContent = `Da ${p.vendor || 'marca'}`;
}

async function load() {
  const sel = document.getElementById('targetPrinterId');
  const groups = new Map();
  for (const p of FFC5_PRINTERS) {
    const vendor = p.vendor || 'Outras';
    if (!groups.has(vendor)) {
      const g = document.createElement('optgroup');
      g.label = vendor;
      groups.set(vendor, g);
      sel.appendChild(g);
    }
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = printerOptionText(p);
    o.dataset.engine = p.engine;
    groups.get(vendor).appendChild(o);
  }
  const data = await storageGet();
  const settings = { ...OPT_DEFAULTS, ...(data?.[KEY] || {}) };
  if (settings.filamentBrand === 'flashforge') settings.filamentBrand = 'vendor';
  for (const f of FIELDS) {
    if (f === 'nozzleDiameter') continue;
    const el = document.getElementById(f);
    if (el.type === 'checkbox') el.checked = !!settings[f];
    else el.value = settings[f];
  }
  fillNozzles(settings.nozzleDiameter);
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
  document.getElementById('targetPrinterId').addEventListener('change', () => {
    fillNozzles(document.getElementById('nozzleDiameter').value);
  });
  for (const f of FIELDS) document.getElementById(f).addEventListener('change', save);
  for (const id of [...U1_TOGGLES, 'filamentPresetMode']) {
    document.getElementById(id).addEventListener('change', saveU1);
  }
});
