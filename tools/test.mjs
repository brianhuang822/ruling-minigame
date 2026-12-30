// node --test tools/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../core.js';
import { JUDGES, slug } from '../judges.js';

const read = id => JSON.parse(fs.readFileSync(new URL(`../packs/${id}.json`, import.meta.url)));
const pack = read('a');
const packs = () => fs.readdirSync(new URL('../packs/', import.meta.url)).map(f => read(f.slice(0, -5)));

// Typed out here, not read from the pack, so a slip in the JSON shows up.
const POINTS = ['ABBB', 'AAAA', 'AABB', 'BBBB', 'AAAA', 'AABB'];
const CLAUSES = [
  { A: 'except in the daytime', B: 'except when someone is trying to sleep' },
  { A: 'except for leftovers', B: 'except when eight slices go home with you' },
  { A: 'except when you promised a child', B: 'except when a living animal is involved' },
  { A: 'except to protect a surprise', B: 'except when cameras are involved' },
  { A: 'except when nobody called it a secret', B: 'except when there’s a trophy' },
  { A: 'except when you were the one driving', B: 'except when it was already falling apart' },
];
// Rules the shared clause would read wrongly after, and the exception each one carries instead.
const OWN = {
  '2d': 'or the eight before it', '4a': 'or when it’s for a surprise', '5d': 'and you have to mention the trophy', '6d': 'except when the borrower was the one driving',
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
  assert.equal(c.decide(pack.pairs[1], 'd', 'e').text, 'You only have to ask when it’s the last one, or the eight before it.');
});

test('every F, E and O that adds up to six reaches exactly one row of the map', () => {
  // The table from the brief, rewritten as conditions that don’t depend on the order they’re checked in.
  const only = {
    textualist: f => f === 6,
    weathervane: (f, e, o) => o >= 3,
    architect: (f, e) => e >= 4,
    institutionalist: f => f === 4 || f === 5,
    reasonable: (f, e, o) => f <= 3 && e <= 3 && o <= 2,
  };
  const seen = {};
  for (let f = 0; f <= 6; f++) for (let e = 0; f + e <= 6; e++) {
    const o = 6 - f - e, rows = Object.keys(only).filter(n => only[n](f, e, o));
    assert.equal(rows.length, 1, `${f}/${e}/${o}: ${rows}`);
    assert.equal(c.rowFor(f, e, o), rows[0], `${f}/${e}/${o}`);
    seen[rows[0]] = (seen[rows[0]] ?? 0) + 1;
  }
  assert.deepEqual(seen, { weathervane: 10, architect: 6, reasonable: 6, institutionalist: 5, textualist: 1 });
});

test('fifteen archetypes, all different, and every docket can reach every one', () => {
  const types = c.ROWS.flatMap(r => r.types);
  assert.equal(types.length, 15);
  for (const part of [0, 1]) assert.equal(new Set(types.map(t => t[part])).size, 15);
  // The five kinds of judge in the brief are the middle column.
  assert.deepEqual(c.ROWS.map(r => r.types[1][0]).sort(), ['The Institutionalist', 'The Loophole Architect', 'The Reasonable Person', 'The Textualist', 'The Weathervane']);

  const moves = ['ffffff', 'fffffe', 'ffeeoo', 'eeeeff', 'oooooo'];
  for (const p of packs()) {
    const reached = new Set();
    for (let hearts = 0; hearts <= 6; hearts++) {
      const letters = p.pairs.map((pair, i) => 'abcd'[pair.rules.findIndex(r => r.lean === (i < hearts ? 'heart' : 'book'))]).join('');
      moves.forEach((m, row) => {
        const { judge, tally } = c.constitution(p, letters, m);
        assert.equal(tally.hearts, hearts);
        assert.deepEqual([judge.row, judge.column], [row, hearts < 3 ? 0 : hearts === 3 ? 1 : 2]);
        assert.equal(judge.name, c.ROWS[judge.row].types[judge.column][0]);
        reached.add(judge.name);
      });
    }
    assert.equal(reached.size, 15, p.id);
  }
});

