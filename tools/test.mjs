// node --test tools/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../core.js';

const read = id => JSON.parse(fs.readFileSync(new URL(`../packs/${id}.json`, import.meta.url)));
const pack = read('a');

// Typed from the brief, not read from the pack, so a slip in the JSON shows up here.
const POINTS = ['ABBB', 'AABA', 'AABB', 'BABB', 'ABAB', 'AABB'];
const CLAUSES = [
  { A: 'except in the daytime', B: 'except when someone is trying to sleep' },
  { A: 'except for leftovers', B: 'except when you take half' },
  { A: 'except when it was promised to a child', B: 'except when a living animal is involved' },
  { A: 'except to protect a surprise', B: 'except when cameras are involved' },
  { A: 'except when they told you freely', B: 'except when there’s a trophy' },
  { A: 'except when you were the one driving', B: 'except when it was already falling apart' },
];
// Rules that point to the later ruling by implication, and the exception each one carries instead.
const OWN = {
  '1b': 'and so is anything in the daytime', '2d': 'or half of it either',
  '4a': 'or when there’s a surprise to protect', '5c': 'and so is anything that wins a trophy',
};
const flip = { A: 'B', B: 'A' };

test('all 24 rules through all three moves give the right ruling, clause and struck-out list', () => {
  let played = 0;
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) for (const move of 'feo') {
    const pair = pack.pairs[i], points = POINTS[i][k], rule = pair.rules[k], where = `${i + 1}${'abcd'[k]} ${move}`;
    const got = c.decide(pair, 'abcd'[k], move);
    const ruling = move === 'f' ? points : flip[points];
    const clause = move === 'e' ? OWN[`${i + 1}${'abcd'[k]}`] ?? CLAUSES[i][ruling] : '';
    assert.equal(rule.after, 'AABB'[k], where);
    assert.equal(got.ruling, ruling, where);
    assert.equal(got.clause, clause, where);

    // The same rule inside a whole game where every other rule is followed.
    const letters = [...'aaaaaa'], moves = [...'ffffff'];
    letters[i] = 'abcd'[k]; moves[i] = move;
    const { articles, struck } = c.constitution(pack, letters.join(''), moves.join(''));
    const text = clause ? `${rule.text.replace(/\.$/, '')}, ${clause}.` : rule.text;
    assert.deepEqual(struck.map(a => a.text), move === 'o' ? [rule.text] : [], where);
    assert.equal(articles.length, move === 'o' ? 5 : 6, where);
    assert.equal(articles.filter(a => a.text === text && a.first === pair.first.name).length, move === 'o' ? 0 : 1, where);
    played++;
  }
  assert.equal(played, 72);
  assert.equal(c.decide(pack.pairs[0], 'a', 'e').text, 'You control what you paid for, except when someone is trying to sleep.');
  assert.equal(c.decide(pack.pairs[0], 'b', 'e').text, 'If it’s built to do that, it’s allowed, and so is anything in the daytime.');
});

test('every F, E and O that adds up to six reaches exactly one ending', () => {
  // The same table rewritten as conditions that don’t depend on the order they’re checked in.
  const only = {
    'The Textualist': f => f === 6,
    'The Weathervane': (f, e, o) => o >= 3,
    'The Loophole Architect': (f, e) => e >= 4,
    'The Institutionalist': f => f === 4 || f === 5,
    'The Reasonable Person': (f, e, o) => f <= 3 && e <= 3 && o <= 2,
  };
  const seen = {};
  for (let f = 0; f <= 6; f++) for (let e = 0; f + e <= 6; e++) {
    const o = 6 - f - e, names = Object.keys(only).filter(n => only[n](f, e, o));
    assert.equal(names.length, 1, `${f}/${e}/${o}: ${names}`);
    assert.equal(c.judge(f, e, o).name, names[0], `${f}/${e}/${o}`);
    seen[names[0]] = (seen[names[0]] ?? 0) + 1;
  }
  assert.deepEqual(seen, { 'The Weathervane': 10, 'The Loophole Architect': 6, 'The Reasonable Person': 6, 'The Institutionalist': 5, 'The Textualist': 1 });
});

test('over 1,000 shuffles, a pair always has at least three cases between it', () => {
  const orders = new Set();
  let closest = Infinity;
  for (let n = 0; n < 1000; n++) {
    const order = c.docket();
    orders.add(order.join(''));
    for (const half of [order.slice(0, 6), order.slice(6)]) assert.deepEqual([...half].sort(), [0, 1, 2, 3, 4, 5]);
    for (let i = 0; i < 6; i++) closest = Math.min(closest, order.lastIndexOf(i) - order.indexOf(i) - 1);
  }
  assert.equal(closest, 3); // never fewer, and the limit is really reached
  assert.ok(orders.size > 900);
});

test('the quote names the right earlier case and the exact rule chosen', () => {
  const names = ['Recline v. Knees', 'The Last Slice', 'The Airport Promise', 'The Haircut', 'The Baby Name', 'The Umbrella'];
  pack.pairs.forEach((pair, i) => pair.rules.forEach((rule, k) => {
    const q = c.quote(pair, 'abcd'[k]);
    assert.equal(q.name, names[i]);
    assert.equal(q.held, rule.text);
    assert.equal(q.ruled, pair.first['AABB'[k]]);
    assert.equal(q.must, pair.later[POINTS[i][k]]);
  }));
});

