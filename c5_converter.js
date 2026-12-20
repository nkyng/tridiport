// Creator 5 converter — port of the conversion engine from Flashforge Bridge
// (https://github.com/zamora322/flashforge-bridge, v0.3.0, Rust) to browser JS.
//
// Takes a MakerWorld / Bambu Studio .3mf (ArrayBuffer) and returns a .3mf
// (Uint8Array) ready for Orca-Flashforge / Flash Studio on a Flashforge
// Creator 5 or Creator 5 Pro. Everything runs locally.
//
// Ported pieces:
//   settings_converter.rs   -> transformProjectSettings()
//   embedded_profiles.rs    -> profile repository helpers
//   xml_parser.rs           -> parse3dModel(), parseModelSettings(), bounds
//   xml_rewriter.rs         -> computeItemDeltas(), rewrite3dModel(), rewriteModelSettings()
//   convert_service.rs      -> convertToCreator5()

/* global JSZip, chrome */

const C5_DEFAULT_OPTIONS = Object.freeze({
  targetPrinterId: 'creator5',
  nozzleDiameter: '0.4',
  bedType: 'textured_pei',
  filamentBrand: 'generic',
  recenterIfDifferentBed: true,
  autoSelect: true,
});

const C5_SETTINGS_STORAGE_KEY = 'ffc5Settings';

const C5_BED_SLICER_NAMES = Object.freeze({
  textured_pei: 'Textured PEI Plate',
  smooth_pei: 'High Temp Plate',
  cool_plate: 'Cool Plate',
});

const C5_DESIGNER_PROCESS_KEYS = [
  'layer_height', 'initial_layer_print_height', 'wall_loops', 'top_shell_layers',
  'bottom_shell_layers', 'top_shell_thickness', 'bottom_shell_thickness',
  'sparse_infill_density', 'sparse_infill_pattern', 'internal_solid_infill_pattern',
  'top_surface_pattern', 'bottom_surface_pattern', 'infill_direction',
  'infill_wall_overlap', 'enable_support', 'support_type', 'support_style',
  'support_threshold_angle', 'support_on_build_plate_only',
  'support_remove_small_overhang', 'support_top_z_distance',
  'support_bottom_z_distance', 'support_base_pattern', 'support_base_pattern_spacing',
  'support_interface_top_layers', 'support_interface_bottom_layers',
  'support_interface_spacing', 'support_interface_pattern',
  'support_object_xy_distance', 'support_critical_regions_only',
  'tree_support_branch_diameter', 'tree_support_branch_angle',
  'tree_support_branch_distance', 'tree_support_wall_count',
  'tree_support_adaptive_layer_height', 'brim_type', 'brim_width', 'brim_object_gap',
  'skirt_loops', 'skirt_distance', 'skirt_height', 'seam_position',
  'staggered_inner_seams', 'scarf_angle_threshold', 'seam_slope_type',
  'seam_slope_start_height', 'seam_slope_min_length', 'ironing_type',
  'ironing_pattern', 'ironing_flow', 'ironing_spacing', 'ironing_angle',
  'ironing_inset', 'fuzzy_skin', 'fuzzy_skin_point_distance', 'fuzzy_skin_thickness',
  'elefant_foot_compensation', 'xy_hole_compensation', 'xy_contour_compensation',
  'precise_outer_wall', 'detect_thin_wall', 'detect_overhang_wall',
  'detect_floating_vertical_shell', 'wall_generator', 'wall_sequence', 'spiral_mode',
  'print_sequence', 'enable_prime_tower', 'prime_tower_width',
  'prime_tower_brim_width', 'wipe_tower_no_sparse_layers', 'line_width',
  'outer_wall_line_width', 'inner_wall_line_width', 'initial_layer_line_width',
  'sparse_infill_line_width', 'internal_solid_infill_line_width',
  'top_surface_line_width', 'support_line_width', 'wall_filament',
  'sparse_infill_filament', 'solid_infill_filament', 'support_filament',
  'support_interface_filament', 'only_one_wall_top', 'only_one_wall_first_layer',
  'ensure_vertical_shell_thickness', 'exclude_object', 'enable_arc_fitting',
  'bridge_flow', 'thick_bridges', 'raft_layers', 'raft_contact_distance',
  'raft_first_layer_expansion', 'flush_into_infill', 'flush_into_objects',
  'flush_into_support',
];

const C5_DESIGNER_FILAMENT_TEMP_KEYS = [
  'nozzle_temperature', 'nozzle_temperature_initial_layer', 'textured_plate_temp',
  'textured_plate_temp_initial_layer', 'hot_plate_temp', 'hot_plate_temp_initial_layer',
  'cool_plate_temp', 'cool_plate_temp_initial_layer', 'eng_plate_temp',
  'eng_plate_temp_initial_layer',
];

const C5_ORCA_MACHINE_OVERRIDE_KEYS = [
  'before_layer_change_gcode', 'machine_max_acceleration_extruding',
  'machine_max_acceleration_travel', 'machine_max_acceleration_x',
  'machine_max_acceleration_y', 'printable_area', 'printable_height',
];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function c5Clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function c5Equal(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function c5ParseF64(raw) {
  if (typeof raw !== 'string') return NaN;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$|^[+-]?(inf|infinity|nan)$/i.test(raw)) {
    return NaN;
  }
  return Number(raw);
}

function c5ParseUsize(raw) {
  const t = String(raw ?? '');
  return /^\+?\d+$/.test(t) ? Number(t) : NaN;
}

function c5ValueAsString(v) {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (Array.isArray(v)) return v.length ? c5ValueAsString(v[0]) : null;
  return null;
}

function c5ExtractStringList(config, key) {
  const v = config[key];
  if (Array.isArray(v)) return v.map(c5ValueAsString).filter(s => s !== null);
  if (v === undefined) return [];
  const s = c5ValueAsString(v);
  return s === null ? [] : [s];
}

function c5SortedUnique(set) {
  return Array.from(set).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function c5XmlUnescape(s) {
  return s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, e) => {
    switch (e) {
      case 'lt': return '<';
      case 'gt': return '>';
      case 'amp': return '&';
      case 'quot': return '"';
      case 'apos': return "'";
      default:
        return e[1] === 'x' || e[1] === 'X'
          ? String.fromCodePoint(parseInt(e.slice(2), 16))
          : String.fromCodePoint(parseInt(e.slice(1), 10));
    }
  });
}

function c5XmlEscapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function c5ParseAttrs(attrText) {
  const attrs = Object.create(null);
  const re = /([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(attrText))) {
    if (!(m[1] in attrs)) {
      attrs[m[1]] = c5XmlUnescape(m[3] !== undefined ? m[3] : m[4]);
    }
  }
  return attrs;
}

function c5LocalName(qname) {
  const i = qname.indexOf(':');
  return i >= 0 ? qname.slice(i + 1) : qname;
}

function c5NormPath(p) {
  return String(p || '').replace(/^\/+/, '').replace(/\\/g, '/');
}

// Rust's `format!("{}", f64)` never uses exponent notation.
function c5FormatF64(v) {
  if (!Number.isFinite(v)) return String(v);
  let s = String(v);
  if (!/e/i.test(s)) return s;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  const [mant, expStr] = s.split(/e/i);
  const exp = parseInt(expStr, 10);
  const [intPart, fracPart = ''] = mant.split('.');
  const digits = intPart + fracPart;
  const point = intPart.length + exp;
  let out;
  if (point <= 0) {
    out = '0.' + '0'.repeat(-point) + digits;
  } else if (point >= digits.length) {
    out = digits + '0'.repeat(point - digits.length);
  } else {
    out = digits.slice(0, point) + '.' + digits.slice(point);
  }
  out = out.replace(/^0+(?=\d)/, '');
  return (neg ? '-' : '') + out;
}

// ---------------------------------------------------------------------------
// 3MF affine matrix (column-major m0..m11, as in the 3MF spec)
// ---------------------------------------------------------------------------

const C5_IDENTITY = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);

function c5MatParse(raw) {
  if (raw === undefined || raw === null) return C5_IDENTITY.slice();
  const tokens = String(raw).split(/\s+/).filter(Boolean);
  if (tokens.length !== 12) return C5_IDENTITY.slice();
  const vals = tokens.map(c5ParseF64);
  if (vals.some(Number.isNaN)) return C5_IDENTITY.slice();
  return vals;
}

function c5MatFormat(m) {
  return m.map(v => (Math.abs(v) < 1e-12 ? '0' : c5FormatF64(v))).join(' ');
}

function c5MatApply(m, x, y, z) {
  return [
    x * m[0] + y * m[3] + z * m[6] + m[9],
    x * m[1] + y * m[4] + z * m[7] + m[10],
    x * m[2] + y * m[5] + z * m[8] + m[11],
  ];
}

