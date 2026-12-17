#!/usr/bin/env python3
"""Rewrites the PRECACHE list in sw.js with every file the game needs offline.
Run from the project folder after adding or renaming files:  python3 tools/update-precache.py"""
import os, re, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {'.git', 'tools', 'node_modules', 'docs'}
SKIP_FILES = {'sw.js', 'README.md', 'database.rules.json', '.nojekyll', '.gitkeep', 'OFL.txt', 'LICENSE'}
files = []
for d, dirs, names in os.walk(ROOT):
    dirs[:] = sorted(x for x in dirs if x not in SKIP_DIRS and not x.startswith('.'))
    for n in sorted(names):
        if n in SKIP_FILES or n.startswith('.'):
            continue
        rel = os.path.relpath(os.path.join(d, n), ROOT).replace(os.sep, '/')
        # Big optional overrides (models, mp3) are cached when first used, not up front
        if rel.startswith('assets/models/') or rel.startswith('assets/audio/'):
            continue
        files.append('./' + rel)
files.sort(key=lambda f: (f != './index.html', f))
sw = os.path.join(ROOT, 'sw.js')
src = open(sw, encoding='utf-8').read()
block = 'const PRECACHE = ' + json.dumps(['./'] + files, indent=2) + ';'
src = re.sub(r'const PRECACHE = \[.*?\];', lambda m: block, src, flags=re.S)
open(sw, 'w', encoding='utf-8').write(src)
print(f'{len(files)} files in PRECACHE')
