"""Reuse the checked-in MDC header/footer without replacing the legacy research page."""
from pathlib import Path
import re
import hashlib
source = Path('research.html').read_text()
config_revision = hashlib.sha256(Path('research/config.js').read_bytes()).hexdigest()[:12]
portal_revision = hashlib.sha256(Path('research/portal.js').read_bytes()).hexdigest()[:12]
head = source[:source.index('        <div\n          class="kingster-page-title-wrap')]
head = head.replace('<head>', '<head>\n<base href="/">\n<meta name="description" content="Research at Malabar Dental College & Research Centre">', 1)
head = head.replace('<title>Research | MDCRC</title>', '<title>Research Portal | MDCRC</title>')
head = head.replace('</head>', '<link rel="stylesheet" href="/research/portal.css"></head>')
head = head.replace(' current-menu-item', '').replace('<a href="/research/">Research</a>', '<a href="/research/" aria-current="page">Research</a>')
footer = source[source.index('         <footer>'):]
shell = head + '<main id="research-app" class="research-portal" aria-live="polite"><p class="research-state">Loading Research Portal…</p></main>\n' + footer
# Keep page-local notification variables isolated when the static 404 shell loads this document.
shell = re.sub(r'(<script>\s*)(// Define the API URL.*?)(</script>)', r'\1(function(){\2})();\3', shell, flags=re.S)
shell = shell.replace('</body>', f'<script src="/research/config.js?v={config_revision}"></script><script type="module" src="/research/portal.js?v={portal_revision}"></script></body>')
shell = '\n'.join(line.rstrip() for line in shell.splitlines()) + '\n'
Path('research/index.html').write_text(shell)
for route in ['policies','resources','submit-idea','activities','achievements','updates']:
    directory = Path('research') / route
    directory.mkdir(exist_ok=True)
    (directory / 'index.html').write_text(shell)
