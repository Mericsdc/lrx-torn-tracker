"""Build a clean Windows Setup (.exe) installer and in-app updater package from an exact Git commit.

Packages use committed source and a previously published, SHA-256-pinned Windows
runtime. Local settings, credentials and databases are excluded. Requires Python 3,
NSIS (makensis), Node 24 and the locked npm build tools installed with `npm ci --ignore-scripts`.
"""
import hashlib
import io
import json
import os
import pathlib
import re
import shutil
import subprocess
import urllib.request
import zipfile

REPO = pathlib.Path(__file__).resolve().parent.parent
RUNTIME_URL = 'https://github.com/Mericsdc/lrx-torn-tracker/releases/download/v1.6.9/LRX-Torn-Tracker-win32-x64-1.6.9.zip'
RUNTIME_SHA = '84aca86b641190673c539045a8d746d11dff5ee2ef75a6cccd81e91af720714e'
COMMIT = os.environ.get('RELEASE_COMMIT', 'HEAD')
STAGE = pathlib.Path(os.environ.get('RELEASE_STAGE', str(REPO / 'stage'))).resolve()
STAGE.mkdir(exist_ok=False)
source_dir = STAGE / 'source'
source_dir.mkdir()
source = subprocess.check_output(['git', 'archive', '--format=zip', COMMIT], cwd=REPO)

def safe_path(name):
    path = pathlib.PurePosixPath(name)
    assert not path.is_absolute() and '..' not in path.parts and '\\' not in name, name
    return path

with zipfile.ZipFile(io.BytesIO(source)) as archive:
    for name in archive.namelist():
        safe_path(name)
    archive.extractall(source_dir)

package = json.loads((source_dir / 'package.json').read_text(encoding='utf-8'))
VERSION = package['version']  # the release version is the committed package.json version
assert re.fullmatch(r'\d+\.\d+\.\d+', VERSION), VERSION
notes_file = source_dir / 'docs' / 'releases' / (VERSION + '.md')
assert notes_file.is_file(), 'Missing release notes: docs/releases/' + VERSION + '.md'
allowed = json.loads(subprocess.check_output([
    'node', '-e', 'process.stdout.write(JSON.stringify(require("./tools/make-update").listFiles(process.cwd())))'
], cwd=source_dir))
portable = STAGE / 'TornTracker-win32-x64'
app = portable / 'resources' / 'app'
app.mkdir(parents=True)
for name in allowed:
    safe_path(name)
    target = app / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source_dir / name, target)
for item in json.loads((app / 'userscripts' / 'sources.json').read_text(encoding='utf-8')):
    assert hashlib.sha256((app / 'userscripts' / item['file']).read_bytes()).hexdigest() == item['sha256']

runtime_cache = os.environ.get('RELEASE_RUNTIME_ZIP')
if runtime_cache:
    runtime = pathlib.Path(runtime_cache).read_bytes()
else:
    request = urllib.request.Request(RUNTIME_URL, headers={'User-Agent': 'TornTracker-Release'})
    with urllib.request.urlopen(request, timeout=120) as response:
        runtime = response.read()
assert hashlib.sha256(runtime).hexdigest() == RUNTIME_SHA
with zipfile.ZipFile(io.BytesIO(runtime)) as archive:
    executables = [safe_path(n) for n in archive.namelist() if safe_path(n).name == 'TornTracker.exe']
    assert len(executables) == 1
    root = executables[0].parent
    for item in archive.infolist():
        path = safe_path(item.filename)
        if item.is_dir():
            continue
        try:
            relative = path.relative_to(root)
        except ValueError:
            continue
        if not (len(relative.parts) == 1 or relative.parts[0] == 'locales'):
            continue
        if relative.name.endswith('.log') or relative.name.startswith('.'):
            continue
        target = portable.joinpath(*relative.parts)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(archive.read(item))
executable = portable / 'TornTracker.exe'
assert executable.is_file()
assert (portable / 'locales' / 'en-US.pak').is_file()

# Use the committed icon tool and resolve its npm dependency from the checkout.
subprocess.run(
    ['node', '--input-type=module', '-', str(executable), str(app / 'assets' / 'icon.ico')],
    input=(source_dir / 'tools' / 'windows-icon.mjs').read_bytes(), cwd=REPO, check=True,
)

notes = notes_file.read_text(encoding='utf-8')
subprocess.run(['node', 'tools/make-update.js', notes], cwd=app, check=True)
output = STAGE / 'updates'
update = output / ('torntracker-app-' + VERSION + '.zip')
manifest = json.loads((output / 'latest.json').read_text(encoding='utf-8'))
assert manifest['version'] == VERSION
assert manifest['url'] == 'https://github.com/Mericsdc/lrx-torn-tracker/releases/download/updates/' + update.name
assert hashlib.sha256(update.read_bytes()).hexdigest() == manifest['sha256']

for path in sorted(portable.rglob('*')):
    if not path.is_file():
        continue
    rel = path.relative_to(portable).as_posix()
    parts = safe_path(rel).parts
    assert not any(p in {'.git', '.fallow', '.hallmark', '.sites-state', '.openai', 'data', 'node_modules', 'backups', 'app-backup'} or p.startswith('qa-') for p in parts), rel
    assert not rel.endswith(('.log', '.sqlite', '.db')), rel
    assert not any(p.startswith('.env') or p.endswith('.env') and p != 'config.example.env' for p in parts), rel

with zipfile.ZipFile(update) as small:
    assert small.testzip() is None
    assert set(small.namelist()) == set(allowed)
    for name in allowed:
        assert small.read(name) == (app / name).read_bytes()

top_files = sorted(p.name for p in portable.iterdir() if p.is_file())
assert 'TornTracker.exe' in top_files
for name in top_files:
    assert re.fullmatch(r'[A-Za-z0-9._-]+', name), name
uninstall_files = STAGE / 'uninstall-files.nsh'
uninstall_files.write_text(''.join(f'Delete "$INSTDIR\\{name}"\n' for name in top_files), encoding='utf-8')

setup = output / 'LRX-Torn-Tracker-Setup.exe'
subprocess.run([
    'makensis', '-WX', '-V2',
    '-DVERSION=' + VERSION,
    '-DSRCDIR=' + str(portable),
    '-DOUTFILE=' + str(setup),
    '-DICON=' + str(app / 'assets' / 'icon.ico'),
    '-DFILES=' + str(uninstall_files),
    str(source_dir / 'tools' / 'installer' / 'lrx-torn-tracker.nsi'),
], check=True)
assert setup.is_file() and setup.stat().st_size > 50_000_000
assert setup.read_bytes()[:2] == b'MZ'

setup_sha = hashlib.sha256(setup.read_bytes()).hexdigest()
release_notes = notes.rstrip() + f'\n\n---\n**SHA-256 (`{setup.name}`):** `{setup_sha}`\n'
(STAGE / 'notes.md').write_text(release_notes, encoding='utf-8')

checksums = {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in [setup, update, output / 'latest.json']}
print(json.dumps({'version': VERSION, 'source': COMMIT, 'files': len(allowed), 'checksums': checksums}))
