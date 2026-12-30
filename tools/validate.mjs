// node tools/validate.mjs
// Checks every pack in packs/ and exits with 1 if any of them can't be played.
// It also points out anything long enough to be hard to read, but lets it pass.
import fs from 'node:fs';
import { problems } from '../core.js';

const words = s => s.trim().split(/\s+/).length;
function wordy(pack) {
  const long = [], check = (what, text, most) => { if (words(text) > most) long.push(`${what} is ${words(text)} words, and ${most} is plenty`); };
  for (const { first, later, rules } of pack.pairs) {
    check(first.name, first.text, 45);
    check(later.name, later.text, 52);
    for (const { name, text } of [first, later]) for (const s of text.split(/(?<=[.!?]”?) (?=[“A-Z])/)) check(`a sentence in ${name}`, s, 20);
    for (const { text } of rules) check(`“${text}”`, text, 15);
  }
  return long;
}

const folder = new URL('../packs/', import.meta.url);
let bad = 0;
fs.readdirSync(folder).filter(f => f.endsWith('.json')).sort().forEach((file, i) => {
  const id = file.slice(0, -5), next = 'abcdefghijklmnopqrstuvwxyz'[i];
  let found, pack;
  try { found = problems(pack = JSON.parse(fs.readFileSync(new URL(file, folder))), id); } catch (e) { found = [e.message]; }
  if (id !== next) found.push(`the site looks for ${next}.json next, so it won’t find this file`);
  console.log(found.length ? `✗ ${file}` : `✓ ${file}`);
  for (const f of found) console.log(`    ${f}`);
  if (!found.length) for (const w of wordy(pack)) console.log(`    long: ${w}`);
  bad += found.length;
});
process.exit(bad ? 1 : 0);
