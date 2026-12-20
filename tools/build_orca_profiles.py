#!/usr/bin/env python3
"""Build TridiPort printer bundles from OrcaSlicer vendor profiles.

Reads OrcaSlicer's resources/profiles/<Vendor> (AGPL-3.0, credited in
THIRD_PARTY_NOTICES.md), resolves the "inherits" chain of every machine,
process and filament preset, and writes one JSON bundle per printer in the
format used by c5_converter.js:

  { spec, nozzles, machines: {nozzle: settings}, processes: [...], filaments: [...] }

Usage:
  python3 tools/build_orca_profiles.py <orca/resources/profiles> <out_dir> [printer_id ...]

Creality printers are built from Creality Print's own profiles when
CREALITYPRINT_PROFILES points to CrealityPrint/resources/profiles (AGPL-3.0):
their files then open in Creality Print as native projects.
"""
import json, os, re, sys

META_KEYS = {
    'name', 'inherits', 'type', 'from', 'instantiation', 'setting_id',
    'compatible_printers', 'compatible_printers_condition', 'compatible_prints',
    'compatible_prints_condition', 'renamed_from', 'description', 'is_custom_defined',
    'base_id', 'version', 'url', 'model_id',
}

# printer_id -> (vendor folder, Orca printer_model, label, file suffix,
#                multi-colour hardware, nozzle variant filter)
PRINTERS = {
    # Creality
    'creality_k1':        ('Creality', 'Creality K1', 'Creality K1', '_K1', False),
    'creality_k1c':       ('Creality', 'Creality K1C', 'Creality K1C', '_K1C', False),
    'creality_k1_max':    ('Creality', 'Creality K1 Max', 'Creality K1 Max', '_K1MAX', False),
    'creality_k1_se':     ('Creality', 'Creality K1 SE', 'Creality K1 SE', '_K1SE', False),
    'creality_k2':        ('Creality', 'Creality K2', 'Creality K2', '_K2', True),
    'creality_k2_pro':    ('Creality', 'Creality K2 Pro', 'Creality K2 Pro', '_K2PRO', True),
    'creality_k2_plus':   ('Creality', 'Creality K2 Plus', 'Creality K2 Plus', '_K2PLUS', True),
    'creality_hi':        ('Creality', 'Creality Hi', 'Creality Hi', '_HI', True),
    'creality_ender3_v3':    ('Creality', 'Creality Ender-3 V3', 'Creality Ender-3 V3', '_ENDER3V3', False),
    'creality_ender3_v3_se': ('Creality', 'Creality Ender-3 V3 SE', 'Creality Ender-3 V3 SE', '_ENDER3V3SE', False),
    'creality_ender3_v3_ke': ('Creality', 'Creality Ender-3 V3 KE', 'Creality Ender-3 V3 KE', '_ENDER3V3KE', False),
    'creality_ender3_v3_plus': ('Creality', 'Creality Ender-3 V3 Plus', 'Creality Ender-3 V3 Plus', '_ENDER3V3PLUS', False),
    # Anycubic
    'anycubic_kobra3':        ('Anycubic', 'Anycubic Kobra 3', 'Anycubic Kobra 3', '_KOBRA3', True),
    'anycubic_kobra3_v2':     ('Anycubic', 'Anycubic Kobra 3 V2', 'Anycubic Kobra 3 V2', '_KOBRA3V2', True),
    'anycubic_kobra3_max':    ('Anycubic', 'Anycubic Kobra 3 Max', 'Anycubic Kobra 3 Max', '_KOBRA3MAX', True),
    'anycubic_kobra3_max_v2': ('Anycubic', 'Anycubic Kobra 3 Max V2', 'Anycubic Kobra 3 Max V2', '_KOBRA3MAXV2', True),
    'anycubic_kobra_s1':      ('Anycubic', 'Anycubic Kobra S1', 'Anycubic Kobra S1', '_KOBRAS1', True),
    'anycubic_kobra_s1_max':  ('Anycubic', 'Anycubic Kobra S1 Max', 'Anycubic Kobra S1 Max', '_KOBRAS1MAX', True),
    # Elegoo
    'elegoo_cc':  ('Elegoo', 'Elegoo Centauri Carbon', 'Elegoo Centauri Carbon', '_CC', True),
    'elegoo_cc2': ('Elegoo', 'Elegoo Centauri Carbon 2', 'Elegoo Centauri Carbon 2', '_CC2', True),
    # Bambu Lab (single-nozzle models; folder "BBL", vendor shown as "Bambu Lab")
    'bambu_a1':      ('BBL', 'Bambu Lab A1', 'Bambu Lab A1', '_A1', True, 'Bambu Lab'),
    'bambu_a1_mini': ('BBL', 'Bambu Lab A1 mini', 'Bambu Lab A1 mini', '_A1MINI', True, 'Bambu Lab'),
    'bambu_a2l':     ('BBL', 'Bambu Lab A2L', 'Bambu Lab A2L', '_A2L', True, 'Bambu Lab'),
    'bambu_p1p':     ('BBL', 'Bambu Lab P1P', 'Bambu Lab P1P', '_P1P', True, 'Bambu Lab'),
    'bambu_p1s':     ('BBL', 'Bambu Lab P1S', 'Bambu Lab P1S', '_P1S', True, 'Bambu Lab'),
    'bambu_p2s':     ('BBL', 'Bambu Lab P2S', 'Bambu Lab P2S', '_P2S', True, 'Bambu Lab'),
    'bambu_x1c':     ('BBL', 'Bambu Lab X1 Carbon', 'Bambu Lab X1 Carbon', '_X1C', True, 'Bambu Lab'),
    'bambu_x1e':     ('BBL', 'Bambu Lab X1E', 'Bambu Lab X1E', '_X1E', True, 'Bambu Lab'),
    'bambu_h2s':     ('BBL', 'Bambu Lab H2S', 'Bambu Lab H2S', '_H2S', True, 'Bambu Lab'),
    # Validation only (already shipped from Flashforge Bridge)
    '_check_ad5x': ('Flashforge', 'Flashforge AD5X', 'Flashforge AD5X', '_AD5X', True),
}


