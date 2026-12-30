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
// Reasons and exceptions the player wrote are kept beside it, by link. A link never carries them, so they go nowhere.
const WORDS = 'matter-of-knees-words';
let record = [];
function read() {
  try {
    const words = JSON.parse(localStorage.getItem(WORDS) ?? '{}');
    record = JSON.parse(localStorage.getItem(RECORD) ?? '[]').map(fromLink).filter(Boolean).map(r => ({ ...r, words: words[toLink(r)] }));
  } catch { /* blocked or damaged: use what this page knows */ }
  return record;
}
function save(links) {
  record = links.slice(-200);
  try {
    localStorage.setItem(WORDS, JSON.stringify(Object.fromEntries(record.filter(r => r.words && Object.keys(r.words).length).map(r => [toLink(r), r.words]))));
    localStorage.setItem(RECORD, JSON.stringify(record.map(toLink)));
  } catch { /* as above */ }
}

export const hearings = judge => read().filter(r => same(r.name, judge));

// The last hearing of each docket, by the docket's letter.
export const latest = judge => new Map(hearings(judge).map(r => [r.id, r]));

// This link as it was filed, with anything the player wrote.
export const onRecord = link => read().find(r => toLink(r) === toLink(link));

export const newHere = () => !read().length;

// Looking at an old result again files it only if that docket isn't on the record at all.
export function file(link, heard) {
  if (heard || !hearings(link.name).some(r => r.id === link.id)) save([...read().filter(r => toLink(r) !== toLink(link)), link]);
}
export function clearRecord(link) {
  save([...read().filter(r => !same(r.name, link.name)), link]);
}

/* ── an unfinished docket ── */

// The last docket somebody was in the middle of, so they can leave it and come back. Same shape as the game in app.js.
const GAME = 'matter-of-knees-game';
let game = null;
export function keepGame(now) {
  game = now;
  try { if (now) localStorage.setItem(GAME, JSON.stringify(now)); else localStorage.removeItem(GAME); } catch { /* as above */ }
}
export function unfinished() {
  try { game = JSON.parse(localStorage.getItem(GAME)); } catch { /* as above */ }
  return game?.order?.length === 12 && game.step < 12 && Array.isArray(game.letters) && Array.isArray(game.moves) ? game : null;
}

// The names of the archetypes this judge has been.
export async function been(judge) {
  const names = await Promise.all(hearings(judge).map(r => load(r.id).then(pack => constitution(pack, r.letters, r.moves).judge.name, () => null)));
  return new Set(names.filter(Boolean));
}
