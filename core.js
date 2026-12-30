// Pure game logic: no DOM, no network, so the files in tools/ can run it in Node.

export const PAIRS = 6;
export const LETTERS = 'abcd';
export const OWN = 'efgh'; // a reason the player wrote: ruled A and it now says A, A then B, B then A, B then B
export const LEANS = ['book', 'heart']; // what a rule cares about: rules, deals and ownership, or how people feel
export const GAP = 3; // the fewest cases heard between a first case and its later one

const other = ruling => (ruling === 'A' ? 'B' : 'A');
// The rule behind a letter. For a reason the player wrote, said is their wording, which stays in their own browser: a link only knows there was one.
// A plain “A” or “B” is one of those that hasn't met its afternoon case yet, so nobody has said where it points.
function ruleOf(pair, letter, said) {
  if (LETTERS.includes(letter)) return pair.rules[LETTERS.indexOf(letter)];
  const k = OWN.indexOf(letter);
  return { after: k < 0 ? letter : 'AABB'[k], pointsTo: 'ABAB'[k], text: said || 'My own reason.' };
}
export const ownLetter = (after, pointsTo) => OWN['AB'.indexOf(after) * 2 + 'AB'.indexOf(pointsTo)];
export const isOwn = letter => !LETTERS.includes(letter);

/* ── packs ── */

// Packs are packs/a.json, packs/b.json and so on with no gaps. A static site can't list a folder,
// so this asks for the next letter until one is missing. Asking one at a time is slow on a phone, so the first
// dozen are asked for together. That number is only for speed: any beyond it are still found, one by one.
const TOGETHER = 12;
export async function findPacks(load) {
  const packs = [], ids = 'abcdefghijklmnopqrstuvwxyz';
  for (const id of ids.slice(0, TOGETHER)) load(id).catch(() => {}); // load keeps what it fetches, so the loop below picks these up
  for (const id of ids) {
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
  for (const key of ['title', 'about']) need(filled(pack?.[key]), `${key} is missing`);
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
      need((rule?.belief === undefined && rule?.says === undefined) || (Object.hasOwn(BELIEFS, rule?.belief) && ['yes', 'no'].includes(rule?.says)),
        `${name}: belief must be one of ${Object.keys(BELIEFS).join(', ')}, with says yes or no`);
      need(rule?.because === undefined || /\S\.$/.test(rule.because), `${name}: because must be a sentence ending in a full stop`);
      need(rule?.exception === undefined || /^(except|and|or) .*[^.\s]$/.test(rule.exception), `${name}: exception must start with “except”, “and” or “or” and have no full stop`);
    });
    for (const ruling of 'AB') {
      need(/^except .*[^.\s]$/.test(pair?.exceptions?.[ruling] ?? ''), `${at}: exceptions.${ruling} must start with “except” and have no full stop`);
    }
  });

  const cases = pairs.flatMap(p => [p?.first?.name, p?.later?.name]);
  for (const entry of [pack?.law ?? []].flat()) {
    const at = `law for ${entry?.case ?? 'a case with no name'}`;
    need(filled(entry?.case) && cases.includes(entry.case), `${at}: case must be the name of a case in this pack`);
    for (const key of ['name', 'where', 'text']) need(filled(entry?.[key]), `${at}: ${key} is missing`);
    need(/^https:\/\/\S+$/.test(entry?.url ?? ''), `${at}: url must start with https://`);
  }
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

// What gets quoted back in the afternoon: the earlier case, the rule as given, and where it points now. When a rule only
// gets there because this case falls outside it, because says so: “He hasn’t found out.”
export function quote(pair, letter, own) {
  const rule = ruleOf(pair, letter, own?.rule);
  return { name: pair.first.name, ruled: pair.first[rule.after], held: rule.text, because: rule.because ?? '', must: pair.later[rule.pointsTo] };
}