def load_tree(root):
    """name -> (type, data) for every preset JSON under root."""
    out = {}
    for dirpath, _, files in os.walk(root):
        for f in files:
            if not f.endswith('.json'):
                continue
            try:
                data = json.load(open(os.path.join(dirpath, f), encoding='utf-8'))
            except Exception:
                continue
            name = data.get('name')
            ptype = data.get('type')
            if name and ptype in ('machine', 'process', 'filament', 'machine_model'):
                out[(ptype, name)] = data
    return out


def resolve(index, ptype, name, seen=None):
    seen = seen or set()
    if (ptype, name) in seen:
        raise ValueError(f'inheritance loop at {name}')
    seen.add((ptype, name))
    data = index.get((ptype, name))
    if data is None:
        raise KeyError(f'{ptype} preset not found: {name}')
    merged = {}
    parent = data.get('inherits')
    if parent:
        merged.update(resolve(index, ptype, parent, seen))
    merged.update(data)
    merged['inherits'] = parent
    return merged


def strip_meta(d, slicer='orca'):
    out = {k: v for k, v in d.items() if k not in META_KEYS}
    return cp_normalize(out) if slicer == 'crealityprint' else out


def first(v):
    return v[0] if isinstance(v, list) and v else v


def nozzle_of(machine):
    n = machine.get('printer_variant') or first(machine.get('nozzle_diameter'))
    return f'{float(n):g}' if n is not None else None


def bed_of(machine):
    xs, ys = [], []
    for pt in machine.get('printable_area', []):
        x, y = pt.split('x')
        xs.append(float(x)); ys.append(float(y))
    return min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)


# Vendor folders built from Creality Print instead of OrcaSlicer (see main()).
CREALITYPRINT_VENDORS = {'Creality'}

# Creality Print profiles store many vector options as plain strings
# ("220", "0x0,220x0,..."). In a project file they are lists, so normalise
# them with the key list taken from a project saved by Creality Print.
CP_LIST_KEYS = set(json.load(open(os.path.join(os.path.dirname(__file__), 'crealityprint_list_keys.json'))))


def cp_normalize(settings):
    out = {}
    for k, v in settings.items():
        if k in CP_LIST_KEYS and isinstance(v, str):
            if ',' in v and 'gcode' not in k and 'notes' not in k:
                v = [x.strip() for x in v.split(',')]
            else:
                v = [v]
        out[k] = v
    return out


