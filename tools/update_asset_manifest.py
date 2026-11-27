#!/usr/bin/env python3
"""Adds or refreshes production asset entries (src/assets/**) in assets-manifest.json.

Run after creating or editing a production asset:  python tools/update_asset_manifest.py
Reference images (docs/design/references) are never modified by this script.
"""
from __future__ import annotations

import json
import re
from datetime import date
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'assets-manifest.json'
PRODUCTION_DIR = ROOT / 'src' / 'assets'
# PWA icons rendered from the panda sprite by tools/render-icons.mjs (M6).
ICON_DIR = ROOT / 'public' / 'icons'
SUFFIXES = {'.svg', '.png', '.webp'}


def svg_dimensions(path: Path) -> list[float] | None:
    match = re.search(r'viewBox="([^"]+)"', path.read_text(encoding='utf-8'))
    if not match:
        return None
    parts = [float(v) for v in match.group(1).split()]
    return parts[2:4]


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    by_path = {a['path']: a for a in manifest['assets']}
    files = sorted(PRODUCTION_DIR.rglob('*')) + sorted(ICON_DIR.glob('*'))
    for file in files:
        if file.suffix not in SUFFIXES:
            continue
        rel = file.relative_to(ROOT).as_posix()
        data = file.read_bytes()
        entry = by_path.get(rel)
        if entry is None and file.parent == ICON_DIR:
            entry = {
                'path': rel,
                'origin': 'rendered-by-tools/render-icons.mjs-from-src/assets/sprites/panda-south.svg',
                'role': 'production',
                'usage': 'pwa-icon',
                'author': 'Coding-Agent (Claude) im Auftrag des Projekts, Panda Garden',
                'created': date.today().isoformat(),
                'rightsNote': 'Aus dem eigenen Panda-Sprite gerendert; keine fremden Bilddaten. '
                              'App-Icon: vorbehalten (LicenseRef-Brand, docs/legal/project-license.md).',
                'description': file.stem,
            }
            manifest['assets'].append(entry)
            by_path[rel] = entry
        if entry is None and file.stem.startswith('panda-'):
            # Outfits of the panda (PD-042) come from the same generator as the classic panda.
            entry = {
                'path': rel,
                'origin': 'generated-svg-by-tools/generate-panda-sprites.mjs',
                'role': 'production',
                'usage': 'game-sprite (panda outfit view/pose, PD-042)',
                'author': 'Coding-Agent (Claude) im Auftrag des Projekts, Panda Garden',
                'created': date.today().isoformat(),
                'rightsNote': 'Eigenes Werk dieses Repositorys (Vektorformen aus tools/generate-panda-sprites.mjs), '
                              'keine fremden Bilddaten. Lizenz: CC BY 4.0 (docs/legal/project-license.md).',
                'description': file.stem,
            }
            manifest['assets'].append(entry)
            by_path[rel] = entry
        if entry is None:
            entry = {
                'path': rel,
                'origin': 'hand-authored-svg-in-repository',
                'role': 'production',
                'usage': 'game-sprite',
                'author': 'Coding-Agent (Claude) im Auftrag des Projekts, Panda Garden',
                'created': date.today().isoformat(),
                'rightsNote': 'Eigenes Werk dieses Repositorys, ohne fremde Vorlagen oder Bilddaten; '
                              'Lizenz: CC BY 4.0 (docs/legal/project-license.md).',
                'description': file.stem,
            }
            manifest['assets'].append(entry)
            by_path[rel] = entry
        entry['sha256'] = sha256(data).hexdigest()
        entry['sizeBytes'] = len(data)
        dims = svg_dimensions(file) if file.suffix == '.svg' else None
        if dims:
            entry['dimensionsViewBox'] = dims
    with open(MANIFEST, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
    print(f"assets-manifest.json: {sum(1 for a in manifest['assets'] if a.get('role') == 'production')} production assets")


if __name__ == '__main__':
    main()
