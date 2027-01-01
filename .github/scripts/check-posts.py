"""Compare Hugo's source inventory with the production output."""
import csv
from pathlib import Path
import sys
from urllib.parse import unquote, urlparse

output = Path(sys.argv[1])
seen = {}
for page in csv.DictReader(sys.stdin):
    if page['kind'] != 'page' or page['section'] != 'posts':
        continue
    url = unquote(urlparse(page['permalink']).path).strip('/')
    if not url:
        continue
    if url in seen:
        sys.exit(f"Duplicate article URL for {seen[url]} and {page['path']}")
    seen[url] = page['path']
    if page['draft'] == 'true' and (output / url / 'index.html').exists():
        sys.exit(f"Draft in production output: {page['path']}")
