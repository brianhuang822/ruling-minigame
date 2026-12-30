// What both pages share: the case packs, and what this browser remembers about the player.
import { problems, constitution, cleanName, toLink, fromLink } from './core.js';

/* ── packs ── */

const loading = new Map();
export function load(id) {
  if (!loading.has(id)) loading.set(id, fetchPack(id).catch(e => { loading.delete(id); throw e; }));
  return loading.get(id);
}
async function fetchPack(id) {
  const r = await fetch(`packs/${id}.json`);
  if (!r.ok) throw new Error(`packs/${id}.json: ${r.status}`);
  const pack = await r.json(), found = problems(pack, id);
  if (found.length) {
    console.error(`packs/${id}.json can’t be played:\n${found.join('\n')}`);
    throw new Error(found[0]);
  }
  return pack;
}

/* ── the judge's name ── */

// Kept in this browser for next time. It leaves the browser only inside a link the player shares.
const NAME = 'matter-of-knees-name';
let name = '';
try { name = cleanName(localStorage.getItem(NAME)); } catch { /* storage blocked: the name lasts until the page closes */ }
export const myName = () => name;
export function setName(text) {
  name = cleanName(text);
  try { localStorage.setItem(NAME, name); } catch { /* as above */ }
}

/* ── the record ── */

// Every docket this browser has heard to the end, newest last, stored as links. It never leaves the browser.
// Phones get passed around, so only dockets under one name are ever put together.
const RECORD = 'matter-of-knees-record';
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
let record = [];
function read() {
  try { record = JSON.parse(localStorage.getItem(RECORD) ?? '[]').map(fromLink).filter(Boolean); } catch { /* blocked or damaged: use what this page knows */ }
  return record;
}
function save(links) {
  record = links.slice(-200);
  try { localStorage.setItem(RECORD, JSON.stringify(record.map(toLink))); } catch { /* as above */ }
}

export const hearings = judge => read().filter(r => same(r.name, judge));

// The last hearing of each docket, by the docket's letter.
export const latest = judge => new Map(hearings(judge).map(r => [r.id, r]));

export const onRecord = link => read().some(r => toLink(r) === toLink(link));

// Looking at an old result again files it only if that docket isn't on the record at all.
export function file(link, heard) {
  if (heard || !hearings(link.name).some(r => r.id === link.id)) save([...read().filter(r => toLink(r) !== toLink(link)), link]);
}
export function clearRecord(link) {
  save([...read().filter(r => !same(r.name, link.name)), link]);
}

// The names of the archetypes this judge has been.
export async function been(judge) {
  const names = await Promise.all(hearings(judge).map(r => load(r.id).then(pack => constitution(pack, r.letters, r.moves).judge.name, () => null)));
  return new Set(names.filter(Boolean));
}
