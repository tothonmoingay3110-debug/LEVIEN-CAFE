import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Regression floor for the dependency findings reported by Vibe Host.
// This does not replace npm audit or the deployed container scan.
const floors = {
  next: { 16: '16.4.1' },
  react: { 19: '19.3.1' },
  'react-dom': { 19: '19.3.1' },
  'react-server-dom-webpack': { 19: '19.3.1' },
  vite: { 8: '8.3.7' },
  'cross-spawn': { 7: '7.1.1' },
  'brace-expansion': { 1: '1.1.21', 5: '5.0.12' },
  undici: { 7: '7.30.1', 8: '8.13.1' },
  ws: { 8: '8.23.0' },
  'js-yaml': { 4: '4.3.2' },
  'source-map-js': { 1: '1.2.2' },
  sharp: { 0: '0.35.5' },
  fflate: { 0: '0.7.5' },
};
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url)));
const seen = new Set();
const failures = [];
for (const [path, pkg] of Object.entries(lock.packages)) {
  const name = path.split('node_modules/').at(-1);
  if (!floors[name]) continue;
  seen.add(name);
  const parts = pkg.version.split('.').map(Number);
  const floor = floors[name][parts[0]];
  const minimum = floor?.split('.').map(Number);
  const tooOld = minimum && (parts[0] < minimum[0] ||
    (parts[0] === minimum[0] && parts[1] < minimum[1]) ||
    (parts[0] === minimum[0] && parts[1] === minimum[1] && parts[2] < minimum[2]));
  if (!minimum || parts.some(n => !Number.isInteger(n)) || tooOld) {
    failures.push(`${path}: ${pkg.version}; requires reviewed patched version${floor ? ` >= ${floor}` : ''}`);
  }
}
for (const name of ['next', 'react', 'react-dom', 'react-server-dom-webpack']) {
  assert.ok(seen.has(name), `Required runtime package missing: ${name}`);
}
assert.equal(failures.length, 0, failures.join('\n'));
console.log(`PASS: ${seen.size} package families meet the security regression floors.`);
