// Generate a local preview only. No upload or deployment.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'output', 'pages');
require('./build.cjs');
fs.mkdirSync(output, { recursive: true });
for (const file of ['RELAY.html', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'docs/FONT-LICENSES.txt']) {
  const dest = path.join(output, file === 'RELAY.html' ? 'index.html' : file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, file), dest);
}
console.log('Local demo only:', path.join(output, 'index.html'));