// move: f keeps the rule, e makes the exception on offer, x makes one the player wrote, o throws the rule out.
// own is what the player wrote for this pair, if anything: { rule, exception }.
// A rule can carry its own exception, for when the shared one would read backwards after it:
// “You only have to answer if they ask” makes Dale answer, so “except when nobody can prove it” would make him answer more.
export function decide(pair, letter, move, own) {
  const { text, pointsTo, exception } = ruleOf(pair, letter, own?.rule);
  const ruling = move === 'f' ? pointsTo : other(pointsTo);
  const clause = move === 'e' ? exception ?? pair.exceptions[ruling] : move === 'x' ? own?.exception || 'with one exception' : '';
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
    ['The Referee', 'Knows the rule and saw what happened. Both benches are yelling.'],
    ['The Reasonable Person', 'Often cited in law. Rarely seen in public.'],
    ['The Peacemaker', 'Starts with a rule and ends with everyone hugging. Nobody is sure who won.'],
  ] },
  { id: 'architect', label: 'Finds an exception', types: [
    ['The Fine Print', 'Loves a rule, mostly for what it leaves out. Read everything before you sign, including the napkin.'],
    ['The Loophole Architect', 'Every rule is sacred, except all of them. Keeps a list of the exceptions, and the list has exceptions.'],
    ['The Soft Touch', 'Has a big heart and a long list of special cases. You are probably on it.'],
  ] },
  { id: 'weathervane', label: 'Rewrites the law', types: [
    ['The Revolutionary', 'Passes a firm law in the morning and overthrows it by three. The paperwork is immaculate.'],
    ['The Weathervane', 'The law is whatever you had for lunch. Tomorrow it might be soup.'],
    ['The Free Spirit', 'Leads with the heart, then has a change of heart. Never wrong for more than an hour.'],
  ] },
];

// The first test that passes wins. Written as shares so it also works for several dockets together;
// for the six rules in one docket it is f = 6, o ≥ 3, e ≥ 4, f ≥ 4, anything else.
export function rowFor(f, e, o) {
  const all = f + e + o;
  if (f === all) return 'textualist';
  if (o * 2 >= all) return 'weathervane';
  if (e * 3 >= all * 2) return 'architect';
  if (f * 3 >= all * 2) return 'institutionalist';
  return 'reasonable';
}
// hearts: how many of the chosen rules lean to the heart. In one docket, up to two is by the book and four or more is from the heart.
// own: how many reasons the player wrote. Nobody can say which way those lean, so the column goes by the rest.
export function archetype(f, e, o, hearts, own = 0) {
  const id = rowFor(f, e, o), row = ROWS.findIndex(r => r.id === id), all = f + e + o - own;
  const column = !all ? 1 : hearts * 3 <= all ? 0 : hearts * 3 < all * 2 ? 1 : 2;
  const [name, line] = ROWS[row].types[column];
  return { name, line, row, column };
}

// letters and moves are strings in pair order, as in a shared link. words is what the player wrote, by pair: { 2: { rule }, 5: { exception } }.
export function constitution(pack, letters, moves, words) {
  const all = pack.pairs.map((pair, i) => ({ ...decide(pair, letters[i], moves[i], words?.[i]), first: pair.first.name, later: pair.later.name }));
  const [f, e, o] = ['f', 'ex', 'o'].map(kind => [...moves].filter(m => kind.includes(m)).length);
  const hearts = pack.pairs.filter((pair, i) => ruleOf(pair, letters[i]).lean === 'heart').length, own = [...letters].filter(isOwn).length;
  return { articles: all.filter(a => !a.struck), struck: all.filter(a => a.struck), judge: archetype(f, e, o, hearts, own), tally: { f, e, o, hearts, own } };
}

/* ── cross-examination ── */

