import { PAIRS, ROWS, COLUMNS, findPacks, docket, reasons, quote, decide, constitution, crossExamine, total, together, compare, precedents, cleanName, toLink, fromLink } from './core.js';
import { slug, sprite, meaning } from './judges.js';
import { load, myName, setName, hearings, latest, onRecord, file, clearRecord, been } from './records.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BASE = location.origin + location.pathname;

/* ── packs ── */

// Every pack there is, looked up once.
let known;
const allPacks = () => known ??= findPacks(load).then(packs => { if (!packs.length) known = null; return packs; });

/* ── the judge's name ── */

function showName() {
  const name = myName();
  $('hon').textContent = `Hon. ${name || 'You'}`;
  been(name).then(({ size }) => { if (name === myName()) $('been').textContent = size ? `You’ve been ${size} of them` : ''; });
}
document.addEventListener('input', e => {
  if (e.target.name !== 'judge') return;
  setName(e.target.value);
  showName();
  allPacks().then(showHeard);
});

/* ── where we are ── */

// The game in progress lives in the browser's history entry, so a reload or the Back button picks it up again.
// { id, name, order, step, letters, moves, versus }: letters and moves are arrays in pair order, and versus is the friend's link that started it, if one did.
let game, pack;

function show(id) {
  for (const s of ['home', 'bench', 'constitution']) $(s).hidden = s !== id;
}

async function route() {
  const link = fromLink(location.hash), state = history.state ?? {};
  try {
    if (link) return renderConstitution(await load(link.id), link, state.mine || onRecord(link), fromLink(state.versus ?? ''));
    if (state.game) {
      [pack, game] = [await load(state.game.id), state.game];
      return renderCase();
    }
  } catch (e) {
    console.error(e);
    return renderHome('Those records didn’t load. Check your connection and reload the page.');
  }
  renderHome(location.hash ? 'That link is incomplete, so there’s no constitution to show.' : '');
}

async function start(id, versus) {
  try { pack = await load(id); } catch (e) {
    console.error(e);
    return renderHome('The cases didn’t load. Check your connection and try again.');
  }
  game = { id, name: myName(), order: docket(), step: 0, letters: [], moves: [], versus };
  history.pushState({ game }, '', BASE);
  allPacks(); // so the next docket is ready to offer at the end
  renderCase();
}

/* ── lobby ── */

function renderHome(problem = '') {
  $('problem').textContent = problem;
  $('start').elements.judge.value = myName();
  $('start').querySelector('button').disabled = false;
  showName();
  show('home');
  scrollTo(0, 0);
  allPacks().then(packs => {
    const picked = $('docket').value;
    if (packs.length) $('docket').innerHTML = packs.map(p => `<option value="${p.id}">${esc(p.title)}</option>`).join('');
    // Someone coming back starts on the first docket they haven't heard, unless they've picked one already.
    const heard = latest(myName()), fresh = packs.find(p => !heard.has(p.id))?.id;
    $('docket').value = [picked !== 'a' && picked, fresh, 'a'].find(id => packs.some(p => p.id === id)) ?? '';
    showHeard(packs);
  });
}
// Ticks the dockets this judge has heard, and says how the picked one went.
function showHeard(packs) {
  const heard = latest(myName()), picked = packs.find(p => p.id === $('docket').value), last = heard.get(picked?.id);
  for (const option of $('docket').options) option.text = `${heard.has(option.value) ? '✓ ' : ''}${packs.find(p => p.id === option.value)?.title ?? option.text}`;
  $('about').textContent = picked ? picked.about + (last ? `. You were ${constitution(picked, last.letters, last.moves).judge.name}.` : '') : '';
  $('mine').hidden = !heard.size;
  $('count').textContent = `${packs.filter(p => heard.has(p.id)).length} of ${packs.length} dockets heard`;
}
$('docket').addEventListener('change', () => allPacks().then(showHeard));
$('start').addEventListener('submit', e => {
  e.preventDefault();
  start($('docket').value);
});

/* ── cases ── */

const soOrdered = name => (name ? `So ordered by Judge ${name}` : 'So ordered');
const stamp = (top, ruling, kind = '') => `<p class="stamp ${kind}"><small>${esc(top)}</small>${esc(ruling)}</p>`;
const MOVES = {
  f: { name: 'Follow it', effect: 'Your rule stands.', stamp: 'Rule followed' },
  e: { name: 'Make an exception', stamp: 'Exception made' },
  o: { name: 'Overturn it', effect: 'Your rule is struck out.', stamp: 'Rule overturned' },
};

