# Third-Party Notices

TridiPort is built on the open work of other makers. Thank you!

---

## Flashforge Bridge

- **Project:** Flashforge Bridge v0.3.0
- **Author:** zamora322
- **Source:** https://github.com/zamora322/flashforge-bridge
- **Permission:** reused and published with written permission from the author (2026-12-05).

**What was used:** the conversion engine (settings conversion, filament mapping,
plate positioning and XML rewriting) was ported from Rust to JavaScript in
`c5_converter.js`. The embedded printer profiles in `assets/c5/profiles.json`
come from the profile bundles shipped with Flashforge Bridge.

---

## Orca-Flashforge / OrcaSlicer printer profiles

- **Source:** https://github.com/SoftFever/OrcaSlicer and Flashforge's Orca-Flashforge
- **License:** GNU Affero General Public License v3.0

The machine, process and filament profiles for the Flashforge Creator 5,
Creator 5 Pro, AD5X, Adventurer 5M and Adventurer 5M Pro were extracted from
Orca-Flashforge by Flashforge Bridge.

---

## MakerWorld to Snapmaker U1

- **Project:** MakerWorld to Snapmaker U1 v1.10.0
- **Authors:** Dragon2203 (current architecture and development), gwmeek (original Chrome extension)
- **Source:** https://github.com/Dragon2203/makerworld-to-snapmaker-u1
- **License:** MIT License (see `LICENSE-UPSTREAM-MIT`)
- **Permission:** published as TridiPort with the author's agreement (2026-12-05).

**What was used:** the MakerWorld page integration (printer button, download
capture, output download, error reports) and the complete Snapmaker U1
converter.

---

## bambu-to-snapmaker-u1

- **Project:** bambu-to-snapmaker-u1
- **Author:** thadius83
- **Source:** https://github.com/thadius83/bambu-to-snapmaker-u1
- **License:** PolyForm Noncommercial License 1.0.0
  https://polyformproject.org/licenses/noncommercial/1.0.0

> **Required Notice: Copyright thadius83 (https://github.com/thadius83)**

**What was used:**

This project originally incorporated conversion logic and reference data from
the `bambu-to-snapmaker-u1` project.

The current project has since been extensively refactored and expanded, but
still contains components and data derived from the original project,
including parts of the conversion logic and bundled reference profiles.

The original project and its author are credited here in accordance with the
PolyForm Noncommercial License 1.0.0.

These portions may be used only for purposes permitted by the PolyForm
Noncommercial License 1.0.0. See `LICENSE-POLYFORM` for the full license text.

---

## JSZip

- **Project:** JSZip
- **Source:** https://stuk.github.io/jszip/
- **License:** MIT License / GPLv3 (dual-licensed; MIT is used here)

JSZip is used to read and write `.3mf` archive files in-browser.