test('every archetype has its own meaning and its own two-frame sprite', () => {
  const ids = c.ROWS.flatMap(r => r.types.map(([name]) => slug(name)));
  assert.deepEqual(Object.keys(JUDGES), ids);
  for (const part of ['looks', 'means', 'good', 'bad']) {
    const texts = ids.map(id => JUDGES[id][part]);
    assert.equal(new Set(texts).size, 15, part);
    for (const t of texts) assert.ok(t && !/["<>&]/.test(t), t); // written straight into the page
  }
  const folder = new URL('../sprites/', import.meta.url);
  assert.deepEqual(fs.readdirSync(folder).sort(), ids.map(id => `${id}.png`).sort());
  const drawings = ids.map(id => fs.readFileSync(new URL(`${id}.png`, folder)));
  for (const png of drawings) assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [64, 32]);
  assert.equal(new Set(drawings.map(png => png.toString('base64'))).size, 15);
});

test('always tapping the top reason, or the bottom one, lands in the middle column', () => {
  for (const p of packs()) for (let n = 0; n < 200; n++) {
    const order = c.docket();
    for (const tap of [0, 1]) {
      const leans = order.slice(0, 6).map((i, step) => {
        const two = c.reasons(p.pairs[i], 'AB'[Math.floor(Math.random() * 2)], order[step + 6] % 2);
        assert.deepEqual(two.map(r => r.lean).sort(), ['book', 'heart']);
        for (const r of two) assert.equal(p.pairs[i].rules['abcd'.indexOf(r.letter)].text, r.text);
        return two[tap].lean;
      });
      assert.equal(leans.filter(l => l === 'heart').length, 3);
    }
  }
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
    assert.equal(q.because, rule.because ?? '');
  }));
});

test('a second pack is found as soon as its file exists', async () => {
  const files = { a: pack, b: { ...pack, id: 'b' } };
  const load = have => async id => { if (!have.includes(id)) throw new Error('404'); return files[id]; };
  assert.deepEqual((await c.findPacks(load('a'))).map(p => p.id), ['a']);
  assert.deepEqual((await c.findPacks(load('ab'))).map(p => p.id), ['a', 'b']);
  // The first dozen are asked for at once. Later ones are still found, in order, and a gap still ends the list.
  const any = have => async id => { if (!have.includes(id)) throw new Error('404'); return { id }; };
  assert.equal((await c.findPacks(any('abcdefghijklmno'))).map(p => p.id).join(''), 'abcdefghijklmno');
  assert.equal((await c.findPacks(any('abdefghijklm'))).map(p => p.id).join(''), 'ab');
});