// The last case is pulled off the pile, so it's plain that a new one is up.
function turnPage() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const old = $('bench').cloneNode(true), { top, left, width } = $('bench').getBoundingClientRect();
  for (const e of [old, ...old.querySelectorAll('[id]')]) e.removeAttribute('id');
  old.inert = true;
  old.className = 'turned';
  Object.assign(old.style, { top: `${top}px`, left: `${left}px`, width: `${width}px` });
  old.addEventListener('animationend', e => { if (e.target === old) old.remove(); });
  document.body.append(old);
}

function renderCase({ settled = false } = {}) {
  const i = game.order[game.step], pair = pack.pairs[i], morning = game.step < PAIRS;
  const side = morning ? pair.first : pair.later;
  const sheet = `<div class="line"><span>${esc(pack.title)}</span><span>${morning ? 'Morning' : 'Afternoon'}, case ${game.step % PAIRS + 1} of ${PAIRS}</span></div>
    <div class="progress" aria-hidden="true">${Array.from({ length: 2 * PAIRS }, (_, n) => `<i class="${n < game.step ? 'done' : n === game.step ? 'now' : ''}"></i>`).join('')}</div>
    <h1 tabindex="-1">${esc(side.name)}</h1>
    <p class="facts">${esc(side.text)}</p>`;
  $('bench').innerHTML = morning ? firstCase(pair, game.letters[i], sheet) : laterCase(pair, game.letters[i], game.moves[i], sheet, settled);
  show('bench');
  if (settled) return $('next').focus();
  scrollTo(0, 0);
  $('bench').querySelector('h1').focus({ preventScroll: true });
}

function firstCase(pair, letter, sheet) {
  if (!letter) {
    return `<article class="paper docket fresh">${sheet}
      <p class="ask">Your ruling</p>
      <div class="sides">${['A', 'B'].map(r => `<button class="box" data-ruling="${r}" aria-pressed="false"><b>${esc(pair.first[r])}</b></button>`).join('')}</div>
      <div id="reasons" aria-live="polite"></div>
    </article>`;
  }
  const { held, ruled } = quote(pair, letter);
  return `<article class="paper docket">${sheet}
    <div class="slip" id="outcome">
      <p class="held">“${esc(held)}”</p>
      <p class="by">${esc(game.name || 'You')}, J.</p>
      <div class="landing">${stamp(soOrdered(game.name), ruled)}</div>
    </div>
    ${next()}
  </article>`;
}

function renderReasons(ruling) {
  const pair = pack.pairs[game.order[game.step]];
  for (const b of $('bench').querySelectorAll('[data-ruling]')) b.setAttribute('aria-pressed', b.dataset.ruling === ruling);
  const swap = game.order[game.step + PAIRS] % 2; // three in every six, shuffled, and the same after a reload
  $('reasons').innerHTML = `<p class="ask">Your reason</p>${reasons(pair, ruling, swap)
    .map(r => `<button class="box" data-letter="${r.letter}"><b>${esc(r.text)}</b></button>`).join('')}`;
}

