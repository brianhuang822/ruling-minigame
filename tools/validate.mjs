// node tools/validate.mjs
// Checks every pack in packs/ and exits with 1 if any of them can't be played.
import fs from 'node:fs';
import { problems } from '../core.js';

const folder = new URL('../packs/', import.meta.url);
let bad = 0;
fs.readdirSync(folder).filter(f => f.endsWith('.json')).sort().forEach((file, i) => {
  const id = file.slice(0, -5), next = 'abcdefghijklmnopqrstuvwxyz'[i];
  let found;
  try { found = problems(JSON.parse(fs.readFileSync(new URL(file, folder))), id); } catch (e) { found = [e.message]; }
  if (id !== next) found.push(`the site looks for ${next}.json next, so it won’t find this file`);
  console.log(found.length ? `✗ ${file}` : `✓ ${file}`);
  for (const f of found) console.log(`    ${f}`);
  bad += found.length;
});
process.exit(bad ? 1 : 0);