test('every pack passes the validator, and the validator catches broken ones', () => {
  const all = packs().sort((x, y) => (x.id < y.id ? -1 : 1));
  all.forEach((p, i) => assert.deepEqual(c.problems(p, 'abcdefghijklmnopqrstuvwxyz'[i]), [], p.id));
  const pairs = all.flatMap(p => p.pairs), cases = pairs.flatMap(p => [p.first.name, p.later.name]), rules = pairs.flatMap(p => p.rules.map(r => r.text));
  assert.equal(new Set(cases).size, cases.length, 'two cases share a name');
  assert.equal(new Set(rules).size, rules.length, 'two rules are the same');
  for (const key of ['title', 'about']) assert.equal(new Set(all.map(p => p[key])).size, all.length, `two dockets share a ${key}`);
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
  broken(p => { delete p.pairs[3].rules[0].lean; }, /pair 4, rule a: lean must be book or heart/);
  broken(p => { p.pairs[0].rules[0].lean = 'heart'; }, /pair 1: ruling A needs one book rule and one heart rule/);
  broken(p => { p.pairs[5].rules[2].lean = 'heart'; }, /pair 6: ruling B needs one book rule and one heart rule/);
  broken(p => { p.pairs[1].rules[3].because = 'Half a cake'; }, /pair 2, rule d: because/);
  broken(p => { p.pairs[0].rules[1].exception = 'in the daytime.'; }, /pair 1, rule b: exception/);
  broken(p => { p.pairs[0].rules[0].belief = 'justice'; }, /pair 1, rule a: belief must be one of say, /);
  broken(p => { delete p.pairs[0].rules[0].says; }, /pair 1, rule a: belief .* says yes or no/);
  broken(p => { p.law[0].case = 'The Lost Case'; }, /law for The Lost Case: case must be the name of a case/);
  broken(p => { p.law[0].url = 'http://example.com'; }, /law for Recline v\. Knees: url must start with https/);
  broken(p => { p.law[2].text = ''; }, /law for Drums v\. Sleep: text is missing/);
  const bare = structuredClone(pack);
  delete bare.law;
  for (const r of bare.pairs.flatMap(p => p.rules)) { delete r.belief; delete r.says; }
  assert.deepEqual(c.problems(bare, 'a'), []); // both are optional
  for (const junk of [null, [], {}, { id: 'a', pairs: [null, 1, {}], law: [null, 1] }]) assert.ok(c.problems(junk, 'a').length);
});

// One docket on the record, from a link's letters and moves.
const heard = (id, letters, moves = 'ffffff') => ({ pack: read(id), letters, moves });

test('cross-examination quotes both dockets and gets matches and contradictions right', () => {
  // Docket A: 1a you control what you paid for, 6c no fault no debt. Docket B: 5c your house your rules, 6a you break it you buy it.
  const a = heard('a', 'abdbac', 'effffe'), b = heard('b', 'cddaca');
  const found = c.crossExamine(b, [a]);
  assert.deepEqual(found.map(f => [f.asks, f.same, ...f.quotes.map(q => `${q.id} ${q.says} ${q.text}`)]), [
    ['Does it matter if someone minds?', true, 'b no Your house, your rules.', 'a no You control what you paid for, except when someone is trying to sleep.'],
    ['Do you pay for an accident?', false, 'b yes You break it, you buy it.', 'a no No fault, no debt, except when you were the one driving.'],
  ]);
  // A rule struck out in the afternoon is no longer a belief.
  assert.deepEqual(c.crossExamine({ ...b, moves: 'fffffo' }, [a]).map(f => f.asks), ['Does it matter if someone minds?']);
  assert.deepEqual(c.crossExamine(b, []), []);
  // B3a and B4b both say finders keepers. Against C6c, a no, that is a contradiction; one yes and one no is a tie, so a contradiction too.
  const own = (one, two) => c.crossExamine(heard('b', one), [heard('c', two)]).find(f => f.asks === c.BELIEFS.own);
  assert.equal(own('aaabaa', 'aaaaac').same, false);
  assert.equal(own('aaadaa', 'aaaaac').same, false);
  assert.equal(own('aacdaa', 'aaaaac').same, true);
});

test('a judge with firm beliefs is consistent, and one who flips every belief never is', () => {
  const all = packs(), rule = (p, i, says) => 'abcd'[p.pairs[i].rules.findIndex(r => r.belief && r.says === says)];
  const as = says => p => ({ pack: p, letters: p.pairs.map((_, i) => rule(p, i, says) ?? 'a').join(''), moves: p.pairs.map((_, i) => (rule(p, i, says) ? 'f' : 'o')).join('') });
  let compared = 0;
  for (const p of all) for (const q of all) if (p !== q) {
    for (const says of ['yes', 'no']) for (const f of c.crossExamine(as(says)(p), [as(says)(q)])) { assert.ok(f.same); compared++; }
    for (const f of c.crossExamine(as('yes')(p), [as('no')(q)])) { assert.ok(!f.same); compared++; }
  }
  assert.ok(compared > 100);
  // Every belief can be both matched and contradicted between some two dockets.
  for (const id of Object.keys(c.BELIEFS)) {
    const on = all.flatMap(p => p.pairs.flatMap(q => q.rules.filter(r => r.belief === id).map(r => p.id + r.says)));
    const crossed = same => on.some(x => on.some(y => x[0] !== y[0] && (x.slice(1) === y.slice(1)) === same));
    assert.ok(crossed(true) && crossed(false), id);
  }
});

