import hashlib
import json
from pathlib import Path
import subprocess

expected = json.loads(Path('.github/release-manifest.json').read_text())
paths = [p for p in subprocess.check_output(['git', 'ls-files', '-z']).decode().split('\0') if p and not p.startswith('.github/')]
assert set(paths) == set(expected), 'Release source inventory changed'
for name, digest in expected.items():
    data = subprocess.check_output(['git', 'show', 'HEAD:' + name])
    assert hashlib.sha256(data).hexdigest() == digest, name
print(f'PASS: {len(expected)} committed source files match the release manifest')