function c5MatMul(a, b) {
  const out = new Array(12).fill(0);
  for (let col = 0; col < 3; col++) {
    const off = col * 3;
    const bx = b[off], by = b[off + 1], bz = b[off + 2];
    out[off] = a[0] * bx + a[3] * by + a[6] * bz;
    out[off + 1] = a[1] * bx + a[4] * by + a[7] * bz;
    out[off + 2] = a[2] * bx + a[5] * by + a[8] * bz;
  }
  const t = c5MatApply(a, b[9], b[10], b[11]);
  out[9] = t[0]; out[10] = t[1]; out[11] = t[2];
  return out;
}

// ---------------------------------------------------------------------------
// Profile repository (embedded_profiles.rs)
// ---------------------------------------------------------------------------

let c5ProfilesPromise = null;

function c5LoadProfiles() {
  if (!c5ProfilesPromise) {
    c5ProfilesPromise = fetch(chrome.runtime.getURL('assets/c5/profiles.json'))
      .then(r => {
        if (!r.ok) throw new Error(`Could not load Creator 5 profiles (${r.status})`);
        return r.json();
      })
      .catch(err => {
        c5ProfilesPromise = null;
        throw err;
      });
  }
  return c5ProfilesPromise;
}

const c5OrcaBundleCache = new Map();

function c5LoadOrcaBundle(printerId) {
  if (!c5OrcaBundleCache.has(printerId)) {
    const promise = fetch(chrome.runtime.getURL(`assets/orca/${printerId}.json`))
      .then(r => {
        if (!r.ok) throw new Error(`Could not load profiles for ${printerId} (${r.status})`);
        return r.json();
      })
      .catch(err => {
        c5OrcaBundleCache.delete(printerId);
        throw err;
      });
    c5OrcaBundleCache.set(printerId, promise);
  }
  return c5OrcaBundleCache.get(printerId);
}

// Profiles object for one printer: Flashforge bundles live in one file
// (assets/c5/profiles.json); Orca-built bundles are one file per printer.
async function c5LoadProfilesFor(printer) {
  if (printer.engine === 'orca') {
    return { [printer.id]: await c5LoadOrcaBundle(printer.id) };
  }
  return c5LoadProfiles();
}

function c5GetBundle(profiles, printerId) {
  const b = profiles[printerId];
  if (!b) throw new Error(`Printer profile not found: ${printerId}`);
  return b;
}

function c5NormalizeMaterialCandidates(materialType, sourceProfileName, brand) {
  const c = `${materialType} ${sourceProfileName}`.toUpperCase();
  if (c.includes('PLA-CF') || c.includes('PLA CF')) return ['PLA-CF', 'PLA'];
  if (c.includes('PETG-CF') || c.includes('PETG CF')) return ['PETG-CF', 'PETG'];
  if (c.includes('ABS-GF')) return ['ABS-GF', 'ABS'];
  if (c.includes('ASA-CF')) return ['ASA-CF', 'ASA'];
  if (c.includes('PAHT-CF') || c.includes('PAHT')) return ['PAHT-CF', 'PA-CF'];
  if (c.includes('PA-CF') || c.includes('PA6-CF') || c.includes('NYLON')) return ['PA-CF', 'PA'];
  if (c.includes('PET-CF')) return ['PET-CF', 'PETG-CF'];
  if (c.includes('PETG')) {
    if (brand === 'flashforge' && (c.includes('HS PETG') || c.includes('PETG HF'))) {
      return ['HS PETG', 'PETG'];
    }
    return ['PETG'];
  }
  if (c.includes('ABS')) return ['ABS'];
  if (c.includes('ASA')) return ['ASA'];
  if (c.includes('TPU')) return ['TPU-95A', 'TPU'];
  if (c.includes('HIPS')) return ['HIPS', 'ABS'];
  if (c.includes('PVA')) return ['PVA', 'PLA'];
  if (c.includes('PC')) return ['PC', 'ASA', 'ABS'];
  if (brand === 'flashforge') {
    if (c.includes('SILK')) return ['PLA Silk', 'PLA'];
    if (c.includes('MATTE')) return ['PLA Matte', 'PLA'];
    if (c.includes('HS PLA') || c.includes('HIGH SPEED PLA')) return ['HS PLA', 'PLA'];
    return ['PLA'];
  }
  return ['PLA'];
}

const C5_VARIANT_TOKENS = [
  ' HS ', ' SILK', ' MATTE', '-CF', '-GF', ' PRO', ' GALAXY', ' METAL',
  ' LUMINOUS', ' SPARKLE', ' LW', ' COLOR', ' TRANSPARENT',
];

// Extra special-material words, used only for brands other than Flashforge
// (keeps the Flashforge output identical to Flashforge Bridge).
const C5_EXTRA_VARIANT_TOKENS = [
  ' AERO', ' WOOD', ' GLOW', ' MARBLE', ' TOUGH', ' DYNAMIC', ' GRADIENT',
  ' TRANSLUCENT', ' SUPPORT', ' GALAXY', ' METALLIC', ' RAPID', ' LITE', ' FOR AMS',
  '-ESD', ' ESD', ' 95A', ' 85A', ' 68D', ' 90A', ' HF',
];

function c5PickBestFilamentMatch(candidates, pool, extraTokens = []) {
  const tokens = C5_VARIANT_TOKENS.concat(extraTokens);
  for (const candidate of candidates) {
    const candUpper = candidate.toUpperCase();
    const candIsBase = !tokens.some(t => candUpper.includes(t.trim()));
    let best = null;
    let bestKey = null;
    for (const f of pool) {
      if (!(f.id.toUpperCase().includes(candUpper) || f.material_type.toUpperCase() === candUpper)) {
        continue;
      }
      const idUpper = ` ${f.id.toUpperCase()} `;
      const penalty = candIsBase && tokens.some(t => idUpper.includes(t)) ? 100 : 0;
      const key = [penalty, f.id.length];
      if (!bestKey || key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) {
        best = f;
        bestKey = key;
      }
    }
    if (best) return best;
  }
  return null;
}

// "vendor" = filament profiles made by the printer's own brand (the option was
// called "flashforge" before other brands existed; both values mean the same).
function c5BrandPreference(filamentBrand) {
  return filamentBrand === 'generic' ? 'generic' : 'vendor';
}

function c5BundleVendor(bundle) {
  return String(bundle?.spec?.vendor || 'Flashforge');
}

function c5BrandOf(f, vendor) {
  return String(f.brand).toLowerCase() === String(vendor).toLowerCase() ? 'vendor' : 'generic';
}

function c5ResolveFilamentProfile(bundle, nozzle, filamentBrand, materialType, sourceProfileName) {
  const vendor = c5BundleVendor(bundle);
  const brand = c5BrandPreference(filamentBrand);
  const nameHints = brand === 'vendor' && vendor.toLowerCase() === 'flashforge' ? 'flashforge' : 'generic';
  const candidates = c5NormalizeMaterialCandidates(materialType, sourceProfileName, nameHints);
  const all = bundle.filaments;
  const byBrand = all.filter(f => c5BrandOf(f, vendor) === brand);
  const byBrandNozzle = byBrand.filter(f => f.nozzles.includes(nozzle));
  const byNozzle = all.filter(f => f.nozzles.includes(nozzle));

  if (vendor.toLowerCase() !== 'flashforge') {
    // Same filament as the source file when this printer has it
    // (e.g. "Bambu PLA Basic @BBL H2D" -> "Bambu PLA Basic @BBL A1").
    const baseOf = id => String(id || '').replace(/\s*@.*$/, '').trim().toUpperCase();
    const sourceBase = baseOf(sourceProfileName);
    if (sourceBase) {
      const same = byBrandNozzle.find(f => baseOf(f.id) === sourceBase) ||
        byBrand.find(f => baseOf(f.id) === sourceBase);
      if (same) return same;
    }
  }
  const extra = vendor.toLowerCase() === 'flashforge' ? [] : C5_EXTRA_VARIANT_TOKENS;

  if (bundle.spec?.slicer_version === 'crealityprint' && brand === 'vendor') {
    // Creality Print's own default line: the printer's default filament when
    // the material matches, otherwise "Hyper <material>".
    const pool = byBrandNozzle.length ? byBrandNozzle : byBrand;
    const defaults = c5ExtractStringList(bundle.machines?.[nozzle] || {}, 'default_filament_profile');
    for (const mat of candidates) {
      const def = pool.find(f => defaults.includes(f.id) &&
        String(f.material_type).toUpperCase() === String(mat).toUpperCase());
      if (def) return def;
      const hyper = pool.find(f => String(f.id).toUpperCase().startsWith(`HYPER ${String(mat).toUpperCase()} @`));
      if (hyper) return hyper;
    }
  }

  const found =
    c5PickBestFilamentMatch(candidates, byBrandNozzle, extra) ||
    c5PickBestFilamentMatch(candidates, byBrand, extra) ||
    c5PickBestFilamentMatch(candidates, byNozzle, extra) ||
    c5PickBestFilamentMatch(['PLA'], byBrandNozzle, extra) ||
    c5PickBestFilamentMatch(['PLA'], byBrand, extra) ||
    c5PickBestFilamentMatch(['PLA'], all, extra);
  if (!found) throw new Error(`No filament profile for '${materialType}'`);
  return found;
}

