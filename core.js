// Pure game logic: no DOM, no network, so the files in tools/ can run it in Node.

export const PAIRS = 6;
export const LETTERS = 'abcd';
export const LEANS = ['book', 'heart']; // what a rule cares about: rules, deals and ownership, or how people feel
export const GAP = 3; // the fewest cases heard between a first case and its later one

const other = ruling => (ruling === 'A' ? 'B' : 'A');
const ruleOf = (pair, letter) => pair.rules[LETTERS.indexOf(letter)];

/* ── packs ── */

// Packs are packs/a.json, packs/b.json and so on with no gaps. A static site can't list a folder,
// so this asks for the next letter until one is missing.
export async function findPacks(load) {
  const packs = [];
  for (const id of 'abcdefghijklmnopqrstuvwxyz') {
    try { packs.push(await load(id)); } catch { break; }
  }
  return packs;
}

// Everything wrong with a pack, in plain words. An empty list means it can be played.
export function problems(pack, id) {
  const found = [];
  const need = (ok, message) => { if (!ok) found.push(message); };
  const filled = s => typeof s === 'string' && s.trim() !== '';
  const pairs = Array.isArray(pack?.pairs) ? pack.pairs : [];

  need(pack?.id === id, `the pack’s id must be "${id}", like its file name`);
  need(filled(pack?.title), 'title is missing');
  need(pairs.length === PAIRS, `needs ${PAIRS} pairs, has ${pairs.length}`);
  need(new Set(pairs.map(p => p?.id)).size === pairs.length, 'two pairs have the same id');

  pairs.forEach((pair, i) => {
    const at = `pair ${pair?.id ?? `at position ${i + 1}`}`;
    need(filled(pair?.id), `${at}: id is missing`);
    for (const side of ['first', 'later']) for (const key of ['name', 'text', 'A', 'B']) {
      need(filled(pair?.[side]?.[key]), `${at}: ${side}.${key} is missing`);
    }
    const rules = Array.isArray(pair?.rules) ? pair.rules : [];
    for (const ruling of 'AB') {
      const offered = rules.filter(r => r?.after === ruling), n = offered.length;
      need(n === 2, `${at}: needs two rules after ruling ${ruling}, has ${n}`);
      need(n !== 2 || LEANS.every(lean => offered.some(r => r.lean === lean)), `${at}: ruling ${ruling} needs one book rule and one heart rule`);
    }
    rules.forEach((rule, k) => {
      const name = `${at}, rule ${LETTERS[k] ?? k + 1}`;
      need(['A', 'B'].includes(rule?.after), `${name}: after must be A or B`);
      need(['A', 'B'].includes(rule?.pointsTo), `${name}: pointsTo must be A or B`);
      need(/\S\.$/.test(rule?.text ?? ''), `${name}: text must be a sentence ending in a full stop`);
      need(LEANS.includes(rule?.lean), `${name}: lean must be ${LEANS.join(' or ')}`);
      need(rule?.because === undefined || /\S\.$/.test(rule.because), `${name}: because must be a sentence ending in a full stop`);
      need(rule?.exception === undefined || /^(except|and|or) .*[^.\s]$/.test(rule.exception), `${name}: exception must start with “except”, “and” or “or” and have no full stop`);
    });
    for (const ruling of 'AB') {
      need(/^except .*[^.\s]$/.test(pair?.exceptions?.[ruling] ?? ''), `${at}: exceptions.${ruling} must start with “except” and have no full stop`);
    }
  });
  return found;
}

/* ── hearing order ── */

// Twelve positions in pack.pairs: six first cases, then the six later ones.
export function docket(rand = Math.random) {
  const pick = n => Math.floor(rand() * n);
  const left = Array.from({ length: PAIRS }, (_, i) => i), first = [];
  while (left.length) first.push(...left.splice(pick(left.length), 1));

  // Seat the pair heard last first. The number of free seats is then the same at every step
  // whatever was picked before, so every valid order is equally likely.
  const open = first.map((_, i) => i), later = [];
  for (let heard = PAIRS - 1; heard >= 0; heard--) {
    const seats = open.filter(seat => PAIRS - 1 - heard + seat >= GAP);
    const seat = seats[pick(seats.length)];
    later[seat] = first[heard];
    open.splice(open.indexOf(seat), 1);
  }
  return [...first, ...later];
}

/* ── rulings ── */

// The two reasons on offer after a ruling. One goes by the book and one by the heart, and swap decides
// which is on top: three times each in a game, so always tapping the top one lands in the middle column, not at one end.
export function reasons(pair, ruling, swap) {
  const two = pair.rules.map((rule, k) => ({ letter: LETTERS[k], text: rule.text, after: rule.after, lean: rule.lean }))
    .filter(r => r.after === ruling).sort((x, y) => LEANS.indexOf(x.lean) - LEANS.indexOf(y.lean));
  return swap ? two.reverse() : two;
}

// What counsel reads out: the earlier case, the rule as given, and where it points now. When a rule only
// gets there because this case falls outside it, because says so: “He hasn’t found out.”
export function quote(pair, letter) {
  const rule = ruleOf(pair, letter);
  return { name: pair.first.name, ruled: pair.first[rule.after], held: rule.text, because: rule.because ?? '', must: pair.later[rule.pointsTo] };
}