function laterCase(pair, letter, move, sheet, settled) {
  const { name, ruled, held, because, must } = quote(pair, letter), done = move && decide(pair, letter, move);
  const rule = !done ? esc(held)
    : done.struck ? `<del>${esc(held)}</del>`
    : done.clause ? `${esc(held.slice(0, -1))}<ins>, ${esc(done.clause)}</ins>.` : esc(held);
  const choice = m => {
    const { ruling, clause } = decide(pair, letter, m);
    return `<button class="box" data-move="${m}"><b>${MOVES[m].name}</b><span>${esc(pair.later[ruling])}. ${clause ? `Your rule gains “${esc(clause)}.”` : MOVES[m].effect}</span></button>`;
  };
  return `<article class="paper docket ${settled ? '' : 'fresh'}">${sheet}</article>
    <section class="exhibit ${settled ? '' : 'arriving'}" aria-label="Counsel’s exhibit">
      <div class="head"><p>Counsel: In <button class="recall" aria-expanded="false" aria-controls="earlier"><cite>${esc(name).replace(/\S+$/, '<span>$&</span>')}</cite></button> you held:</p><p class="sticker">Exhibit <b>${'ABCDEF'[game.step - PAIRS]}</b></p>
        <div class="earlier" id="earlier"><p>${esc(pair.first.text)}</p><p class="from">You ruled: ${esc(ruled)}</p></div></div>
      <blockquote class="held">“${rule}”</blockquote>
      <p>${because && `${esc(because)} `}So you must rule <strong>${esc(must)}.</strong></p>
      ${stamp(soOrdered(game.name), ruled)}
    </section>
    <div class="paper">${done
      ? `<div id="outcome"><div class="landing">${stamp(MOVES[move].stamp, pair.later[done.ruling], move)}</div>
          <p>${{ f: 'Your rule stands.', e: 'Your rule now has an exception.', o: 'Your rule is struck out.' }[move]}</p></div>${next()}`
      : `<p class="ask">Your answer to counsel</p>${[...'feo'].map(choice).join('')}`}</div>`;
}

function next() {
  const label = { [PAIRS - 1]: 'Break for lunch', [2 * PAIRS - 1]: 'Read your constitution' }[game.step] ?? 'Next case';
  return `<div class="buttons"><button class="go" id="next" aria-describedby="outcome">${label}</button></div>`;
}

// Counsel's exhibit names the earlier case. Hovering over the name brings that case back up, and so does tapping it.
function recall(open) {
  $('bench').querySelector('.recall')?.setAttribute('aria-expanded', open);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') recall(false); });
document.addEventListener('click', e => { if (!e.target.closest('.recall, .earlier')) recall(false); });

$('bench').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.matches('.recall')) return recall(button.getAttribute('aria-expanded') === 'false');
  const { ruling, letter, move } = button.dataset, i = game.order[game.step];
  if (ruling) return renderReasons(ruling);
  if (letter) game.letters[i] = letter;
  else if (move) game.moves[i] = move;
  else if (++game.step === 2 * PAIRS) {
    const link = { id: game.id, name: game.name, letters: game.letters.join(''), moves: game.moves.join('') };
    history.replaceState({ mine: true, versus: game.versus }, '', toLink(link));
    file(link, true);
    return renderConstitution(pack, link, true, fromLink(game.versus ?? ''));
  }
  history.replaceState({ game }, '');
  if (!letter && !move) turnPage();
  renderCase({ settled: Boolean(letter || move) });
});

/* ── constitution ── */

// All fifteen archetypes, with this judge's stamped.
function map({ row, column }, { f, e, o, hearts }, title) {
  const short = name => esc(name.replace('The ', '')).replace(/(Institution|Revolution)/, '$1&shy;'); // where to break on a narrow phone
  const cell = (name, here) => `<td ${here ? 'aria-current="true"' : ''}><a href="archetypes.html#${slug(name)}">${sprite(name)}<span class="${here ? 'stamp' : ''}">${short(name)}</span></a></td>`;
  return `<section class="paper map">
    <h2>${esc(title)}</h2>
    <p>Six rules: ${f} followed, ${e} amended, ${o} overturned.<br>Six reasons: ${PAIRS - hearts} by the book, ${hearts} from the heart.</p>
    <table>
      <thead><tr>${COLUMNS.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
      ${ROWS.map((r, y) => `<tbody><tr><th colspan="3" scope="rowgroup">${r.label}</th></tr>
        <tr>${r.types.map(([name], x) => cell(name, y === row && x === column)).join('')}</tr></tbody>`).join('')}
    </table>
  </section>`;
}

// The next docket along that this judge hasn't heard, or simply the next one once they've heard them all.
function upNext({ id, name }, packs) {
  const at = packs.findIndex(p => p.id === id), rest = [...packs.slice(at + 1), ...packs.slice(0, at)], heard = latest(name);
  return rest.find(p => !heard.has(p.id)) ?? rest[0];
}