// TridiPort rule: use the official profile with the SAME layer height as the
// source file. If the printer has none, fall back to the standard 0.20 mm
// profile (never invent a layer height that has no official profile).
const C5_DEFAULT_LAYER_HEIGHT = 0.2;

function c5FindProcessForLayer(bundle, nozzle, targetLayerHeight) {
  const matching = bundle.processes.filter(p => p.nozzle === nozzle);
  const pool = matching.length ? matching : bundle.processes;
  if (!pool.length) throw new Error(`No process profile for nozzle ${nozzle}`);

  const same = h => Math.abs(h - targetLayerHeight) < 0.0005;
  const exact = pool.filter(p => same(p.layer_height));
  if (exact.length) {
    const standard = exact.find(p => /standard/i.test(p.id));
    return { process: standard || exact[0], exact: true };
  }

  const byDistance = (a, b) =>
    Math.abs(a.layer_height - C5_DEFAULT_LAYER_HEIGHT) -
    Math.abs(b.layer_height - C5_DEFAULT_LAYER_HEIGHT);
  const defaults = pool.slice().sort(byDistance);
  const best = defaults[0];
  const sameHeight = defaults.filter(
    p => Math.abs(p.layer_height - best.layer_height) < 0.0005
  );
  const standard = sameHeight.find(p => /standard/i.test(p.id));
  return { process: standard || best, exact: false };
}

// ---------------------------------------------------------------------------
// Settings transform (settings_converter.rs)
// ---------------------------------------------------------------------------

function c5ParseBedBounds(config) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const pt of c5ExtractStringList(config, 'printable_area')) {
    const i = pt.indexOf('x');
    if (i < 0) continue;
    const x = c5ParseF64(pt.slice(0, i));
    const y = c5ParseF64(pt.slice(i + 1));
    if (Number.isNaN(x) || Number.isNaN(y)) continue;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  if (Number.isFinite(minX) && Number.isFinite(maxX) && maxX - minX > 10 && maxY - minY > 10) {
    return { minX, maxX, minY, maxY };
  }
  return { minX: 0, maxX: 256, minY: 0, maxY: 256 };
}

function c5BedCenterX(b) { return (b.minX + b.maxX) / 2; }
function c5BedCenterY(b) { return (b.minY + b.maxY) / 2; }

function c5CoerceScalarForTarget(srcVal, targetSample) {
  if (Array.isArray(targetSample)) {
    if (Array.isArray(srcVal)) return c5Clone(srcVal);
    const s = c5ValueAsString(srcVal);
    return s === null ? null : [s];
  }
  if (Array.isArray(srcVal)) {
    if (!srcVal.length) return null;
    const s = c5ValueAsString(srcVal[0]);
    return s === null ? null : s;
  }
  const s = c5ValueAsString(srcVal);
  return s === null ? null : s;
}

function c5NormalizeProcessValue(key, val) {
  if (key === 'ensure_vertical_shell_thickness') {
    const raw = (c5ValueAsString(val) || '').trim().toLowerCase();
    const map = {
      enabled: 'ensure_all', '1': 'ensure_all', true: 'ensure_all', all: 'ensure_all',
      ensure_all: 'ensure_all',
      disabled: 'none', '0': 'none', false: 'none', none: 'none',
      ensure_critical_only: 'ensure_critical_only', critical_only: 'ensure_critical_only',
      ensure_moderate: 'ensure_moderate', moderate: 'ensure_moderate',
    };
    return Object.prototype.hasOwnProperty.call(map, raw) ? map[raw] : 'ensure_all';
  }
  return val;
}

function c5HasG92E0(gcode) {
  return gcode
    .toUpperCase()
    .split('\n')
    .map(l => l.replace(/\r$/, ''))
    .some(line => {
      const tokens = line.split(';')[0].trim().split(/\s+/).filter(Boolean);
      return tokens[0] === 'G92' && tokens[1] === 'E0';
    });
}

function c5EnsureRelativeEResetGcode(out) {
  const rel = c5ValueAsString(out.use_relative_e_distances);
  const isRel = rel !== null && (rel.trim() === '1' || rel.trim().toLowerCase() === 'true');
  if (!isRel) return;
  const before = c5ValueAsString(out.before_layer_change_gcode) || '';
  const after = c5ValueAsString(out.layer_change_gcode) || '';
  if (c5HasG92E0(before) || c5HasG92E0(after)) return;
  let updated;
  if (before.startsWith(';BEFORE_LAYER_CHANGE\n')) {
    updated = ';BEFORE_LAYER_CHANGE\nG92 E0\n' + before.slice(';BEFORE_LAYER_CHANGE\n'.length);
  } else if (!before.trim()) {
    updated = 'G92 E0';
  } else {
    updated = `${before}\nG92 E0`;
  }
  out.before_layer_change_gcode = updated;
}

function c5SanitizeProjectSchema(out) {
  if (Array.isArray(out.nozzle_type)) {
    out.nozzle_type = out.nozzle_type.length ? out.nozzle_type[0] : 'hardened_steel';
  }
  if (Array.isArray(out.nozzle_volume)) {
    out.nozzle_volume = out.nozzle_volume.length ? out.nozzle_volume[0] : '0';
  }
  if (typeof out.post_process === 'string') {
    out.post_process = out.post_process.trim() ? [out.post_process] : [];
  }
  if (Array.isArray(out.filament_diameter)) {
    out.filament_diameter = out.filament_diameter.map(() => '1.75');
  }
  for (const key of ['extruder_variant_list', 'printer_extruder_id', 'printer_extruder_variant']) {
    if (Array.isArray(out[key]) && out[key].length > 1) out[key] = [out[key][0]];
  }
  for (const k of [
    'is_custom_defined', 'z_lift_type', 'host_type', 'printhost_authorization_type',
    'printhost_ssl_ignore_revoke', 'bed_type', 'filament_id',
  ]) {
    delete out[k];
  }
}

