#!/usr/bin/env bash
set -euo pipefail
mkdir -p release-evidence
git rev-parse HEAD > release-evidence/test-commit.txt
cleanup() {
  kill -- "-$server_pid" 2>/dev/null || true
  sleep 3
  python3 - <<'PY' > release-evidence/browser-cleanup.log
from pathlib import Path
found=[]
for p in Path('/proc').glob('[0-9]*/comm'):
    try: name=p.read_text().strip()
    except (FileNotFoundError, PermissionError): continue
    if name in {'chrome','chromium','headless_shell','MiniBrowser'} or name.startswith(('WebKit','chrome-headless')): found.append((p.parent.name,name))
print('Browser processes after Playwright exit:',found)
assert not found
PY
}
setsid npm run start -- --port 3101 > release-evidence/server.log 2>&1 &
server_pid=$!
trap cleanup EXIT
for i in $(seq 1 60); do
  if curl --silent --fail "$E2E_BASE_URL/" > /dev/null; then break; fi
  sleep 1
done
python3 - <<'PY'
import os
from urllib.error import HTTPError
from urllib.request import urlopen
routes=['/heic-to-jpg','/heic-to-png','/share','/share/manage']
if os.environ['GROUP'] != 'spikes': routes += ['/spikes/ocr','/spikes/pdf','/spikes/metadata','/spikes/stitch','/spikes/memory']
for route in routes:
    try: r=urlopen(os.environ['E2E_BASE_URL']+route)
    except HTTPError as error: r=error
    assert r.status == 404, (route,r.status)
    assert 'noindex' in r.read().decode().lower(), route
    print('PASS 404/noindex:',route)
PY
args=()
case "$GROUP" in
  compare-focus) specs=(src/tests/e2e/compare-pro-production.spec.ts); args+=(--grep='mobile at 390|Visual QA Report workflow');;
  landing) specs=(src/tests/e2e/landing-visual-audit.spec.ts);;
  diagnostic) specs=(src/tests/e2e/preview-isolation.spec.ts);;
  education) specs=(src/tests/e2e/tool-education-production.spec.ts);;
  analytics) specs=(src/tests/e2e/analytics-consent.spec.ts);;
  layout) specs=(src/tests/e2e/layout-audit-production.spec.ts src/tests/e2e/tool-education-production.spec.ts);;
  compare) specs=(src/tests/e2e/compare-pro-production.spec.ts src/tests/e2e/preview-isolation.spec.ts);;
  mobile) specs=(src/tests/e2e/mobile-production.spec.ts);;
  polish) specs=(src/tests/e2e/v22-polish.spec.ts);;
  spikes) specs=(src/tests/e2e/metadata-spike.spec.ts src/tests/e2e/ocr-spike.spec.ts src/tests/e2e/pdf-spike.spec.ts);;
  essential) specs=(src/tests/e2e/workspace.spec.ts src/tests/e2e/workspace-production-quality.spec.ts src/tests/e2e/editor-production.spec.ts src/tests/e2e/encode-production.spec.ts src/tests/e2e/safe-share.spec.ts src/tests/e2e/safe-share-verification.spec.ts src/tests/e2e/privacy-guard-production.spec.ts src/tests/e2e/v23-privacy.spec.ts src/tests/e2e/ocr-production.spec.ts src/tests/e2e/searchable-pdf-production.spec.ts src/tests/e2e/pdf-production.spec.ts);;
  remaining-*)
    mapfile -t specs < <(find src/tests/e2e -maxdepth 1 -name '*.spec.ts' | sort | grep -Ev '/(workspace|workspace-production-quality|editor-production|encode-production|safe-share|safe-share-verification|privacy-guard-production|v23-privacy|ocr-production|searchable-pdf-production|pdf-production|.*-spike)\.spec\.ts$')
    args+=(--shard="${GROUP#remaining-}/4");;
  *) exit 2;;
esac
export PLAYWRIGHT_JSON_OUTPUT_FILE="$PWD/release-evidence/results.json"
set +e
npx playwright test --config=playwright.quality.config.ts --project="$BROWSER" --workers=1 --reporter=list,json "${args[@]}" "${specs[@]}" > release-evidence/tests.log 2>&1
code=$?
set -e
cat release-evidence/tests.log
printf '%s\n' "$code" > release-evidence/tests.exit
exit "$code"