// This docket against everything else on the judge's record.
function examination(link, packs) {
  const withPack = r => ({ ...r, pack: packs.find(p => p.id === r.id) }), seen = new Set([link.id]);
  const here = withPack(link), others = hearings(link.name).reverse().filter(r => !seen.has(r.id) && seen.add(r.id)).map(withPack).filter(d => d.pack); // the last hearing of each, newest first
  if (!others.length) return '<h2>Cross-examination</h2><p>This is the only docket on your record. Hear another, and counsel will check whether you still believe the same things.</p>';

  const found = crossExamine(here, others).sort((x, y) => x.same - y.same), n = found.length, matched = found.filter(f => f.same).length;
  const verdict = !n ? 'None of the same questions came up, so there’s nothing to argue about yet.'
    : n === 1 ? `One question came up again, and you gave ${matched ? 'the same answer' : 'a different answer'}.`
    : matched === n ? `${n} questions came up again, and you gave the same answers. Nothing further.`
    : `${n} questions came up again. Your answers matched on ${matched || 'none'} of them.`;
  const all = [here, ...others].sort((x, y) => (x.id < y.id ? -1 : 1));
  const sum = total(all), rulings = sum.f + sum.e + sum.o;
  const row = (label, { name }) => `<div><dt>${label}</dt><dd>${esc(name)}${sprite(name)}</dd></div>`;
  return `<h2>Cross-examination</h2>
    <p>Counsel compared <cite>${esc(here.pack.title)}</cite> with the rest of your record. ${verdict}</p>
    ${n ? `<ul>${found.map(({ asks, same, quotes: [now, before] }) => `<li><h3>${esc(asks)}</h3>
      ${[before, now].map(q => `<p class="from">${esc(packs.find(p => p.id === q.id).title)}: ${q.says}</p><p class="held">“${esc(q.text)}”</p>`).join('')}
      <p class="stamp ${same ? '' : 'o'}">${same ? 'Consistent' : 'Contradiction'}</p></li>`).join('')}</ul>` : ''}
    <h3>Your record</h3>
    <dl>${all.map(d => row(esc(d.pack.title), constitution(d.pack, d.letters, d.moves).judge)).join('')}${row(all.length === 2 ? 'Both together' : `All ${all.length} together`, together(all))}</dl>
    <p class="from">${all.length === 2 ? 'Both' : `All ${all.length}`} together counts every ruling, so it may not be the judge you got most often. Of ${rulings} rules, you followed ${sum.f}, amended ${sum.e} and overturned ${sum.o}. Of ${rulings} reasons, ${rulings - sum.hearts} went by the book and ${sum.hearts} came from the heart.</p>
    <p class="from">Your record stays in this browser.</p>
    <button class="plain" id="clear">Clear my record</button>`;
}

// The real cases and laws behind the docket. Only the judge who heard it sees them, since they give the cases away.
function realLaw({ letters, moves }, from) {
  const law = precedents(from, letters, moves);
  return law.length ? `<section class="paper law">
    <h2>The real law</h2>
    <p>These are the closest real cases and rules. None of them is an exact match, or legal advice.</p>
    <ul>${law.map((l, n) => `${l.case === law[n - 1]?.case ? '<li class="also">' : `<li><h3>${esc(l.case)}</h3><p class="from">You ruled: ${esc(l.ruled)}</p>`}
      <p class="cite"><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a><span>, ${esc(l.where)}</span></p>
      <p>${esc(l.text)}</p></li>`).join('')}</ul>
  </section>` : '';
}

const soFar = (heard, { length }) => (heard < length ? `You’ve heard ${heard} of ${length} dockets.` : `You’ve heard all ${length} dockets. Court is adjourned.`);

const plate = (judge, who, tag = 'h2') => `<section class="plate"><div class="canvas c${judge.column}">${sprite(judge.name, true)}</div><p>${esc(who)}</p><${tag} tabindex="-1">${esc(judge.name)}</${tag}><p>${esc(judge.line)}</p></section>`;