def build_bundle(index, printer_id, conf, slicer='orca'):
    vendor, model, label, suffix, multi = conf[:5]
    vendor_name = conf[5] if len(conf) > 5 else vendor
    machines = {}
    machine_names = {}
    for (ptype, name), data in index.items():
        if ptype != 'machine' or str(data.get('instantiation', 'true')).lower() == 'false':
            continue
        r = resolve(index, 'machine', name)
        if r.get('printer_model') != model:
            continue
        # Skip filament-system variants (e.g. "_CFS-C"): they share printer_model
        # in some bundles but are separate printers in the slicer.
        if re.search(r'_CFS', name):
            continue
        noz = nozzle_of(r)
        if not noz:
            continue
        settings = strip_meta(r, slicer)
        settings['printer_settings_id'] = name
        machines[noz] = settings
        machine_names[name] = noz
    if not machines:
        raise SystemExit(f'{printer_id}: no machine presets for {model}')

    processes = []
    for (ptype, name), data in index.items():
        if ptype != 'process' or str(data.get('instantiation', 'true')).lower() == 'false':
            continue
        r = resolve(index, 'process', name)
        compat = r.get('compatible_printers') or []
        nozzles = sorted({machine_names[m] for m in compat if m in machine_names})
        if not nozzles:
            continue
        settings = strip_meta(r, slicer)
        lh = float(first(settings.get('layer_height', '0.2')))
        for noz in nozzles:
            processes.append({'id': name, 'nozzle': noz, 'layer_height': round(lh, 4), 'settings': settings})
    processes.sort(key=lambda p: (float(p['nozzle']), p['layer_height'], p['id']))

    filaments = []
    for (ptype, name), data in index.items():
        if ptype != 'filament' or str(data.get('instantiation', 'true')).lower() == 'false':
            continue
        try:
            r = resolve(index, 'filament', name)
        except KeyError as error:
            print(f'  skip filament {name}: {error}', file=sys.stderr)
            continue
        compat = r.get('compatible_printers') or []
        nozzles = sorted({machine_names[m] for m in compat if m in machine_names})
        if not nozzles:
            continue
        settings = strip_meta(r, slicer)
        settings['filament_settings_id'] = [name]
        brand = first(settings.get('filament_vendor')) or 'Generic'
        # The converter only picks the printer brand's or generic filaments.
        if str(brand).lower() not in (vendor_name.lower(), 'generic'):
            continue
        filaments.append({
            'id': name,
            'brand': brand,
            'material_type': first(settings.get('filament_type')) or 'PLA',
            'setting_id': data.get('setting_id') or r.get('setting_id') or '',
            'nozzles': nozzles,
            'settings': settings,
        })
    filaments.sort(key=lambda f: f['id'])
    if not processes or not filaments:
        raise SystemExit(f'{printer_id}: processes={len(processes)} filaments={len(filaments)}')

    m04 = machines.get('0.4') or next(iter(machines.values()))
    ox, oy, w, d = bed_of(m04)
    extruders = len(m04.get('nozzle_diameter') or ['0.4'])
    spec = {
        'printer_id': printer_id,
        'printer_name': label,
        'vendor': vendor_name,
        'file_suffix': suffix,
        'bed_width': w, 'bed_depth': d,
        'bed_height': float(first(m04.get('printable_height', '250'))),
        'bed_origin_x': ox, 'bed_origin_y': oy,
        'physical_extruders': extruders,
        'min_filament_slots': 1,
        'supports_multi_color_hardware': bool(multi) or extruders > 1,
        'plate_spacing_mm': round(w * 1.2, 3),
        'slicer_version': slicer,
    }
    nozzles = sorted(machines.keys(), key=float)
    return {'spec': spec, 'nozzles': nozzles, 'machines': machines,
            'processes': processes, 'filaments': filaments}


def write_registry(entries, path):
    """orca_printers.js: the printer list read by c5_converter.js and the options page."""
    lines = [
        '// Generated by tools/build_orca_profiles.py from OrcaSlicer vendor profiles.',
        '// Do not edit by hand: change PRINTERS in the script and run it again.',
        '/* eslint-disable */',
        'const ORCA_PRINTERS = Object.freeze([',
    ]
    for e in entries:
        lines.append('  ' + json.dumps(e, ensure_ascii=False) + ',')
    lines.append(']);')
    lines.append("if (typeof module !== 'undefined' && module.exports) module.exports = { ORCA_PRINTERS };")
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(lines) + '\n')


def main():
    root, out_dir = sys.argv[1], sys.argv[2]
    registry = os.environ.get('ORCA_REGISTRY')
    wanted = sys.argv[3:] or [k for k in PRINTERS if not k.startswith('_')]
    entries = []
    os.makedirs(out_dir, exist_ok=True)
    cache = {}
    cp_root = os.environ.get('CREALITYPRINT_PROFILES')
    for pid in wanted:
        conf = PRINTERS[pid]
        vendor = conf[0]
        slicer = 'crealityprint' if cp_root and vendor in CREALITYPRINT_VENDORS else 'orca'
        if vendor not in cache:
            if slicer == 'crealityprint':
                index = load_tree(os.path.join(cp_root, vendor))
            else:
                # Vendor filaments may inherit from OrcaFilamentLibrary (@System).
                index = load_tree(os.path.join(root, 'OrcaFilamentLibrary'))
                index.update(load_tree(os.path.join(root, vendor)))
            cache[vendor] = index
        bundle = build_bundle(cache[vendor], pid, conf, slicer)
        path = os.path.join(out_dir, f'{pid}.json')
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(bundle, fh, ensure_ascii=False, separators=(',', ':'))
        spec = bundle['spec']
        entries.append({
            'id': pid, 'vendor': spec['vendor'], 'label': conf[2], 'engine': 'orca',
            'fileSuffix': conf[3], 'nozzles': bundle['nozzles'],
            'multiColor': spec['supports_multi_color_hardware'],
            'slicer': slicer,
        })
        print(f'{pid:26s} nozzles={",".join(bundle["nozzles"]):18s} processes={len(bundle["processes"]):3d} '
              f'filaments={len(bundle["filaments"]):3d} bed={bundle["spec"]["bed_width"]:g}x{bundle["spec"]["bed_depth"]:g} '
              f'size={os.path.getsize(path)//1024}KB')
    if registry:
        write_registry(entries, registry)
        print('registry:', registry, len(entries), 'printers')


if __name__ == '__main__':
    main()