function c5TransformProjectSettings(sourceConfig, options, profiles) {
  const warnings = [];
  const bundle = c5GetBundle(profiles, options.targetPrinterId);
  const spec = bundle.spec;
  const machine = bundle.machines[options.nozzleDiameter];
  if (!machine) {
    throw new Error(`No machine profile for ${options.targetPrinterId} nozzle ${options.nozzleDiameter}`);
  }

  let layerHeight = c5ParseF64(c5ValueAsString(sourceConfig.layer_height) ?? '');
  if (Number.isNaN(layerHeight)) layerHeight = 0.2;

  const { process, exact: layerMatched } =
    c5FindProcessForLayer(bundle, options.nozzleDiameter, layerHeight);
  if (!layerMatched) {
    warnings.push(
      `${spec.printer_name} has no official ${layerHeight} mm profile; using ${process.id}.`
    );
  }
  // Layer heights that follow the chosen official profile when the source
  // height does not exist for this printer.
  const skipDesignerKeys = layerMatched ? new Set() : new Set(['layer_height']);

  const srcColors = c5ExtractStringList(sourceConfig, 'filament_colour');
  const srcTypes = c5ExtractStringList(sourceConfig, 'filament_type');
  const srcProfiles = c5ExtractStringList(sourceConfig, 'filament_settings_id');
  const originalCount = Math.max(srcColors.length, srcTypes.length, srcProfiles.length, 1);
  const slotCount = Math.max(originalCount, spec.min_filament_slots);

  if (spec.supports_multi_color_hardware && originalCount > 4) {
    warnings.push(
      `This model uses ${originalCount} colors/filaments. All were preserved without truncation for ${spec.printer_name}.`
    );
  } else if (!spec.supports_multi_color_hardware && originalCount > 1) {
    warnings.push(
      `This model uses ${originalCount} colors, while ${spec.printer_name} is a single-extruder printer.`
    );
  }

  const resolved = [];
  const finalColors = [];
  for (let idx = 0; idx < slotCount; idx++) {
    const c = srcColors[idx];
    const color = c !== undefined && c.trim() ? c : '#FFFFFF';
    const mat = srcTypes[idx] ?? srcTypes[srcTypes.length - 1] ?? 'PLA';
    const srcProf = srcProfiles[idx] ?? srcProfiles[srcProfiles.length - 1] ?? '';
    resolved.push(
      c5ResolveFilamentProfile(bundle, options.nozzleDiameter, options.filamentBrand, mat, srcProf)
    );
    finalColors.push(color);
  }

  const filamentKeys = new Set();
  for (const rf of resolved) for (const k of Object.keys(rf.settings)) filamentKeys.add(k);

  // 1. Base: machine + process
  const out = c5Clone(machine);
  c5EnsureRelativeEResetGcode(out);
  for (const [k, v] of Object.entries(process.settings)) {
    out[k] = c5NormalizeProcessValue(k, c5Clone(v));
  }

  // 2. Preserve designer process settings
  const processDiffs = new Set();
  let preservedCount = 0;
  for (const key of C5_DESIGNER_PROCESS_KEYS) {
    if (!(key in sourceConfig)) continue;
    if (skipDesignerKeys.has(key)) continue;
    const srcVal = sourceConfig[key];
    if (key === 'tree_support_wall_count') {
      const s = c5ValueAsString(srcVal);
      if (s !== null && s.trim() === '-1') continue;
    }
    const coerced = c5CoerceScalarForTarget(srcVal, out[key]);
    if (coerced === null) continue;
    const normalized = c5NormalizeProcessValue(key, coerced);
    const baseVal = key in process.settings
      ? c5NormalizeProcessValue(key, c5Clone(process.settings[key]))
      : undefined;
    if (baseVal === undefined || !c5Equal(baseVal, normalized)) processDiffs.add(key);
    out[key] = normalized;
    preservedCount++;
  }

  // 3. Per-filament keys of length slotCount
  for (const key of filamentKeys) {
    out[key] = resolved.map(rf => {
      const v = rf.settings[key];
      if (Array.isArray(v)) return v.length ? c5Clone(v[0]) : '';
      if (v === undefined) return '';
      return c5Clone(v);
    });
  }

  // Designer temperatures on the original slots
  const filamentDiffs = Array.from({ length: slotCount }, () => new Set());
  for (const tkey of C5_DESIGNER_FILAMENT_TEMP_KEYS) {
    const srcVals = c5ExtractStringList(sourceConfig, tkey);
    if (!srcVals.length) continue;
    const target = out[tkey];
    if (!Array.isArray(target)) continue;
    for (let idx = 0; idx < Math.min(originalCount, target.length); idx++) {
      const srcTemp = srcVals[idx];
      if (srcTemp === undefined) continue;
      const num = c5ParseF64(srcTemp.trim());
      if (Number.isNaN(num) || num < 0 || num > 350) continue;
      if (!c5Equal(target[idx], srcTemp)) {
        target[idx] = srcTemp;
        filamentDiffs[idx].add(tkey);
        preservedCount++;
      }
    }
  }

  out.filament_colour = finalColors.slice();
  out.filament_multi_colour = finalColors.slice();
  out.filament_settings_id = resolved.map(f => f.id);
  // Creality Print identifies filaments by filament_id (e.g. 01001 = Hyper PLA).
  out.filament_ids = resolved.map(f =>
    (spec.slicer_version === 'crealityprint' && c5ValueAsString(f.settings?.filament_id)) || f.setting_id);
  out.filament_map = spec.physical_extruders > 1
    ? Array.from({ length: slotCount }, (_, i) => String((i % spec.physical_extruders) + 1))
    : Array.from({ length: slotCount }, () => '1');
  out.filament_self_index = Array.from({ length: slotCount }, (_, i) => String(i + 1));
  out.flush_multiplier = Array.from({ length: slotCount }, () => '0.3');
  out.flush_volumes_vector = Array.from({ length: slotCount * 2 }, () => '140');

  const origMatrix = c5ExtractStringList(sourceConfig, 'flush_volumes_matrix');
  const matrix = [];
  for (let r = 0; r < slotCount; r++) {
    for (let c = 0; c < slotCount; c++) {
      if (r < originalCount && c < originalCount && origMatrix.length >= originalCount * originalCount) {
        matrix.push(origMatrix[r * originalCount + c]);
      } else {
        matrix.push(r === c ? '0' : '623');
      }
    }
  }
  out.flush_volumes_matrix = matrix;

  // 4. Project / bed metadata
  out.from = 'project';
  out.name = 'project_settings';
  out.version = '2.3.0';
  out.curr_bed_type = C5_BED_SLICER_NAMES[options.bedType] || C5_BED_SLICER_NAMES.textured_pei;
  out.default_filament_profile = [resolved[0].id];
  out.default_print_profile = process.id;
  out.print_settings_id = process.id;
  out.upward_compatible_machine = [];

  c5SanitizeProjectSchema(out);

  const machineDiffs = C5_ORCA_MACHINE_OVERRIDE_KEYS.filter(k => k in out).sort();
  out.different_settings_to_system = [
    c5SortedUnique(processDiffs).join(';'),
    ...filamentDiffs.map(s => c5SortedUnique(s).join(';')),
    machineDiffs.join(';'),
  ];

  const es = c5ValueAsString(out.enable_support);
  const enableSupport = es !== null && (es === '1' || es.toLowerCase() === 'true');

  return {
    config: out,
    appliedProcessProfile: process.id,
    filamentCountFinal: slotCount,
    preservedSettingsCount: preservedCount,
    enableSupport,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// XML parsing (xml_parser.rs)
// ---------------------------------------------------------------------------

function c5Parse3dModel(xml) {
  let application = '';
  const resources = new Map();
  const buildItems = [];
  const instanceCounters = new Map();
  let currentObj = null;
  let inMesh = false;

  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let m;
  while ((m = re.exec(xml))) {
    const closing = m[1] === '/';
    const name = c5LocalName(m[2]);
    const selfClosing = m[4] === '/';

    if (closing) {
      if (name === 'mesh') inMesh = false;
      else if (name === 'object' && currentObj) {
        resources.set(currentObj.id, currentObj);
        currentObj = null;
      }
      continue;
    }

    switch (name) {
      case 'metadata': {
        const attrs = c5ParseAttrs(m[3]);
        if (attrs.name === 'Application' && !selfClosing) {
          const end = xml.indexOf('<', re.lastIndex);
          if (end > re.lastIndex) {
            application = c5XmlUnescape(xml.slice(re.lastIndex, end)).trim();
          }
        }
        break;
      }
      case 'object': {
        if (selfClosing) break;
        const attrs = c5ParseAttrs(m[3]);
        currentObj = { id: attrs.id || '', components: [], inlineVertices: [] };
        break;
      }
      case 'mesh':
        if (!selfClosing) inMesh = true;
        break;
      case 'triangles': {
        // Triangles are not needed for bounds; skip the whole block quickly.
        if (!selfClosing) {
          const end = xml.indexOf('</', re.lastIndex);
          const close = end >= 0 ? xml.indexOf('triangles>', end) : -1;
          if (close >= 0) re.lastIndex = close + 'triangles>'.length;
        }
        break;
      }
      case 'component': {
        if (currentObj) {
          const attrs = c5ParseAttrs(m[3]);
          currentObj.components.push({
            path: attrs['p:path'] ?? attrs.path ?? '',
            objectId: attrs.objectid || '',
            transform: c5MatParse(attrs.transform),
          });
        }
        break;
      }
      case 'vertex': {
        if (inMesh && currentObj) {
          const attrs = c5ParseAttrs(m[3]);
          const x = c5ParseF64(attrs.x), y = c5ParseF64(attrs.y), z = c5ParseF64(attrs.z);
          if (!Number.isNaN(x) && !Number.isNaN(y) && !Number.isNaN(z)) {
            currentObj.inlineVertices.push([x, y, z]);
          }
        }
        break;
      }
      case 'item': {
        const attrs = c5ParseAttrs(m[3]);
        const oid = attrs.objectid || '';
        const idx = instanceCounters.get(oid) || 0;
        instanceCounters.set(oid, idx + 1);
        buildItems.push({ objectId: oid, instanceIndex: idx, transform: c5MatParse(attrs.transform) });
        break;
      }
      default:
        break;
    }
  }

  return { application, resources, buildItems };
}

function c5ParseModelSettings(xml) {
  const objects = new Map();
  const plates = [];
  let curObj = null, curPart = null, curPlate = null;
  let inInstance = false, instObjId = '', instId = 0;

  const handleMeta = attrs => {
    const key = attrs.key;
    if (key === undefined) return;
    const val = attrs.value ?? '';
    if (inInstance) {
      if (key === 'object_id') instObjId = val;
      else if (key === 'instance_id') {
        const n = c5ParseUsize(val);
        instId = Number.isNaN(n) ? 0 : n;
      }
      return;
    }
    if (curPart) return;
    if (curObj) return;
    if (curPlate) {
      if (key === 'plater_id') {
        const n = c5ParseUsize(val);
        if (!Number.isNaN(n)) curPlate.platerId = n;
      } else if (key === 'thumbnail_file') {
        curPlate.thumbnailFile = val;
      }
    }
  };

  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let m;
  while ((m = re.exec(xml))) {
    const closing = m[1] === '/';
    const name = c5LocalName(m[2]);
    const selfClosing = m[4] === '/';
    if (closing) {
      if (name === 'part') {
        if (curObj && curPart) curObj.parts.set(curPart.id, curPart);
        curPart = null;
      } else if (name === 'object') {
        if (curObj) objects.set(curObj.id, curObj);
        curObj = null;
      } else if (name === 'model_instance') {
        inInstance = false;
        if (curPlate && instObjId) curPlate.instances.push([instObjId, instId]);
      } else if (name === 'plate') {
        if (curPlate) plates.push(curPlate);
        curPlate = null;
      }
      continue;
    }
    if (name === 'metadata') {
      handleMeta(c5ParseAttrs(m[3]));
      continue;
    }
    if (selfClosing) continue;
    const attrs = c5ParseAttrs(m[3]);
    if (name === 'object') {
      curObj = { id: attrs.id || '', parts: new Map() };
    } else if (name === 'part') {
      curPart = { id: attrs.id || '', subtype: attrs.subtype || 'normal_part' };
    } else if (name === 'plate') {
      curPlate = { platerId: plates.length + 1, thumbnailFile: null, instances: [] };
    } else if (name === 'model_instance') {
      inInstance = true;
      instObjId = '';
      instId = 0;
    }
  }
  return { objects, plates };
}

function c5IsNonPrintableSubtype(s) {
  return s === 'modifier_part' || s === 'negative_part' ||
    s === 'support_enforcer' || s === 'support_blocker';
}

function c5DetectSourcePlateSpacing(application, bedWidth) {
  const a = String(application || '').toLowerCase();
  if (a.includes('orca-flashforge') || a.includes('flashstudio') || a.includes('bambustudio-2.3')) {
    return bedWidth + 50;
  }
  return bedWidth * 1.2;
}

function c5ExtendBounds(slot, p) {
  if (!slot.seen) {
    slot.min = p.slice();
    slot.max = p.slice();
    slot.seen = true;
    return;
  }
  for (let a = 0; a < 3; a++) {
    if (p[a] < slot.min[a]) slot.min[a] = p[a];
    if (p[a] > slot.max[a]) slot.max[a] = p[a];
  }
}

function c5MergeBounds(target, src) {
  if (!src.seen) return;
  if (!target.seen) {
    target.min = src.min.slice();
    target.max = src.max.slice();
    target.seen = true;
    return;
  }
  for (let a = 0; a < 3; a++) {
    target.min[a] = Math.min(target.min[a], src.min[a]);
    target.max[a] = Math.max(target.max[a], src.max[a]);
  }
}

function c5ScanObjectVertexBounds(xml, queries, slots) {
  // queries: Map<objectId, Array<{slot, matrix}>>
  const re = /<(\/?)(?:[\w.-]+:)?(object|vertex|triangles)\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let active = null;
  let local = null;
  const flush = () => {
    if (!active) return;
    active.forEach((qt, i) => c5MergeBounds(slots[qt.slot], local[i]));
    active = null;
    local = null;
  };
  let m;
  while ((m = re.exec(xml))) {
    const closing = m[1] === '/';
    const name = m[2];
    if (name === 'vertex') {
      if (!active || closing) continue;
      const a = m[3];
      const xm = /\bx\s*=\s*"([^"]*)"/.exec(a);
      const ym = /\by\s*=\s*"([^"]*)"/.exec(a);
      const zm = /\bz\s*=\s*"([^"]*)"/.exec(a);
      if (!xm || !ym || !zm) continue;
      const x = c5ParseF64(xm[1]), y = c5ParseF64(ym[1]), z = c5ParseF64(zm[1]);
      if (Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z)) continue;
      for (let i = 0; i < active.length; i++) {
        c5ExtendBounds(local[i], c5MatApply(active[i].matrix, x, y, z));
      }
    } else if (name === 'triangles') {
      if (!closing && m[4] !== '/') {
        const close = xml.indexOf('</', re.lastIndex);
        const end = close >= 0 ? xml.indexOf('>', xml.indexOf('triangles', close)) : -1;
        if (end >= 0) re.lastIndex = end + 1;
      }
    } else if (name === 'object') {
      if (closing) {
        flush();
      } else {
        flush();
        const id = c5ParseAttrs(m[3]).id;
        const targets = id !== undefined ? queries.get(id) : undefined;
        if (targets) {
          active = targets;
          local = targets.map(() => ({ min: null, max: null, seen: false }));
        }
      }
    }
  }
  flush();
}