// You and a friend who heard the same docket. It names the afternoon rulings, so it's only for someone who has been through them.
function versus(from, mine, theirs) {
  const name = cleanName(theirs.name), they = name ? `Judge ${name}` : 'the other judge', label = name ? they : 'Other judge';
  const { cases, agreed, reasons: n } = compare(from, mine, theirs), split = cases.filter(x => !x.same);
  const verdict = !split.length ? `You ruled the same way in all ${cases.length} cases. One of you can go home.`
    : !agreed ? `You didn’t rule the same way in any of the ${cases.length} cases. Somebody should separate the desks.`
    : `You ruled the same way in ${agreed} of ${cases.length} cases${n ? `, and gave the same reason in ${n} of the ${PAIRS} morning ones` : ', but never gave the same reason'}.`;
  const side = (who, link) => { const { judge } = constitution(from, link.letters, link.moves); return `<div>${sprite(judge.name)}<dt>${esc(who)}</dt><dd>${esc(judge.name)}</dd></div>`; };
  return `<section class="paper versus" id="versus"><h2>You and ${esc(they)}</h2>
    <dl class="pair">${side('You', mine)}${side(label, theirs)}</dl>
    <p>${verdict}</p>
    ${split.length ? `<h3>Where you split</h3><ul>${split.map(x => `<li><b>${esc(x.name)}</b><span><i>You:</i> ${esc(x.mine)}</span><span><i>${esc(label)}:</i> ${esc(x.theirs)}</span></li>`).join('')}</ul>` : ''}
  </section>`;
}

// What a friend sees when they open a shared link. They may never have heard of the game, so it says who, then what, then shows one case from start to finish.
function sharedResult(from, link) {
  const { judge, tally } = constitution(from, link.letters, link.moves), name = cleanName(link.name), who = name ? `Judge ${name}` : 'This judge', they = name ? who : 'this judge';
  const DID = { f: `Then a second case put that rule to the test, and ${they} stuck to it.`, e: `Then a second case put that rule to the test, and ${they} added the last part.`, o: `Then a second case put that rule to the test, and ${they} threw it out.` };
  const BRIEFLY = { f: 'Tested later, and kept.', e: 'Tested later, and the last part was added.', o: 'Tested later, and thrown out.' };
  const ruling = (i, did) => {
    const { name: called, ruled, held } = quote(from.pairs[i], link.letters[i]), move = link.moves[i], { clause } = decide(from.pairs[i], link.letters[i], move), rule = esc(clause ? held.slice(0, -1) : held);
    return `<h3>${esc(called)}</h3><p>${esc(from.pairs[i].first.text)}</p>
      <p class="sided">${esc(who)} ruled: <b>${esc(ruled)}.</b> The reason:</p>
      <p class="held">“${move === 'o' ? `<del>${rule}</del>` : rule}${clause ? `<ins>, ${esc(clause)}.</ins>` : ''}”</p><p class="from">${esc(did[move])}</p>`;
  };
  const shown = ['e', 'f'].map(m => link.moves.indexOf(m)).find(i => i >= 0) ?? 0; // an amended rule shows the most
  const heard = latest(myName()).get(link.id); // they've been through this docket too, so there's nothing to give away
  $('constitution').innerHTML = `${plate(judge, `${who} is`, 'h1')}
    ${heard ? versus(from, heard, link) : ''}
    <form class="paper notice" id="challenge">
      ${heard ? '<p>You’ve heard this docket. Would you rule the same way twice?</p>'
        : `<p><b>In the Matter of Knees</b> is a game about petty disputes. You take a side in six of them and say why. Then six more come along, and you find out if you meant it.</p>
      <p>How would you rule?</p>`}
      <button class="go">Take the bench</button></form>
    <section class="paper about"><h2>What that means</h2><div class="meaning">${meaning(judge.name)}</div>
      <p><a href="archetypes.html">Meet all fifteen judges</a></p></section>
    <section class="paper sample"><h2>How ${esc(they)} got there</h2>
      ${ruling(shown, DID)}
      <details><summary>See the other five cases.${heard ? '' : ' (They’re the first half of this docket, so play first if you want them fresh.)'}</summary>
        ${[...Array(PAIRS).keys()].filter(i => i !== shown).map(i => ruling(i, BRIEFLY)).join('')}</details></section>
    ${map(judge, tally, name ? `Where Judge ${name} landed` : 'Where this judge landed')}
    <div class="after">
      <div class="buttons"><button class="go" form="challenge">Take the bench</button></div>
      <p><a href="./">Back to the lobby</a></p>
    </div>`;
  const field = $('start').querySelector('.field').cloneNode(true);
  field.querySelector('input').value = myName();
  $('challenge').querySelector('.go').before(field);
  $('challenge').onsubmit = e => { e.preventDefault(); start(link.id, toLink(link)); };
}