// move: f follows the rule, e makes an exception, o overturns it.
// A rule can carry its own exception, for when the shared one would read backwards after it:
// “You only have to answer if they ask” makes Dale answer, so “except when nobody can prove it” would make him answer more.
export function decide(pair, letter, move) {
  const { text, pointsTo, exception } = ruleOf(pair, letter);
  const ruling = move === 'f' ? pointsTo : other(pointsTo);
  const clause = move === 'e' ? exception ?? pair.exceptions[ruling] : '';
  return { ruling, clause, struck: move === 'o', text: clause ? `${text.slice(0, -1)}, ${clause}.` : text };
}

/* ── archetypes ── */

// Two questions place a judge on the map. What did they mostly do with their own rules? That picks the row.
// Did their reasons go by the book or by the heart? That picks the column.
export const COLUMNS = ['By the book', 'Bit of both', 'From the heart'];
export const ROWS = [
  { id: 'textualist', label: 'Never budges', types: [
    ['The Bylaw Officer', 'Has a rule for everything and has never let one slide. Measures your hedge on holidays.'],
    ['The Textualist', 'Would evict their own grandmother on a technicality, then carry every box.'],
    ['The True Believer', 'Chose kindness as a policy and enforces it without mercy. Returns your dish washed, with cookies in it.'],
  ] },
  { id: 'institutionalist', label: 'Mostly holds firm', types: [
    ['The Bookkeeper', 'Knows what was signed, who paid and where the receipt is. Bends when pushed, and mentions it for years.'],
    ['The Institutionalist', 'Slow to change, and quietly proud of it. Still has the original box for everything.'],
    ['The Crossing Guard', 'Gets everybody home safely and remembers all their names. Do not step off the curb early.'],
  ] },
  { id: 'reasonable', label: 'It depends', types: [
    ['The Referee', 'Knows the rule, sees the problem, makes the call. Both teams are a little annoyed, which is how you know it worked.'],
    ['The Reasonable Person', 'Often cited in law. Rarely seen in public.'],
    ['The Peacemaker', 'Starts with a rule and ends with everyone hugging. Nobody is sure who won, and that was the plan.'],
  ] },
  { id: 'architect', label: 'Finds an exception', types: [
    ['The Fine Print', 'Loves a rule, mostly for what it leaves out. Read everything before you sign, including the napkin.'],
    ['The Loophole Architect', 'Every rule is sacred, except all of them. Puts a lovely back door in each one.'],
    ['The Soft Touch', 'Has a big heart and a long list of special cases. You are probably on it.'],
  ] },
  { id: 'weathervane', label: 'Rewrites the law', types: [
    ['The Revolutionary', 'Passes a firm law in the morning and overthrows it by three. The paperwork is immaculate.'],
    ['The Weathervane', 'The law is whatever you had for lunch. Nobody knows what you’ll have tomorrow.'],
    ['The Free Spirit', 'Leads with the heart, then has a change of heart. Never wrong for more than an hour.'],
  ] },
];

// The first test that passes wins. f, e and o add up to six.
export function rowFor(f, e, o) {
  if (f === 6) return 'textualist';
  if (o >= 3) return 'weathervane';
  if (e >= 4) return 'architect';
  if (f >= 4) return 'institutionalist';
  return 'reasonable';
}
// hearts: how many of the six chosen rules lean to the heart.
export function archetype(f, e, o, hearts) {
  const id = rowFor(f, e, o), row = ROWS.findIndex(r => r.id === id), column = hearts < 3 ? 0 : hearts === 3 ? 1 : 2;
  const [name, line] = ROWS[row].types[column];
  return { name, line, row, column };
}

// letters and moves are strings in pair order, as in a shared link.
export function constitution(pack, letters, moves) {
  const all = pack.pairs.map((pair, i) => ({ ...decide(pair, letters[i], moves[i]), first: pair.first.name, later: pair.later.name }));
  const [f, e, o] = [...'feo'].map(move => [...moves].filter(m => m === move).length);
  const hearts = pack.pairs.filter((pair, i) => ruleOf(pair, letters[i]).lean === 'heart').length;
  return { articles: all.filter(a => !a.struck), struck: all.filter(a => a.struck), judge: archetype(f, e, o, hearts), tally: { f, e, o, hearts } };
}

/* ── names and links ── */

export const NAME_LENGTH = 24;
export function cleanName(name) {
  // Drops invisible characters, apart from the two joiners that some scripts and emoji need.
  const plain = String(name ?? '').replace(/(?![\u200C\u200D])\p{C}/gu, '').replace(/\s+/g, ' ').trim().replace(/^(judge|hon\.?) +/i, '');
  return [...plain].slice(0, NAME_LENGTH).join('').trim();
}

// The name is an optional last part. Every character a chat app might cut off the end of a link is escaped.
export function toLink({ id, letters, moves, name }) {
  const safe = encodeURIComponent(cleanName(name)).replace(/[!'()*.~_-]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `#v1.${id}.${letters}.${moves}${safe && `.${safe}`}`;
}
export function fromLink(hash) {
  const m = /^#v1\.([a-z])\.([a-d]{6})\.([feo]{6})(?:\.([^.]*))?$/.exec(hash);
  if (!m) return null;
  let name = '';
  try { name = cleanName(decodeURIComponent(m[4] ?? '')); } catch { /* a cut-off name: show the result without it */ }
  return { id: m[1], letters: m[2], moves: m[3], name };
}