test('several dockets together land on the map by the same shares as one', () => {
  for (const [letters, moves] of [['acbdca', 'ffeofe'], ['bbbbbb', 'ffffff'], ['aaaaaa', 'eeeeff']]) {
    const one = heard('a', letters, moves);
    assert.deepEqual(c.together([one]), c.constitution(pack, letters, moves).judge);
    assert.deepEqual(c.together([one, one, one]), c.together([one]));
  }
  // Four dockets by the book, two all heart: most often a Bookkeeper, but 16 reasons of 36 from the heart make an Institutionalist.
  const books = [...'acbd'].map(id => { const p = read(id), at = (after, lean) => i => p.pairs[i].rules.findIndex(r => r.after === after && r.lean === lean); return { pack: p, letters: [0, 1, 2, 3, 4, 5].map(i => 'abcd'[at('A', i < 1 ? 'heart' : 'book')(i)]).join(''), moves: 'fffffe' }; });
  const hearts = [...'ef'].map(id => { const p = read(id); return { pack: p, letters: p.pairs.map(q => 'abcd'[q.rules.findIndex(r => r.lean === 'heart')]).join(''), moves: 'fffffe' }; });
  assert.deepEqual(books.map(b => c.together([b]).name), Array(4).fill('The Bookkeeper'));
  assert.deepEqual(c.total([...books, ...hearts]), { f: 30, e: 6, o: 0, hearts: 16, own: 0 });
  assert.equal(c.together([...books, ...hearts]).name, 'The Institutionalist');
  assert.deepEqual([[12, 0, 0], [11, 1, 0], [8, 4, 0], [7, 5, 0], [4, 8, 0], [3, 3, 6]].map(x => c.rowFor(...x)),
    ['textualist', 'institutionalist', 'institutionalist', 'reasonable', 'architect', 'weathervane']);
  assert.deepEqual([4, 5, 7, 8].map(hearts => c.archetype(12, 0, 0, hearts).column), [0, 1, 1, 2]);
});

test('two judges on one docket are compared case by case', () => {
  const mine = { letters: 'acbdca', moves: 'ffeofe' }, same = c.compare(pack, mine, mine);
  assert.deepEqual([same.agreed, same.reasons, same.cases.length], [12, 6, 12]);
  // Same rulings in the morning for a different reason in the first case, the other side of the second, and an exception in the sixth pair turned back.
  const theirs = { letters: 'babdca', moves: 'ffeoff' }, { cases, agreed, reasons } = c.compare(pack, mine, theirs);
  assert.deepEqual(cases.map(x => x.name), [...pack.pairs.map(p => p.first.name), ...pack.pairs.map(p => p.later.name)]);
  assert.deepEqual(cases.filter(x => !x.same), [
    { name: 'The Last Slice', mine: 'Sam was wrong', theirs: 'Sam keeps it', same: false },
    { name: 'Drums v. Sleep', mine: 'The drums continue', theirs: 'The drums stop', same: false },
    { name: 'The Flat Tire', mine: 'Kim owes nothing', theirs: 'Kim pays', same: false },
  ]);
  assert.deepEqual([agreed, reasons], [9, 4]);
  assert.equal(c.compare(pack, theirs, mine).agreed, 9);
});