// What a judge can be caught contradicting themselves on. A rule that answers one of these questions says so
// in its pack: "belief" is the question and "says" is the answer. Two rules that share a question must read as
// a fair match or a fair contradiction whichever dockets they come from, so a rule that only half fits has no belief.
export const BELIEFS = {
  say: 'Does it matter if someone minds?',
  ask: 'Do you need a yes first?',
  own: 'Can you keep what comes your way?',
  word: 'Does a casual promise count?',
  truth: 'Do you speak up when nobody asks?',
  fault: 'Do you pay for an accident?',
  written: 'Does a rule have to be written down?',
  share: 'Is it better to share than to keep count?',
  crowd: 'Does the group come before one person?',
  first: 'Does it matter who was there first?',
  comfort: 'Does comfort come first?',
  earn: 'Do you have to earn it?',
  copy: 'Once it’s out there, can anyone use it?',
};

// A docket on the record is { pack, letters, moves, words }. Its beliefs are the rules that survived the afternoon.
const beliefs = ({ pack, letters, moves, words }) => pack.pairs.flatMap((pair, i) => {
  const { belief, says } = ruleOf(pair, letters[i]), { struck, text } = decide(pair, letters[i], moves[i], words?.[i]);
  return belief && !struck ? [{ belief, says, text, id: pack.id }] : [];
});

// Sets one docket against the others and quotes a rule from each side wherever both answer the same question.
// With several rules on one question the majority decides, and a tie counts as a contradiction.
export function crossExamine(current, others) {
  const now = beliefs(current), before = others.flatMap(beliefs);
  return Object.keys(BELIEFS).flatMap(id => {
    const pairings = now.filter(r => r.belief === id).flatMap(a => before.filter(r => r.belief === id).map(b => [a, b]));
    if (!pairings.length) return [];
    const agree = ([a, b]) => a.says === b.says, same = pairings.filter(agree).length * 2 > pairings.length;
    return [{ asks: BELIEFS[id], same, quotes: pairings.find(p => agree(p) === same) }];
  });
}

// Every question these dockets asked, with the rules that said yes and the rules that said no, in docket order.
export function convictions(dockets) {
  const all = dockets.flatMap(beliefs);
  return Object.keys(BELIEFS).flatMap(id => {
    const [yes, no] = ['yes', 'no'].map(says => all.filter(r => r.belief === id && r.says === says));
    return yes.length + no.length ? [{ asks: BELIEFS[id], yes, no }] : [];
  });
}

// Every ruling on the record, counted up.
export function total(dockets) {
  const sum = { f: 0, e: 0, o: 0, hearts: 0, own: 0 };
  for (const { pack, letters, moves } of dockets) {
    const { tally } = constitution(pack, letters, moves);
    for (const key in sum) sum[key] += tally[key];
  }
  return sum;
}

// One archetype for the lot. It goes by the rulings, not by a vote of the dockets, so it needn't be the one the judge got most often:
// four dockets can each be by the book with two reasons from the heart, and those reasons still count here.
export function together(dockets) {
  const { f, e, o, hearts, own } = total(dockets);
  return archetype(f, e, o, hearts, own);
}

/* ── two judges, one docket ── */

// How two hearings of the same docket compare: every ruling from both, morning cases first, and how often they gave the same reason.
export function compare(pack, mine, theirs) {
  const rulings = pack.pairs.map((pair, i) => [mine, theirs].map(({ letters, moves }) => ({
    morning: pair.first[ruleOf(pair, letters[i]).after], afternoon: pair.later[decide(pair, letters[i], moves[i]).ruling],
  })));
  const cases = ['morning', 'afternoon'].flatMap(part => pack.pairs.map((pair, i) => {
    const [mine, theirs] = rulings[i].map(r => r[part]);
    return { name: pair[part === 'morning' ? 'first' : 'later'].name, mine, theirs, same: mine === theirs };
  }));
  return { cases, agreed: cases.filter(x => x.same).length, reasons: [...mine.letters].filter((l, i) => l === theirs.letters[i] && !isOwn(l)).length };
}