test('a second pack is found as soon as its file exists', async () => {
  const files = { a: pack, b: { ...pack, id: 'b' } };
  const load = have => async id => { if (!have.includes(id)) throw new Error('404'); return files[id]; };
  assert.deepEqual((await c.findPacks(load('a'))).map(p => p.id), ['a']);
  assert.deepEqual((await c.findPacks(load('ab'))).map(p => p.id), ['a', 'b']);
});

test('every pack passes the validator, and the validator catches broken ones', () => {
  const all = fs.readdirSync(new URL('../packs/', import.meta.url)).map(f => f.slice(0, -5));
  for (const id of all) assert.deepEqual(c.problems(read(id), id), [], id);
  const cases = all.flatMap(id => read(id).pairs.flatMap(p => [p.first.name, p.later.name]));
  assert.equal(new Set(cases).size, cases.length, 'two cases share a name');
  const broken = (change, message) => {
    const p = structuredClone(pack);
    change(p);
    assert.match(c.problems(p, 'a').join('\n'), message);
  };
  broken(p => { p.pairs[0].rules[1].after = 'B'; }, /pair 1: needs two rules after ruling A, has 1/);
  broken(p => { p.pairs[2].rules.pop(); }, /pair 3: needs two rules after ruling B, has 1/);
  broken(p => { delete p.pairs[4].rules[3].pointsTo; }, /pair 5, rule d: pointsTo must be A or B/);
  broken(p => { p.pairs[0].rules[0].pointsTo = 'a'; }, /pair 1, rule a: pointsTo/);
  broken(p => { delete p.pairs[1].exceptions.B; }, /pair 2: exceptions\.B/);
  broken(p => { p.pairs[1].later.text = ' '; }, /pair 2: later\.text is missing/);
  broken(p => { p.pairs[5].id = '1'; }, /same id/);
  broken(p => { p.pairs.pop(); }, /needs 6 pairs, has 5/);
  broken(p => { p.id = 'b'; }, /id must be "a"/);
  broken(p => { delete p.title; }, /title is missing/);
  broken(p => { p.pairs[0].rules[1].exception = 'in the daytime.'; }, /pair 1, rule b: exception/);
  for (const junk of [null, [], {}, { id: 'a', pairs: [null, 1, {}] }]) assert.ok(c.problems(junk, 'a').length);
});

test('shared links survive a round trip, and damaged ones are refused', () => {
  const hash = '#v1.a.acbdca.ffeofe', back = c.fromLink(hash);
  assert.deepEqual(back, { id: 'a', letters: 'acbdca', moves: 'ffeofe', name: '' });
  assert.equal(c.toLink(back), hash);
  const { articles, struck, judge } = c.constitution(pack, back.letters, back.moves);
  assert.deepEqual(articles.map(a => a.text), [
    'You control what you paid for.',
    'Shared things get split evenly.',
    'If someone planned around your word, you owe it, except when a living animal is involved.',
    'What’s said in confidence is off limits.',
    'If it’s in your hands, it’s on you, except when it was already falling apart.',
  ]);
  assert.deepEqual(struck.map(a => a.text), ['Speak up if silence will embarrass them later.']);
  assert.equal(judge.name, 'The Reasonable Person');
  for (const bad of ['', '#', '#v2.a.acbdca.ffeofe', '#v1.a.acbdc.ffeofe', '#v1.a.acbdce.ffeofe', '#v1.a.acbdca.ffeofx', '#v1.../x.acbdca.ffeofe', '#v1.a.acbdca.ffeofe.Brian.x']) assert.equal(c.fromLink(bad), null, bad);
});

test('a name is optional, survives the link, and can’t break it', () => {
  const link = name => c.toLink({ id: 'a', letters: 'acbdca', moves: 'ffeofe', name });
  assert.equal(link(''), '#v1.a.acbdca.ffeofe');
  assert.equal(link(undefined), '#v1.a.acbdca.ffeofe');
  assert.equal(link('Brian'), '#v1.a.acbdca.ffeofe.Brian');
  for (const name of ['Brian', 'Mary-Ann O’Neil', 'J. R. (Jr.)!', '黄先生', '100% fair', '<b>x</b>', 'a.b.c', '🧑‍⚖️ Kim']) {
    const hash = link(name);
    assert.match(hash, /^#[\w.%]+$/, name); // nothing a chat app would cut off
    assert.equal(c.fromLink(hash).name, c.cleanName(name), name);
  }
  assert.equal(c.cleanName('  Judge   Judy '), 'Judy');
  assert.equal(c.cleanName('Judge'), 'Judge');
  assert.equal(c.cleanName('a\u202Eb\nc'), 'abc');
  assert.equal([...c.cleanName('x'.repeat(99))].length, c.NAME_LENGTH);
  assert.equal(c.fromLink('#v1.a.acbdca.ffeofe.%E9%BB').name, ''); // cut off halfway: the result still opens
  assert.equal(c.fromLink('#v1.a.acbdca.ffeofe.').name, ''); // a full stop typed after the link
});
