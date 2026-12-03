from pathlib import Path
import re
root=Path(__file__).resolve().parent
for pattern in ['*.pdf','*.xlsx','data.json','app.js','*.credentials.json','*.sessions.json']:
 assert not list(root.glob(pattern)), f'Reserved file in release: {pattern}'
boot=(root/'boot.js').read_text();auth=(root/'access.js').read_text()
assert "fetch('data.json')" not in boot
assert not re.search(r'href="[^"#]*\.(?:pdf|xlsx)',(root/'index.html').read_text())
assert 'migrate' not in (root/'backend.ts').read_text()
assert 'SUPABASE_SERVICE_ROLE_KEY' not in auth
assert "Appalti.start" in boot
assert "cdc==='N157'" in auth
print('Source release checks passed.')