async function c5ComputeInstanceWorldBounds(zip, nameMap, parsed, modelSettings) {
  const items = parsed.buildItems;
  const slots = items.map(() => ({ min: null, max: null, seen: false }));
  const external = new Map(); // path -> Map(objectId -> targets)

  items.forEach((item, slotIdx) => {
    const res = parsed.resources.get(item.objectId);
    if (!res) return;
    const objMeta = modelSettings?.objects.get(item.objectId);

    if (!res.components.length && res.inlineVertices.length) {
      for (const v of res.inlineVertices) {
        c5ExtendBounds(slots[slotIdx], c5MatApply(item.transform, v[0], v[1], v[2]));
      }
      return;
    }
    for (const comp of res.components) {
      const pm = objMeta?.parts.get(comp.objectId);
      if (pm && c5IsNonPrintableSubtype(pm.subtype)) continue;
      const combined = c5MatMul(item.transform, comp.transform);
      if (!comp.path.trim()) {
        const localObj = parsed.resources.get(comp.objectId);
        if (localObj) {
          for (const v of localObj.inlineVertices) {
            c5ExtendBounds(slots[slotIdx], c5MatApply(combined, v[0], v[1], v[2]));
          }
        }
        continue;
      }
      const p = c5NormPath(comp.path);
      if (!external.has(p)) external.set(p, new Map());
      const byObj = external.get(p);
      if (!byObj.has(comp.objectId)) byObj.set(comp.objectId, []);
      byObj.get(comp.objectId).push({ slot: slotIdx, matrix: combined });
    }
  });

  for (const [path, queries] of external) {
    const realName = nameMap.get(path);
    if (!realName) continue;
    const text = await zip.file(realName).async('string');
    c5ScanObjectVertexBounds(text, queries, slots);
  }

  const map = new Map();
  items.forEach((item, i) => {
    const s = slots[i];
    if (s.seen && Number.isFinite(s.min[0])) {
      map.set(`${item.objectId}\u0000${item.instanceIndex}`, [s.min, s.max]);
    }
  });
  return map;
}

function c5ComputePlateBoundsFromMap(boundsMap, instances) {
  const wmin = [Infinity, Infinity, Infinity];
  const wmax = [-Infinity, -Infinity, -Infinity];
  let found = false;
  for (const [oid, idx] of instances) {
    let b = boundsMap.get(`${oid}\u0000${idx}`);
    if (!b) {
      for (const [k, v] of boundsMap) {
        if (k.split('\u0000')[0] === oid) { b = v; break; }
      }
    }
    if (!b) continue;
    for (let a = 0; a < 3; a++) {
      wmin[a] = Math.min(wmin[a], b[0][a]);
      wmax[a] = Math.max(wmax[a], b[1][a]);
    }
    found = true;
  }
  return found && Number.isFinite(wmin[0]) ? [wmin, wmax] : null;
}

// ---------------------------------------------------------------------------
// Plate positioning (xml_rewriter.rs)
// ---------------------------------------------------------------------------

function c5BuildPlateGroups(parsed, modelSettings, sourceBed, spacingX, spacingY) {
  const groups = [];
  const assigned = new Set();
  const key = (o, i) => `${o}\u0000${i}`;

  if (modelSettings) {
    for (const pm of modelSettings.plates) {
      const plateItems = [];
      for (const [oid, idx] of pm.instances) {
        const exists =
          parsed.buildItems.some(b => b.objectId === oid && b.instanceIndex === idx) ||
          parsed.buildItems.some(b => b.objectId === oid);
        if (exists && !assigned.has(key(oid, idx))) {
          assigned.add(key(oid, idx));
          plateItems.push([oid, idx]);
        }
      }
      if (plateItems.length) groups.push(plateItems);
    }
  }

  const leftover = new Map();
  for (const item of parsed.buildItems) {
    const k = key(item.objectId, item.instanceIndex);
    if (assigned.has(k)) continue;
    const col = c5RoundHalfAway((item.transform[9] - c5BedCenterX(sourceBed)) / spacingX);
    const row = c5RoundHalfAway((item.transform[10] - c5BedCenterY(sourceBed)) / spacingY);
    const slotKey = `${col},${row}`;
    if (!leftover.has(slotKey)) leftover.set(slotKey, { col, row, items: [] });
    leftover.get(slotKey).items.push([item.objectId, item.instanceIndex]);
  }
  const sorted = Array.from(leftover.values()).sort((a, b) => a.col - b.col || a.row - b.row);
  for (const s of sorted) groups.push(s.items);
  return groups;
}

