// "Converter um arquivo": convert a 3MF downloaded from any site, using the
// printer chosen on this page. Runs entirely in the browser.
(() => {
  const zone = document.getElementById('dropzone');
  const input = document.getElementById('fileInput');
  const result = document.getElementById('convertResult');
  if (!zone || !input || !result) return;

  const storageApi = typeof browser !== 'undefined' && browser?.storage ? browser : chrome;
  let busy = false;
  let lastUrl = null;

  // Same defaults the MakerWorld integration uses for the Snapmaker U1 engine.
  const U1_PAGE_DEFAULTS = {
    filamentPresetMode: 'preserve',
    forceBrimOff: true,
    forceExcludeObject: true,
    autoFixOrganicVariableLayer: true,
    fixMultiPlatePositioning: true,
    orcaCompatibility: false,
  };

  function readSync() {
    return new Promise(resolve => {
      const maybe = storageApi.storage.sync.get(null, resolve);
      if (maybe && typeof maybe.then === 'function') maybe.then(resolve);
    });
  }

  function show(text, state) {
    result.className = 'convert-result' + (state ? ` is-${state}` : '');
    result.textContent = text;
  }

  function outputName(fileName, suffix) {
    const base = String(fileName || 'modelo').replace(/\.3mf$/i, '');
    const clean = typeof FFC5_FILE_SUFFIX_RE !== 'undefined' ? base.replace(FFC5_FILE_SUFFIX_RE, '') : base;
    return `${clean}${suffix || ''}.3mf`;
  }

  async function convertFile(file) {
    if (busy || !file) return;
    if (!/\.3mf$/i.test(file.name)) {
      show('Esse arquivo não é .3mf. Escolha um projeto 3MF.', 'error');
      return;
    }
    busy = true;
    zone.classList.add('is-busy');
    const printer = typeof ffc5PrinterLabel === 'function' ? ffc5PrinterLabel() : 'a impressora';
    show(`Convertendo para ${printer}…`);
    try {
      const buffer = await file.arrayBuffer();
      const stored = await readSync();
      const settings = { ...U1_PAGE_DEFAULTS, ...stored, printProfileMode: 'preserve' };
      const started = performance.now();
      const bytes = await convertForSelectedPrinter(buffer, {
        ...settings,
        customPrinterProfile: null,
        customPrinterProfileMissing: false,
        u1Diagnostics: null,
      });
      const name = outputName(file.name, convertForSelectedPrinter.lastSuffix);
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' }));
      const link = document.createElement('a');
      link.href = lastUrl;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();

      const seconds = ((performance.now() - started) / 1000).toFixed(1).replace('.', ',');
      result.className = 'convert-result is-ok';
      result.textContent = `Pronto em ${seconds} s: `;
      const again = document.createElement('a');
      again.href = lastUrl;
      again.download = name;
      again.textContent = name;
      result.appendChild(again);
    } catch (error) {
      console.error('[TridiPort] file conversion failed', error);
      show(`Não foi possível converter: ${error?.message || error}`, 'error');
    } finally {
      busy = false;
      zone.classList.remove('is-busy');
      input.value = '';
    }
  }

  zone.addEventListener('click', () => { if (!busy) input.click(); });
  zone.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!busy) input.click();
    }
  });
  input.addEventListener('change', () => convertFile(input.files?.[0]));
  zone.addEventListener('dragover', event => {
    event.preventDefault();
    zone.classList.add('is-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
  zone.addEventListener('drop', event => {
    event.preventDefault();
    zone.classList.remove('is-over');
    convertFile(event.dataTransfer?.files?.[0]);
  });
})();