/* ── real law ── */

// The real cases and laws behind a docket, each with what this judge ruled.
export function precedents(pack, letters, moves) {
  return (pack.law ?? []).map(entry => {
    const i = pack.pairs.findIndex(p => [p.first.name, p.later.name].includes(entry.case)), pair = pack.pairs[i];
    const ruled = pair.first.name === entry.case ? pair.first[ruleOf(pair, letters[i]).after] : pair.later[decide(pair, letters[i], moves[i]).ruling];
    return { ...entry, ruled };
  });
}

/* ── the player's own words ── */

export const WORDS_LENGTH = 90;
// Drops invisible characters, apart from the two joiners that some scripts and emoji need, and the quotation marks people put around things.
const plain = text => String(text ?? '').replace(/(?![\u200C\u200D])\p{C}/gu, '').replace(/\s+/g, ' ').trim();
const phrase = text => [...plain(text).replace(/^[“"]|[”"]$/g, '')].slice(0, WORDS_LENGTH).join('').trim();
// Shaped like the reasons in the packs, a sentence with a full stop, so an exception can be added to it.
export function asRule(text) {
  const s = phrase(text);
  return s && (/[.!?…]$/.test(s) ? s : `${s}.`).replace(/^\p{Ll}/u, c => c.toUpperCase());
}
export function asException(text) {
  const s = phrase(text).replace(/^except\b[\s,]*/i, '').replace(/[.!?…]+$/, '');
  return s && `except ${s}`;
}

/* ── names and links ── */

export const NAME_LENGTH = 24;
export function cleanName(name) {
  return [...plain(name).replace(/^(judge|hon\.?) +/i, '')].slice(0, NAME_LENGTH).join('').trim();
}

// The name is an optional last part. Every character a chat app might cut off the end of a link is escaped.
function nameTo(name) {
  const safe = encodeURIComponent(cleanName(name)).replace(/[!'()*.~_-]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return safe && `.${safe}`;
}
function nameFrom(part) {
  try { return cleanName(decodeURIComponent(part ?? '')); } catch { return ''; } // a cut-off name: show the rest without it
}
export const toLink = ({ id, letters, moves, name }) => `#v1.${id}.${letters}.${moves}${nameTo(name)}`;
export function fromLink(hash) {
  const m = /^#v1\.([a-z])\.([a-h]{6})\.([fexo]{6})(?:\.([^.]*))?$/.exec(hash);
  return m && { id: m[1], letters: m[2], moves: m[3], name: nameFrom(m[4]) };
}

// One case, to send to a friend: #c1.<pack>.<pair, 1 to 6><m for morning, a for afternoon>.<the sender's ruling>[.<name>].
// The ruling is A or B, or a rule's letter if a morning ruling came with a reason from the pack, or 0 if they haven't ruled yet.
export const toCase = ({ id, pair, later, ruling, name }) => `#c1.${id}.${pair + 1}${later ? 'a' : 'm'}.${ruling || 0}${nameTo(name)}`;
export function fromCase(hash) {
  const m = /^#c1\.([a-z])\.([1-6])(?:(m)\.([a-dAB0])|(a)\.([AB0]))(?:\.([^.]*))?$/.exec(hash), ruling = m?.[4] ?? m?.[6];
  return m && { id: m[1], pair: m[2] - 1, later: Boolean(m[5]), ruling: ruling === '0' ? '' : ruling, name: nameFrom(m[7]) };
}
// The case behind such a link, what the sender ruled, A or B, and the reason, if the link has one.
export function oneCase(pack, { pair: i, later, ruling }) {
  const pair = pack.pairs[i], rule = LETTERS.includes(ruling) && ruling ? ruleOf(pair, ruling) : null;
  return { side: later ? pair.later : pair.first, theirs: rule ? rule.after : ruling, reason: rule?.text ?? '' };
}