// Rust's f64::round rounds half away from zero.
function c5RoundHalfAway(v) {
  return v < 0 ? -Math.round(-v) : Math.round(v);
}

function c5ComputeItemDeltas(parsed, modelSettings, boundsMap, sourceBed, spec, recenter) {
  const bedW = sourceBed.maxX - sourceBed.minX;
  const bedD = sourceBed.maxY - sourceBed.minY;
  const spacingX = c5DetectSourcePlateSpacing(parsed.application, bedW);
  const spacingY = c5DetectSourcePlateSpacing(parsed.application, bedD);

  const groups = c5BuildPlateGroups(parsed, modelSettings, sourceBed, spacingX, spacingY);
  const cols = Math.max(Math.ceil(Math.sqrt(groups.length)), 1);
  const used = new Set();
  const deltas = new Map();
  const plateLayout = [];
  let didRecenter = false;

  const tSpacingX = spec.plate_spacing_mm;
  const tSpacingY = spec.bed_depth * 1.2;
  const dstCx = spec.bed_origin_x + spec.bed_width / 2;
  const dstCy = spec.bed_origin_y + spec.bed_depth / 2;
  const differentOrigin =
    Math.abs(sourceBed.minX - spec.bed_origin_x) > 0.5 ||
    Math.abs(sourceBed.minY - spec.bed_origin_y) > 0.5;

  for (const group of groups) {
    let bboxCx, bboxCy;
    const b = c5ComputePlateBoundsFromMap(boundsMap, group);
    if (b) {
      bboxCx = (b[0][0] + b[1][0]) / 2;
      bboxCy = (b[0][1] + b[1][1]) / 2;
    } else {
      let sx = 0, sy = 0, n = 0;
      for (const [oid, idx] of group) {
        const it =
          parsed.buildItems.find(x => x.objectId === oid && x.instanceIndex === idx) ||
          parsed.buildItems.find(x => x.objectId === oid);
        if (it) { sx += it.transform[9]; sy += it.transform[10]; n++; }
      }
      bboxCx = n ? sx / n : c5BedCenterX(sourceBed);
      bboxCy = n ? sy / n : c5BedCenterY(sourceBed);
    }

    let col = c5RoundHalfAway((bboxCx - c5BedCenterX(sourceBed)) / spacingX);
    let row = c5RoundHalfAway((bboxCy - c5BedCenterY(sourceBed)) / spacingY);

    if (used.has(`${col},${row}`)) {
      for (let idx = 0; ; idx++) {
        const cc = idx % cols;
        const rr = -Math.trunc(idx / cols);
        if (!used.has(`${cc},${rr}`)) { col = cc; row = rr; break; }
      }
    }
    used.add(`${col},${row}`);

    const targetCx = dstCx + col * tSpacingX;
    const targetCy = dstCy + row * tSpacingY;
    let dx, dy;
    if (recenter) {
      dx = targetCx - bboxCx;
      dy = targetCy - bboxCy;
      if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) didRecenter = true;
    } else if (differentOrigin) {
      dx = targetCx - (c5BedCenterX(sourceBed) + col * spacingX);
      dy = targetCy - (c5BedCenterY(sourceBed) + row * spacingY);
      didRecenter = true;
    } else {
      dx = col * (tSpacingX - spacingX);
      dy = row * (tSpacingY - spacingY);
    }
    for (const [oid, idx] of group) deltas.set(`${oid}\u0000${idx}`, [dx, dy]);
    plateLayout.push({ group, offX: col * tSpacingX, offY: row * tSpacingY });
  }
  return { deltas, didRecenter, plateLayout };
}

function c5Rewrite3dModel(xml, deltas, application = 'OrcaSlicer-2.3.0') {
  const counters = new Map();
  let out = xml.replace(
    /<((?:[\w.-]+:)?item)\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g,
    (whole, tagName, attrText, selfClose) => {
      const attrs = c5ParseAttrs(attrText);
      const oid = attrs.objectid || '';
      const idx = counters.get(oid) || 0;
      counters.set(oid, idx + 1);
      const [dx, dy] = deltas.get(`${oid}\u0000${idx}`) || [0, 0];
      const trRe = /(\stransform\s*=\s*)("([^"]*)"|'([^']*)')/;
      let newAttrs;
      if (trRe.test(attrText)) {
        newAttrs = attrText.replace(trRe, (_w, pre, _q, dq, sq) => {
          const mat = c5MatParse(c5XmlUnescape(dq !== undefined ? dq : sq));
          mat[9] += dx;
          mat[10] += dy;
          return `${pre}"${c5MatFormat(mat)}"`;
        });
      } else if (Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6) {
        const mat = C5_IDENTITY.slice();
        mat[9] = dx;
        mat[10] = dy;
        newAttrs = `${attrText.replace(/\s+$/, '')} transform="${c5MatFormat(mat)}"`;
      } else {
        newAttrs = attrText;
      }
      return `<${tagName}${newAttrs}${selfClose}>`;
    }
  );
  out = out.replace(
    /(<(?:[\w.-]+:)?metadata\b[^>]*\bname\s*=\s*"Application"[^>]*>)([^<]*)(<\/)/,
    (_w, open, _text, close) => `${open}${application}${close}`
  );
  return out;
}