test('a reason or an exception the player wrote works like any other, and never gets into the link', () => {
  // Pair 1 ruled B and their own rule now says A; pair 2 a rule from the pack with their own exception; pair 3 both.
  const letters = 'gahbbb', moves = 'fxxfff', words = { 0: { rule: c.asRule(' “sleep is sacred” ') }, 1: { exception: c.asException('Except when it’s cake!') }, 2: { rule: c.asRule('Buy the cat?'), exception: c.asException('when it’s named Gravy') } };
  const [one, two, three] = pack.pairs;
  assert.deepEqual([c.ownLetter('A', 'A'), c.ownLetter('A', 'B'), c.ownLetter('B', 'A'), c.ownLetter('B', 'B')], [...'efgh']);
  assert.deepEqual(c.quote(one, 'g', words[0]), { name: one.first.name, ruled: one.first.B, held: 'Sleep is sacred.', because: '', must: one.later.A });
  assert.equal(c.quote(one, 'B', words[0]).ruled, one.first.B); // before the afternoon has asked where it points
  assert.equal(c.decide(one, 'g', 'e', words[0]).text, 'Sleep is sacred, except when someone is trying to sleep.'); // the exception on offer still fits: it goes with the other ruling
  assert.deepEqual(c.decide(two, 'a', 'x', words[1]), { ruling: 'B', clause: 'except when it’s cake', struck: false, text: `${two.rules[0].text.slice(0, -1)}, except when it’s cake.` });
  const { articles, tally, judge } = c.constitution(pack, letters, moves, words);
  assert.equal(articles[2].text, 'Buy the cat, except when it’s named Gravy.');
  assert.equal(c.decide(three, 'h', 'x', words[2]).ruling, 'A');
  // Their own exceptions count as exceptions. Their own reasons lean neither way, so the column goes by the other four: two book, two heart.
  assert.deepEqual(tally, { f: 4, e: 2, o: 0, hearts: 2, own: 2 });
  assert.deepEqual([judge.row, judge.column], [1, 1]);
  assert.equal(c.archetype(6, 0, 0, 0, 6).column, 1);
  assert.deepEqual([0, 1, 2, 3].map(h => c.archetype(6, 0, 0, h, 3).column), [0, 0, 2, 2]);
  const hash = c.toLink({ id: 'a', letters, moves, name: '', words });
  assert.equal(hash, '#v1.a.gahbbb.fxxfff');
  assert.deepEqual(c.fromLink(hash), { id: 'a', letters, moves, name: '' });
  assert.ok(c.constitution(pack, letters, moves).articles.every(a => !/undefined/.test(a.text))); // a friend's browser has only the link
  assert.equal(c.compare(pack, { letters, moves }, { letters, moves }).reasons, 4); // two reasons nobody has seen aren't the same reason
  assert.deepEqual([c.asRule('  '), c.asRule('“”'), c.asException('except'), c.asException('...')], ['', '', '', '']);
  assert.deepEqual([c.asRule('no way!'), c.asRule('x'.repeat(200)).length, c.asException('Except, if it rains.')], ['No way!', c.WORDS_LENGTH + 1, 'except if it rains']);
});

test('real law belongs to a real case and shows the ruling this judge gave', () => {
  const law = c.precedents(pack, 'acbdca', 'ffeofe');
  assert.deepEqual(law.map(l => [l.case, l.ruled]), [
    ['Recline v. Knees', 'Dana may recline'], ['Recline v. Knees', 'Dana may recline'], ['Drums v. Sleep', 'The drums continue'], ['The Airport Promise', 'Ken drives'],
    ['The Chili', 'Rob keeps the trophy'], ['The Umbrella', 'Omar buys a new one'], ['The Flat Tire', 'Kim owes nothing'],
  ]);
  for (const p of packs()) {
    assert.ok(p.law.length >= 4, p.id);
    assert.equal(new Set(p.law.map(l => l.url)).size, p.law.length, p.id);
  }
  assert.deepEqual(c.precedents({ ...pack, law: undefined }, 'aaaaaa', 'ffffff'), []);
});

