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

function vendorOf(p) {
  return p.vendor || 'Outras';
}

function vendors() {
  return [...new Set(FFC5_PRINTERS.map(vendorOf))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function updatePrinterCount() {
  const total = document.getElementById('printerTotal');
  if (total) {
    total.textContent =
      `${plural(vendors().length, 'marca', 'marcas')} · ${plural(FFC5_PRINTERS.length, 'modelo', 'modelos')}`;
  }
  const vendor = document.getElementById('printerVendor').value;
  const count = document.getElementById('printerCount');
  if (count) {
    count.textContent = plural(FFC5_PRINTERS.filter(p => vendorOf(p) === vendor).length, 'modelo', 'modelos');
  }
}

function fillVendors() {
  const sel = document.getElementById('printerVendor');
  sel.innerHTML = '';
  for (const v of vendors()) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = v;
    sel.appendChild(o);
  }
}

// Models of the chosen brand, without repeating the brand name.
function fillModels(vendor, preferredId) {
  const sel = document.getElementById('targetPrinterId');
  const list = FFC5_PRINTERS.filter(p => vendorOf(p) === vendor);
  sel.innerHTML = '';
  for (const p of list) {
    const o = document.createElement('option');
    o.value = p.id;
    const label = String(p.label);
    o.textContent = label.toLowerCase().startsWith(vendor.toLowerCase() + ' ')
      ? label.slice(vendor.length + 1)
      : label;
    o.dataset.engine = p.engine;
    sel.appendChild(o);
  }
  sel.value = list.some(p => p.id === preferredId) ? preferredId : (list[0]?.id || '');
  updatePrinterCount();
}

function selectedPrinter() {
  const id = document.getElementById('targetPrinterId').value;
  return FFC5_PRINTERS.find(x => x.id === id) || FFC5_PRINTERS[0];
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
  const data = await storageGet();
  const settings = { ...OPT_DEFAULTS, ...(data?.[KEY] || {}) };
  if (settings.filamentBrand === 'flashforge') settings.filamentBrand = 'vendor';
  const saved = FFC5_PRINTERS.find(p => p.id === settings.targetPrinterId) || FFC5_PRINTERS[0];
  fillVendors();
  document.getElementById('printerVendor').value = vendorOf(saved);
  fillModels(vendorOf(saved), saved.id);
  for (const f of FIELDS) {
    if (f === 'nozzleDiameter' || f === 'targetPrinterId') continue;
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
  document.getElementById('printerVendor').addEventListener('change', event => {
    fillModels(event.target.value, null);
    fillNozzles(document.getElementById('nozzleDiameter').value);
    save();
  });
  document.getElementById('targetPrinterId').addEventListener('change', () => {
    fillNozzles(document.getElementById('nozzleDiameter').value);
  });
  for (const f of FIELDS) document.getElementById(f).addEventListener('change', save);
  for (const id of [...U1_TOGGLES, 'filamentPresetMode']) {
    document.getElementById(id).addEventListener('change', saveU1);
  }
});