function c5RewriteModelSettings(xml, enableSupport, slotCount) {
  const mapsVal = Array.from({ length: Math.max(slotCount, 1) }, () => '1').join(' ');

  // filament_maps inside every <plate>
  let out = xml.replace(/<plate\b[\s\S]*?<\/plate>/g, block =>
    block.replace(
      /(<metadata\b[^>]*\bkey\s*=\s*"filament_maps"[^>]*\bvalue\s*=\s*")[^"]*(")/g,
      `$1${mapsVal}$2`
    ).replace(
      /(<metadata\b[^>]*\bvalue\s*=\s*")[^"]*("[^>]*\bkey\s*=\s*"filament_maps")/g,
      `$1${mapsVal}$2`
    )
  );

  if (enableSupport) {
    out = out.replace(/<object\b[^>]*>[\s\S]*?<\/object>/g, block => {
      if (/^<object\b[^>]*\/>/.test(block)) return block;
      if (/<metadata\b[^>]*\bkey\s*=\s*"enable_support"/.test(block)) return block;
      return block.replace(/<\/object>$/, '<metadata key="enable_support" value="1"/></object>');
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Prime tower placement (Orca targets only)
// Bambu projects keep the tower position for a 256 mm bed; Orca otherwise
// falls back to its default (15, 220), which is off the plate on 220 mm beds.
// Place it inside the target bed, clear of the objects of each plate.
// ---------------------------------------------------------------------------

function c5Num(config, key, fallback) {
  const v = c5ParseF64(c5ValueAsString(config[key]) ?? '');
  return Number.isFinite(v) ? v : fallback;
}

function c5EstimateTowerDepth(config, width, filamentCount) {
  const layer = Math.max(c5Num(config, 'layer_height', 0.2), 0.05);
  const prime = c5Num(config, 'prime_volume', 45);
  const flushes = c5ExtractStringList(config, 'flush_volumes_matrix')
    .map(c5ParseF64).filter(v => Number.isFinite(v) && v > 0);
  const flush = flushes.length ? flushes.reduce((a, b) => a + b, 0) / flushes.length : 140;
  const changes = Math.min(Math.max(filamentCount - 1, 1), 2);
  const rawBrim = c5Num(config, 'prime_tower_brim_width', 3);
  const brim = rawBrim < 0 ? 5 : rawBrim; // -1 = automatic brim
  const depth = (changes * (flush + prime)) / (layer * width);
  return Math.min(Math.max(depth, 10), 90) + 2 * brim + 3;
}

function c5PlaceWipeTowers(config, plateLayout, boundsMap, deltas, filamentCount) {
  const enabled = (c5ValueAsString(config.enable_prime_tower) || '').trim();
  if (!(enabled === '1' || enabled.toLowerCase() === 'true') || filamentCount < 2) return null;
  const bed = c5ParseBedBounds(config);
  // Orca draws the tower wider than prime_tower_width (rib walls + brim),
  // so keep a generous margin from the bed edges.
  const margin = 10;
  const gap = 4;
  const baseWidth = c5Num(config, 'prime_tower_width', 60);
  const widths = [baseWidth, 50, 40, 35, 30].filter((w, i, a) => w <= baseWidth && a.indexOf(w) === i);
  const xs = [], ys = [];
  let chosenWidth = baseWidth;
  let clashes = 0;

  const placements = plateLayout.map(({ group, offX, offY }) => {
    const boxes = [];
    for (const [oid, idx] of group) {
      const b = boundsMap.get(`${oid}\u0000${idx}`);
      const d = deltas.get(`${oid}\u0000${idx}`) || [0, 0];
      if (!b) continue;
      boxes.push([b[0][0] + d[0] - offX - gap, b[0][1] + d[1] - offY - gap,
                  b[1][0] + d[0] - offX + gap, b[1][1] + d[1] - offY + gap]);
    }
    const overlap = (x, y, w, h) => boxes.reduce((sum, b) => {
      const ox = Math.min(x + w, b[2]) - Math.max(x, b[0]);
      const oy = Math.min(y + h, b[3]) - Math.max(y, b[1]);
      return sum + (ox > 0 && oy > 0 ? ox * oy : 0);
    }, 0);
    let best = null;
    for (const w of widths) {
      const h = c5EstimateTowerDepth(config, w, filamentCount);
      const x0 = bed.minX + margin, x1 = bed.maxX - margin - w;
      const y0 = bed.minY + margin, y1 = bed.maxY - margin - h;
      if (x1 < x0 || y1 < y0) continue;
      for (let y = y1; y >= y0 - 1e-6; y -= 2.5) {
        for (let x = x1; x >= x0 - 1e-6; x -= 2.5) {
          const o = overlap(x, y, w, h);
          // Prefer no overlap, then the widest tower, then back-right.
          if (!best || o < best.o - 1e-6) best = { x, y, w, o };
          if (best.o === 0) break;
        }
        if (best && best.o === 0) break;
      }
      if (best && best.o === 0) break;
    }
    return best;
  });

  if (!placements.length || placements.some(p => !p)) return null;
  chosenWidth = Math.min(...placements.map(p => p.w));
  for (const p of placements) {
    xs.push(p.x.toFixed(3));
    ys.push(p.y.toFixed(3));
    if (p.o > 0) clashes++;
  }
  config.wipe_tower_x = xs;
  config.wipe_tower_y = ys;
  if (chosenWidth !== baseWidth) config.prime_tower_width = String(chosenWidth);
  return { width: chosenWidth, clashes };
}

// ---------------------------------------------------------------------------
// Settings from the options page
// ---------------------------------------------------------------------------

async function c5ReadUserOptions() {
  try {
    const api = typeof browser !== 'undefined' && browser?.storage ? browser : chrome;
    const data = await new Promise((resolve, reject) => {
      try {
        const maybe = api.storage.sync.get({ [C5_SETTINGS_STORAGE_KEY]: {} }, r => resolve(r));
        if (maybe && typeof maybe.then === 'function') maybe.then(resolve, reject);
      } catch (e) {
        reject(e);
      }
    });
    return { ...C5_DEFAULT_OPTIONS, ...(data?.[C5_SETTINGS_STORAGE_KEY] || {}) };
  } catch (err) {
    console.warn('[TridiPort] Could not read settings, using defaults:', err);
    return { ...C5_DEFAULT_OPTIONS };
  }
}

// ---------------------------------------------------------------------------
// Main entry (convert_service.rs)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Creality Print projects
// Creality Print treats a 3MF as its own project only when it has
// Metadata/creality.config; otherwise it asks for a printer and replaces the
// profiles. Its 7.1 release also rejects two values Bambu files use.
// ---------------------------------------------------------------------------

const C5_CP_VERSION = '7.1.0.4414';
const C5_CP_APPLICATION = `Creality_Print V${C5_CP_VERSION} Release`;

function c5CrealityPrintConfig(date) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<config>',
    '    <metadata key="Company" value="Creality"/>',
    '    <metadata key="Application" value="Creality_Print"/>',
    `    <metadata key="AppVersion" value="${C5_CP_VERSION}"/>`,
    '    <metadata key="AppStage" value="Release"/>',
    '    <metadata key="FileVersion" value="1.0"/>',
    '    <metadata key="FileType" value="Undefined"/>',
    `    <metadata key="CreationDate" value="${date}"/>`,
    '</config>',
    '',
  ].join('\n');
}

function c5CrealityPrintSliceInfo() {
  const v = C5_CP_VERSION.split('.').map((n, i) => (i < 3 ? n.padStart(2, '0') : n)).join('.');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<config>',
    '  <header>',
    '    <header_item key="X-CX-Client-Type" value="creality_print"/>',
    `    <header_item key="X-CX-Client-Version" value="${v}"/>`,
    '  </header>',
    '</config>',
    '',
  ].join('\n');
}

// Options Creality Print keeps as a single value where Orca/Bambu use lists.
const C5_CP_SCALAR_KEYS = ['flush_multiplier', 'material_flow_temp_graph'];

function c5ApplyCrealityPrintFixups(config, process) {
  config.version = C5_CP_VERSION;
  for (const key of C5_CP_SCALAR_KEYS) {
    if (Array.isArray(config[key])) config[key] = config[key].length ? String(config[key][0]) : '';
  }
  // -1 (automatic) is not accepted by Creality Print 7.1: use the profile value.
  const raft = c5ParseF64(c5ValueAsString(config.raft_first_layer_expansion) ?? '');
  if (!Number.isFinite(raft) || raft < 0) {
    const fromProfile = c5ParseF64(c5ValueAsString(process?.settings?.raft_first_layer_expansion) ?? '');
    config.raft_first_layer_expansion = String(Number.isFinite(fromProfile) && fromProfile >= 0 ? fromProfile : 2);
  }
  // 0 ("default filament") arrived in 7.2; 7.1 needs 1, which 7.2+ maps back to 0.
  for (const key of ['wall_filament', 'sparse_infill_filament', 'solid_infill_filament']) {
    if (!(key in config)) continue;
    const n = c5ParseUsize(c5ValueAsString(config[key]));
    if (!Number.isFinite(n) || n < 1) config[key] = '1';
  }
}

function c5ShouldStripEntry(name) {
  if (name === 'Metadata/cut_information.xml' || name === 'Metadata/filament_sequence.json') return true;
  return name.startsWith('Metadata/plate_') && name.endsWith('.json');
}

async function c5ConvertBuffer(inputBuffer, options, profiles) {
  const opts = { ...C5_DEFAULT_OPTIONS, ...(options || {}) };
  const bundle = c5GetBundle(profiles, opts.targetPrinterId);
  if (!bundle.nozzles.includes(opts.nozzleDiameter)) opts.nozzleDiameter = '0.4';

  const zip = await JSZip.loadAsync(inputBuffer, { createFolders: false });
  const nameMap = new Map();
  zip.forEach((relPath, file) => {
    if (!file.dir) nameMap.set(relPath.replace(/\\/g, '/'), relPath);
  });

  const readText = async name => {
    const real = nameMap.get(name);
    return real ? zip.file(real).async('string') : null;
  };

  const projectText = await readText('Metadata/project_settings.config');
  let sourceConfig = {};
  if (projectText) {
    try {
      sourceConfig = JSON.parse(projectText);
    } catch (e) {
      throw new Error('Metadata/project_settings.config is not valid JSON (not a Bambu/Orca project?)');
    }
  }

  const modelXml = await readText('3D/3dmodel.model');
  if (modelXml === null) throw new Error('Invalid 3MF: missing 3D/3dmodel.model');
  const modelSettingsXml = await readText('Metadata/model_settings.config');

  const parsed = c5Parse3dModel(modelXml);
  const modelSettings = modelSettingsXml !== null ? c5ParseModelSettings(modelSettingsXml) : null;

  const sourceBed = c5ParseBedBounds(sourceConfig);
  const transformed = c5TransformProjectSettings(sourceConfig, opts, profiles);

  const boundsMap = await c5ComputeInstanceWorldBounds(zip, nameMap, parsed, modelSettings);
  const { deltas, didRecenter, plateLayout } = c5ComputeItemDeltas(
    parsed, modelSettings, boundsMap, sourceBed, bundle.spec, opts.recenterIfDifferentBed
  );
  const isCrealityPrint = bundle.spec.slicer_version === 'crealityprint';
  if (isCrealityPrint) {
    const process = bundle.processes.find(p => p.id === transformed.appliedProcessProfile);
    c5ApplyCrealityPrintFixups(transformed.config, process);
  }
  if (bundle.spec.slicer_version === 'orca' || isCrealityPrint) {
    const tower = c5PlaceWipeTowers(
      transformed.config, plateLayout, boundsMap, deltas, transformed.filamentCountFinal
    );
    if (tower && tower.clashes) {
      transformed.warnings.push(
        'A torre de limpeza não coube livre na mesa em ' + tower.clashes +
        ' placa(s); confira a posição dela no fatiador.'
      );
    }
  }

  const replacements = new Map();
  replacements.set('Metadata/project_settings.config', JSON.stringify(transformed.config, null, 2));
  replacements.set('3D/3dmodel.model', c5Rewrite3dModel(
    modelXml, deltas, isCrealityPrint ? C5_CP_APPLICATION : undefined
  ));
  if (isCrealityPrint) {
    const today = new Date().toISOString().slice(0, 10);
    replacements.set('Metadata/creality.config', c5CrealityPrintConfig(today));
    replacements.set('Metadata/slice_info.config', c5CrealityPrintSliceInfo());
  }
  if (modelSettingsXml !== null) {
    replacements.set(
      'Metadata/model_settings.config',
      c5RewriteModelSettings(modelSettingsXml, transformed.enableSupport, transformed.filamentCountFinal)
    );
  }

  // Patch the loaded archive in place: unchanged deflated entries are copied
  // as raw compressed bytes by JSZip (like raw_copy_file in the Rust app).
  for (const [norm, real] of nameMap) {
    if (replacements.has(norm)) {
      if (real !== norm) zip.remove(real);
      continue;
    }
    if (c5ShouldStripEntry(norm)) zip.remove(real);
  }
  for (const [name, text] of replacements) {
    zip.file(name, text, { createFolders: false });
  }

  const bytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    bytes,
    report: {
      targetPrinter: bundle.spec.printer_name,
      fileSuffix: bundle.spec.file_suffix,
      nozzle: opts.nozzleDiameter,
      processProfile: transformed.appliedProcessProfile,
      filamentSlots: transformed.filamentCountFinal,
      preservedSettings: transformed.preservedSettingsCount,
      plates: modelSettings ? modelSettings.plates.length : 1,
      recentered: didRecenter,
      warnings: transformed.warnings,
    },
  };
}

// Called by content.js in place of the U1 converter.
async function convertToCreator5(inputBuffer, opts = {}) {
  const diagnostics = opts.u1Diagnostics;
  const stage = (id, fn) => {
    try { diagnostics?.[fn]?.(id, id); } catch (_) { /* diagnostics are optional */ }
  };
  stage('convert-creator5', 'startStage');
  const userOptions = opts.ffc5Settings || await c5ReadUserOptions();
  const profiles = await c5LoadProfilesFor(
    opts.ffc5Printer || { engine: 'bridge', id: userOptions.targetPrinterId }
  );
  const result = await c5ConvertBuffer(inputBuffer, userOptions, profiles);
  try { diagnostics?.setMetadata?.({ creator5: result.report }); } catch (_) { /* optional */ }
  stage('convert-creator5', 'completeStage');
  console.log('[TridiPort] conversion report:', result.report);
  convertToCreator5.lastReport = result.report;
  return result.bytes;
}


// ---------------------------------------------------------------------------
// Printer registry — the single place to add printers.
//   engine 'bridge': Flashforge Bridge engine + bundle in assets/c5/profiles.json
//                    (profileId = key of that bundle).
//   engine 'u1':     original MakerWorld-to-U1 converter (converter.js).
// To add a printer later (e.g. Anycubic / Creality), add its machine/process/
// filament profiles as a new bundle in profiles.json and one entry here.
// ---------------------------------------------------------------------------

const FF_NOZZLES = ['0.25', '0.4', '0.6', '0.8'];

const FFC5_PRINTERS = [
  { id: 'creator5', vendor: 'Flashforge', label: 'Creator 5', engine: 'bridge', profileId: 'creator5', fileSuffix: '_CREATOR5', nozzles: FF_NOZZLES },
  { id: 'creator5_pro', vendor: 'Flashforge', label: 'Creator 5 Pro', engine: 'bridge', profileId: 'creator5_pro', fileSuffix: '_CREATOR5PRO', nozzles: FF_NOZZLES },
  { id: 'ad5x', vendor: 'Flashforge', label: 'AD5X', engine: 'bridge', profileId: 'ad5x', fileSuffix: '_AD5X', nozzles: FF_NOZZLES },
  { id: 'ad5m', vendor: 'Flashforge', label: 'AD5M', engine: 'bridge', profileId: 'ad5m', fileSuffix: '_AD5M', nozzles: FF_NOZZLES },
  { id: 'ad5m_pro', vendor: 'Flashforge', label: 'AD5M Pro', engine: 'bridge', profileId: 'ad5m_pro', fileSuffix: '_AD5MPRO', nozzles: FF_NOZZLES },
  { id: 'snapmaker_u1', vendor: 'Snapmaker', label: 'Snapmaker U1', engine: 'u1', fileSuffix: '-U1', nozzles: ['0.4'] },
  ...(typeof ORCA_PRINTERS !== 'undefined' ? ORCA_PRINTERS : []),
];

// Every file suffix TridiPort can add, so a re-converted file is not suffixed twice.
const FFC5_FILE_SUFFIX_RE = new RegExp(
  '(' + FFC5_PRINTERS
    .map(p => String(p.fileSuffix || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter(Boolean)
    .join('|') + ')$',
  'i'
);

function ffc5FindPrinter(id) {
  return FFC5_PRINTERS.find(p => p.id === id) || FFC5_PRINTERS[0];
}

let ffc5ActivePrinter = FFC5_PRINTERS[0];
let ffc5SettingsCache = null;

// True once the settings are loaded and "Já abrir selecionado" is on.
function ffc5AutoSelectEnabled() {
  return Boolean(ffc5SettingsCache && ffc5SettingsCache.autoSelect !== false);
}

function ffc5PrinterLabel() {
  return ffc5ActivePrinter.label;
}

function ffc5ButtonText(state) {
  const name = ffc5ActivePrinter.label;
  if (state === 'converting') return `Convertendo para ${name}`;
  if (state === 'success') return `Arquivo ${name} pronto`;
  return `Converter para ${name}`;
}

// Update labels already injected in the MakerWorld page.
function ffc5RefreshPageLabels() {
  try {
    document.querySelectorAll('[data-ffc5-printer-label]').forEach(el => {
      el.textContent = ffc5PrinterLabel();
    });
    document.querySelectorAll('[data-ffc5-dropdown-button] span').forEach(el => {
      el.textContent = ffc5PrinterLabel();
    });
    document.querySelectorAll('.ffc5-convert-button__label').forEach(el => {
      const host = el.closest('.ffc5-btn');
      if (host && /is-(converting|success|error)/.test(host.className)) return;
      el.textContent = ffc5ButtonText('ready');
    });
  } catch (_) { /* page may not have the UI yet */ }
}

function ffc5ApplySettings(settings) {
  ffc5SettingsCache = { ...C5_DEFAULT_OPTIONS, ...(settings || {}) };
  ffc5ActivePrinter = ffc5FindPrinter(ffc5SettingsCache.targetPrinterId);
  ffc5RefreshPageLabels();
  try { window.dispatchEvent(new Event('ffc5-settings-changed')); } catch (_) { /* no window */ }
}

(function ffc5InitPrinterSelection() {
  if (typeof chrome === 'undefined' || !chrome?.storage?.sync) return;
  c5ReadUserOptions().then(ffc5ApplySettings);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes[C5_SETTINGS_STORAGE_KEY]) {
      ffc5ApplySettings({ ...C5_DEFAULT_OPTIONS, ...(changes[C5_SETTINGS_STORAGE_KEY].newValue || {}) });
    }
  });
})();

// Called by content.js: routes to the engine of the printer chosen in the options.
async function convertForSelectedPrinter(inputBuffer, opts = {}) {
  const settings = await c5ReadUserOptions();
  const printer = ffc5FindPrinter(settings.targetPrinterId);
  ffc5ApplySettings(settings);
  if (printer.engine === 'u1') {
    const bytes = inputBuffer instanceof ArrayBuffer ? new Uint8Array(inputBuffer) : inputBuffer;
    const out = await convertToU1(bytes, opts);
    convertForSelectedPrinter.lastSuffix = printer.fileSuffix;
    return out;
  }
  const nozzleDiameter = (printer.nozzles || []).includes(settings.nozzleDiameter)
    ? settings.nozzleDiameter
    : '0.4';
  const out = await convertToCreator5(inputBuffer, {
    ...opts,
    ffc5Printer: printer,
    ffc5Settings: {
      ...settings,
      nozzleDiameter,
      targetPrinterId: printer.engine === 'orca' ? printer.id : printer.profileId,
    },
  });
  convertForSelectedPrinter.lastSuffix = convertToCreator5.lastReport.fileSuffix;
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    c5ConvertBuffer,
    c5TransformProjectSettings,
    c5Parse3dModel,
    c5ParseModelSettings,
    c5ComputeItemDeltas,
    c5FormatF64,
    C5_DEFAULT_OPTIONS,
    FFC5_PRINTERS,
    c5ResolveFilamentProfile,
  };
}