test('shared links survive a round trip, and damaged ones are refused', () => {
  const hash = '#v1.a.acbdca.ffeofe', back = c.fromLink(hash);
  assert.deepEqual(back, { id: 'a', letters: 'acbdca', moves: 'ffeofe', name: '' });
  assert.equal(c.toLink(back), hash);
  const { articles, struck, judge, tally } = c.constitution(pack, back.letters, back.moves);
  assert.deepEqual(articles.map(a => a.text), [
    'You control what you paid for.',
    'What’s left goes to whoever’s had the least.',
    'If someone planned around your word, you owe it, except when a living animal is involved.',
    'Only secrets are off limits.',
    'If it’s in your hands, it’s on you, except when it was already falling apart.',
  ]);
  assert.deepEqual(struck.map(a => a.text), ['Speak up if silence will embarrass them later.']);
  // Rules 1a, 2c, 5c and 6a go by the book, 3b and 4d by the heart, so this lands in the first column.
  assert.deepEqual(tally, { f: 3, e: 2, o: 1, hearts: 2, own: 0 });
  assert.equal(judge.name, 'The Referee');
  for (const bad of ['', '#', '#v2.a.acbdca.ffeofe', '#v1.a.acbdc.ffeofe', '#v1.a.acbdci.ffeofe', '#v1.a.acbdca.ffeofz', '#v1.../x.acbdca.ffeofe', '#v1.a.acbdca.ffeofe.Brian.x']) assert.equal(c.fromLink(bad), null, bad);
});

test('the final verdict counts every answer to every question, and skips rules that were thrown out', () => {
  const all = packs().map(pack => ({ pack, letters: 'acacac', moves: 'ffffff' })), asked = c.convictions(all);
  const tagged = all.flatMap(({ pack: p }) => p.pairs.map((pair, i) => pair.rules['abcd'.indexOf('acacac'[i])])).filter(r => r.belief);
  assert.equal(asked.reduce((n, q) => n + q.yes.length + q.no.length, 0), tagged.length);
  for (const { asks, yes, no } of asked) {
    assert.ok(Object.values(c.BELIEFS).includes(asks));
    assert.ok(yes.every(r => r.says === 'yes') && no.every(r => r.says === 'no'));
  }
  assert.deepEqual(c.convictions(all.map(d => ({ ...d, moves: 'oooooo' }))), []);
  assert.deepEqual(c.convictions(all.map(d => ({ ...d, letters: 'eeeeee' }))), []); // reasons they wrote don't answer anything
});

test('one case fits in a link, with the ruling and the reason if there is one', () => {
  for (const [link, hash, theirs, reason] of [
    [{ id: 'a', pair: 0, later: false, ruling: 'c', name: 'Mary-Ann' }, '#c1.a.1m.c.Mary%2DAnn', 'B', pack.pairs[0].rules[2].text],
    [{ id: 'a', pair: 5, later: false, ruling: 'A', name: '' }, '#c1.a.6m.A', 'A', ''], // their own reason stays with them
    [{ id: 'a', pair: 2, later: true, ruling: 'B', name: '' }, '#c1.a.3a.B', 'B', ''],
    [{ id: 'a', pair: 2, later: true, ruling: '', name: '' }, '#c1.a.3a.0', '', ''],
  ]) {
    assert.equal(c.toCase(link), hash);
    assert.deepEqual(c.fromCase(hash), link);
    assert.deepEqual(c.oneCase(pack, link), { side: pack.pairs[link.pair][link.later ? 'later' : 'first'], theirs, reason });
  }
  assert.equal(c.toCase({ id: 'a', pair: 0, later: true, ruling: undefined }), '#c1.a.1a.0');
  for (const bad of ['', '#c1.a.7m.0', '#c1.a.0m.0', '#c1.a.1a.c', '#c1.a.1m.e', '#c1.a.1m', '#c1.a.1x.A', '#v1.a.acbdca.ffeofe', '#c1.a.1m.A.x.y']) assert.equal(c.fromCase(bad), null, bad);
  assert.equal(c.fromLink('#c1.a.1m.0'), null);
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