async function ownResult(from, link, rival) {
  const { articles, struck, judge, tally } = constitution(from, link.letters, link.moves), name = cleanName(link.name);
  const title = name ? `The constitution of Judge ${name}` : 'Your constitution';
  const source = a => `<p class="from">${esc(a.first)}. ${a.struck ? 'Overturned' : a.clause ? 'Amended' : 'Followed'} in ${esc(a.later)}.</p>`;
  const packs = await allPacks();
  file(link);
  const met = (await been(link.name)).size, following = upNext(link, packs), heard = latest(link.name).size;
  const onward = packs.length < 2 ? 'Take the bench again' : heard < packs.length ? `Next docket: ${esc(following.title)}` : `Hear ${esc(following.title)} again`;
  const friend = rival?.id === link.id && rival;

  $('constitution').innerHTML = `
    <article class="paper constitution">
      <h1 tabindex="-1">${esc(title)}</h1>
      ${articles.length
        ? `<ol>${articles.map((a, n) => `<li><p class="article">Article ${n + 1}</p><p class="held">${esc(a.text)}</p>${source(a)}</li>`).join('')}</ol>`
        : '<p class="none">No rule survived the afternoon.</p>'}
      ${struck.length ? `<h2>Struck out</h2><ol class="gone">${struck.map(a => `<li><p class="held"><del>${esc(a.text)}</del></p>${source(a)}</li>`).join('')}</ol>` : ''}
    </article>
    ${plate(judge, name ? `Judge ${name} is` : 'You are')}
    <div class="sharing"><div class="buttons">${navigator.share ? '<button class="go" id="share">Share</button>' : ''}<button class="${navigator.share ? 'plain' : 'go'}" id="copy">Copy link</button></div>
      <p role="status" id="said"></p>
      <p>${friend ? `Send yours back to ${friend.name ? `Judge ${esc(cleanName(friend.name))}` : 'the other judge'}, and they’ll see how you compare too.` : 'Send it to a friend. If they play from your link, they’ll see where the two of you split.'}</p></div>
    ${friend ? versus(from, link, friend) : ''}
    <div class="onward"><button class="plain" data-next>${onward}</button></div>
    <section class="paper about"><h2>What that means</h2><div class="meaning">${meaning(judge.name)}</div>
      <p>You’ve been ${met} of the fifteen judges. <a href="archetypes.html">Meet them all</a></p></section>
    ${realLaw(link, from)}
    ${map(judge, tally, name ? `Where Judge ${name} landed` : 'Where you landed')}
    ${packs.length > 1 ? `<section class="paper exam" id="exam" tabindex="-1">${examination(link, packs)}</section>` : ''}
    <div class="after">
      ${packs.length > 1 ? `<p class="heard" id="so-far">${soFar(heard, packs)}</p>` : ''}
      <div class="buttons"><button class="go" id="next-docket" data-next>${onward}</button></div>
      <p><a href="rulings.html">All your rulings</a> <a href="./">Back to the lobby</a></p>
    </div>`;

  const url = BASE + toLink(link);
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      $('said').textContent = 'Link copied';
    } catch { $('said').textContent = 'Copying is blocked here. The link is in your address bar.'; }
  };
  if (navigator.share) $('share').onclick = () => navigator.share({ title: document.title, text: `I’m ${judge.name}. ${judge.line} It’s a game about petty disputes. How would you rule?`, url })
    .catch(e => { if (e.name !== 'AbortError') $('copy').click(); });
  for (const b of $('constitution').querySelectorAll('[data-next]')) b.onclick = () => start(following?.id ?? link.id);
  $('exam')?.addEventListener('click', e => {
    if (e.target.id !== 'clear') return;
    clearRecord(link);
    $('exam').innerHTML = examination(link, packs);
    $('so-far').textContent = soFar(1, packs);
    $('exam').focus();
  });
}

async function renderConstitution(from, link, mine, rival) {
  await (mine ? ownResult : sharedResult)(from, link, rival);
  show('constitution');
  scrollTo(0, 0);
  $('constitution').querySelector('h1').focus({ preventScroll: true });
}

$('line-up').innerHTML = ['The Bylaw Officer', 'The Institutionalist', 'The Peacemaker', 'The Loophole Architect', 'The Weathervane'].map(name => sprite(name)).join('');
addEventListener('popstate', route); // Back, Forward, and a link pasted into this tab
route();
