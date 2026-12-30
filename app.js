import { PAIRS, LETTERS, ROWS, COLUMNS, WORDS_LENGTH, findPacks, docket, reasons, quote, decide, isOwn, ownLetter, asRule, asException, constitution, crossExamine, total, together, compare, precedents, cleanName, toLink, fromLink, toCase, fromCase, oneCase } from './core.js';
import { slug, sprite, meaning } from './judges.js';
import { load, myName, setName, hearings, latest, onRecord, newHere, file, clearRecord, keepGame, unfinished, been } from './records.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BASE = location.origin + location.pathname;
const REPO = 'https://github.com/brianhuang822/ruling-minigame';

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
// { id, name, order, step, letters, moves, words, versus }: letters and moves are arrays in pair order, words is what the player wrote, by pair,
// and versus is the friend's link that started it, if one did.
let game, pack;

function show(id) {
  for (const s of ['home', 'bench', 'constitution', 'single']) $(s).hidden = s !== id;
  $('top').hidden = id === 'home';
}

async function route() {
  const link = fromLink(location.hash), single = fromCase(location.hash), state = history.state ?? {};
  try {
    if (single) return renderSingle(await load(single.id), single, state.mine);
    if (link) {
      const filed = onRecord(link);
      return renderConstitution(await load(link.id), filed ?? link, Boolean(state.mine || filed), fromLink(state.versus ?? ''));
    }
    if (state.game) {
      // Going home and carrying on leaves an older copy of the same game further back. Pick up whichever got further.
      const saved = unfinished(), same = saved && saved.id === state.game.id && `${saved.order}` === `${state.game.order}`;
      [pack, game] = [await load(state.game.id), same && saved.step >= state.game.step ? saved : state.game];
      return renderCase();
    }
  } catch (e) {
    console.error(e);
    return renderHome('Those records didn’t load. Check your connection and reload the page.');
  }
  renderHome(location.hash ? 'That link is incomplete. Ask for it again, or start here.' : '');
}

// The place in the game, for a reload, for the Back button, and for coming back another day.
function keepPlace() {
  history.replaceState({ game }, '');
  keepGame(game);
}

// Home is one tap away from everywhere, and leaves an unfinished docket where it is.
document.addEventListener('click', e => {
  if (!e.target.closest('a[href="./"]') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  $('docket').value = 'a'; // the lobby then picks the first one they haven't heard
  history.pushState(null, '', BASE);
  renderHome();
  $('home').querySelector('h1').focus({ preventScroll: true });
});
$('resume').addEventListener('click', async () => {
  const saved = unfinished();
  try { pack = await load(saved.id); } catch (e) {
    console.error(e);
    return renderHome('The cases didn’t load. Check your connection and try again.');
  }
  game = { ...saved, name: myName() }; // the lobby shows the name, so go by what it says
  history.pushState({ game }, '', BASE);
  allPacks();
  renderCase();
});

async function start(id, versus) {
  try { pack = await load(id); } catch (e) {
    console.error(e);
    return renderHome('The cases didn’t load. Check your connection and try again.');
  }
  game = { id, name: myName(), order: docket(), step: 0, letters: [], moves: [], words: {}, versus };
  history.pushState({ game }, '', BASE);
  allPacks(); // so the next docket is ready to offer at the end
  renderCase();
}

/* ── lobby ── */

function renderHome(problem = '') {
  $('problem').textContent = problem;
  $('start').elements.judge.value = myName();
  $('start').querySelector('button').disabled = false;
  const left = unfinished();
  $('intro').hidden = Boolean(left) || !newHere(); // someone coming back knows how it goes
  $('carry-on').hidden = true;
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
    const middle = left && packs.find(p => p.id === left.id);
    if (!middle) return;
    $('where').textContent = `${middle.title}, ${left.step < PAIRS ? 'morning' : 'afternoon'}, case ${left.step % PAIRS + 1} of ${PAIRS}`;
    $('carry-on').hidden = false;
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
  f: { name: 'Stick to your rule', stamp: 'Rule kept', done: 'Your rule stands.' },
  e: { name: 'Make an exception', stamp: 'Exception made', done: 'Your rule now has an exception.' },
  x: { name: 'Write an exception', stamp: 'Exception made', done: 'Your rule now has an exception.' },
  o: { name: 'Throw your rule out', stamp: 'Rule thrown out', done: 'Your rule is gone.' },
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

function renderCase({ settled = false, still = settled } = {}) {
  const i = game.order[game.step], pair = pack.pairs[i], morning = game.step < PAIRS;
  const side = morning ? pair.first : pair.later;
  const sheet = `<div class="line"><span>${esc(pack.title)}</span><span>${morning ? 'Morning' : 'Afternoon'}, case ${game.step % PAIRS + 1} of ${PAIRS}</span></div>
    <div class="progress" aria-hidden="true">${Array.from({ length: 2 * PAIRS }, (_, n) => `<i class="${n < game.step ? 'done' : n === game.step ? 'now' : ''}"></i>`).join('')}</div>
    ${game.step === PAIRS ? '<p class="aside">Lunch is over. From here on, your own reasons get used against you.</p>' : ''}
    <h1 tabindex="-1">${esc(side.name)}</h1>
    <p class="facts">${esc(side.text)}</p>`;
  $('bench').innerHTML = (morning ? firstCase(pair, i, sheet) : laterCase(pair, i, sheet, still)) + sendCase() + report();
  show('bench');
  if (settled) return $('next').focus();
  if (still) return $('bench').querySelector('[data-move]').focus({ preventScroll: true });
  scrollTo(0, 0);
  $('bench').querySelector('h1').focus({ preventScroll: true });
}

function firstCase(pair, i, sheet) {
  const letter = game.letters[i];
  if (!letter) {
    return `<article class="paper docket fresh">${sheet}
      <p class="ask">Your ruling</p>
      <div class="sides">${['A', 'B'].map(r => `<button class="box" data-ruling="${r}" aria-pressed="false"><b>${esc(pair.first[r])}</b></button>`).join('')}</div>
      <div id="reasons" aria-live="polite"></div>
    </article>`;
  }
  const { held, ruled } = quote(pair, letter, game.words[i]);
  return `<article class="paper docket">${sheet}
    <div class="slip" id="outcome">
      <p class="ask">Your rule</p>
      <p class="held">“${esc(held)}”</p>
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
    .map(r => `<button class="box" data-letter="${r.letter}"><b>${esc(r.text)}</b></button>`).join('')}
    <button class="box" data-write="rule"><b>Something else</b><span>Write your own reason.</span></button>`;
}

// The box that was tapped turns into a line to write on.
function writeOwn(button) {
  const rule = button.dataset.write === 'rule', i = game.order[game.step];
  const label = rule ? 'Your reason, in your own words' : `“${esc(quote(pack.pairs[i], game.letters[i], game.words[i]).held.slice(0, -1))}, except…”`;
  button.outerHTML = `<form class="write" data-own="${button.dataset.write}"><label class="field"><span>${label}</span>
    <input name="own" maxlength="${WORDS_LENGTH}" autocomplete="off" required></label>
    <button class="go">${rule ? 'That’s my reason' : 'That’s my exception'}</button></form>`;
  $('bench').querySelector('.write input').focus();
}
$('bench').addEventListener('submit', e => {
  const form = e.target.closest('.write');
  if (!form) return;
  e.preventDefault();
  const i = game.order[game.step], kind = form.dataset.own, input = form.elements.own, text = (kind === 'rule' ? asRule : asException)(input.value);
  if (!text) { input.value = ''; return input.focus(); }
  game.words[i] = { ...game.words[i], [kind]: text };
  if (kind === 'rule') game.letters[i] = $('bench').querySelector('[aria-pressed="true"]').dataset.ruling; // where it points gets settled in the afternoon
  else game.moves[i] = 'x';
  keepPlace();
  renderCase({ settled: true });
});

function laterCase(pair, i, sheet, still) {
  const letter = game.letters[i], move = game.moves[i], own = game.words[i], unsaid = letter in pair.later; // “A” or “B”: a rule of their own that hasn't been asked about this case
  const { name, ruled, held, because, must } = quote(pair, letter, own), done = move && decide(pair, letter, move, own);
  const rule = !done ? esc(held)
    : done.struck ? `<del>${esc(held)}</del>`
    : done.clause ? `${esc(held.slice(0, -1))}<ins>, ${esc(done.clause)}</ins>.` : esc(held);
  const choice = m => {
    const { ruling, clause } = decide(pair, letter, m);
    return `<button class="box" ${m === 'x' ? 'data-write="exception"' : `data-move="${m}"`}><b>${MOVES[m].name}</b><span>${esc(pair.later[ruling])}.${m === 'e' ? ` You add “${esc(clause)}.”` : ''}</span></button>`;
  };
  return `<article class="paper docket ${still ? '' : 'fresh'}">${sheet}</article>
    <section class="exhibit ${still ? '' : 'arriving'}" aria-label="Your own rule">
      <div class="head"><p>This morning, in <button class="recall" aria-expanded="false" aria-controls="earlier"><cite>${esc(name).replace(/\S+$/, '<span>$&</span>')}</cite></button> you said:</p><p class="sticker">Exhibit <b>${'ABCDEF'[game.step - PAIRS]}</b></p>
        <div class="earlier" id="earlier"><p>${esc(pair.first.text)}</p><p class="from">You ruled: ${esc(ruled)}</p></div></div>
      <blockquote class="held">“${rule}”</blockquote>
      <p>${unsaid ? 'You wrote that one, so you tell us what it says here.' : `${because && `${esc(because)} `}By your own rule: <strong>${esc(must)}.</strong>`}</p>
      ${stamp(soOrdered(game.name), ruled)}
    </section>
    <div class="paper">${done
      ? `<div id="outcome"><div class="landing">${stamp(MOVES[move].stamp, pair.later[done.ruling], move)}</div>
          <p>${MOVES[move].done}</p></div>${next()}`
      : unsaid ? `<p class="ask">Your rule says</p>${['A', 'B'].map(r => `<button class="box" data-says="${r}"><b>${esc(pair.later[r])}</b></button>`).join('')}`
      : `<p class="ask">Do you mean it?</p>${[...'fexo'].map(choice).join('')}`}</div>`;
}

function next() {
  const label = { [PAIRS - 1]: 'Break for lunch', [2 * PAIRS - 1]: 'See which judge you are' }[game.step] ?? 'Next case';
  return `<div class="buttons"><button class="go" id="next" aria-describedby="outcome">${label}</button></div>`;
}

// Any case can be sent to a friend: the whole thing as a message, with a link that lets them rule on it.
const sendCase = (label = 'Copy this case for a friend') => `<div class="tools"><button data-send="copy">${label}</button>${navigator.share ? '<button data-send="share">Share it</button>' : ''}<p role="status"></p></div>`;
let sent; // the case on the single page. On the bench it's worked out from the game.
function thisCase() {
  if ($('bench').hidden) return { ...sent, from: pack };
  const pair = game.order[game.step], later = game.step >= PAIRS, letter = game.letters[pair], move = game.moves[pair], q = pack.pairs[pair];
  const ruling = later ? move && decide(q, letter, move).ruling : letter && isOwn(letter) ? (quote(q, letter).ruled === q.first.A ? 'A' : 'B') : letter;
  return { id: game.id, pair, later, ruling, name: game.name, from: pack };
}
document.addEventListener('click', async e => {
  const button = e.target.closest('[data-send]');
  if (!button) return;
  const { from, ...link } = thisCase(), { side } = oneCase(from, link), url = BASE + toCase(link);
  const text = `${side.name}\n\n${side.text}\n\nA: ${side.A}\nB: ${side.B}\n\n${link.ruling ? 'I’ve made my ruling. What’s yours?' : 'How would you rule?'}`;
  if (button.dataset.send === 'share') {
    try { return await navigator.share({ text, url }); } catch (error) { if (error.name === 'AbortError') return; }
  }
  const say = button.parentElement.querySelector('[role=status]');
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    say.textContent = 'Copied. Paste it into a message.';
  } catch { say.textContent = 'Copying is blocked here. Try a screenshot.'; }
});

// Any case can be reported. There's no server, so a report is a message the player sends themselves, or an issue on GitHub.
const report = () => `<details class="report"><summary>Something wrong with this case?</summary>
  <form class="paper"><label class="field"><span>What’s wrong with it?</span>
    <textarea name="problem" rows="3" maxlength="600" placeholder="It’s hard to follow, it doesn’t add up, the exception makes no sense…"></textarea></label>
    <div class="buttons"><button class="go">${navigator.share ? 'Send it' : 'Copy it'}</button><a class="plain" href="${REPO}/issues/new" target="_blank" rel="noopener">Post it on GitHub</a></div>
    <p role="status"></p>
    <p class="from">Send it to whoever showed you this game. The case and your answers go with it. GitHub is public, and you need an account.</p></form></details>`;
function reported(form) {
  const i = game.order[game.step], pair = pack.pairs[i], letter = game.letters[i], move = game.moves[i], side = game.step < PAIRS ? pair.first : pair.later;
  const said = letter && quote(pair, letter), where = `${side.name} (${pack.title}, ${pack.id}${pair.id})`;
  return { title: `Problem with ${where}`, text: [form.elements.problem.value.trim(), where,
    said && `I ruled: ${said.ruled}. ${isOwn(letter) ? 'I wrote my own reason.' : `My reason: “${said.held}”`}`, move && `Then: ${MOVES[move].name.toLowerCase()}.`].filter(Boolean).join('\n\n') };
}
$('bench').addEventListener('submit', async e => {
  const form = e.target.closest('.report form');
  if (!form) return;
  e.preventDefault();
  const { text } = reported(form), say = s => { form.querySelector('[role=status]').textContent = s; };
  if (navigator.share) {
    try { return await navigator.share({ text }); } catch (error) { if (error.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    say('Copied. Paste it into a message to whoever showed you this game.');
  } catch { say('Copying is blocked here. Try GitHub, or send a screenshot.'); }
});
$('bench').addEventListener('click', e => {
  const link = e.target.closest('.report a');
  if (!link) return;
  const { title, text } = reported(link.closest('form'));
  link.href = `${REPO}/issues/new?${new URLSearchParams({ title, body: text })}`;
});

// The exhibit names the earlier case. Hovering over the name brings that case back up, and so does tapping it.
function recall(open) {
  $('bench').querySelector('.recall')?.setAttribute('aria-expanded', open);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') recall(false); });
document.addEventListener('click', e => { if (!e.target.closest('.recall, .earlier')) recall(false); });

$('bench').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.matches('.recall')) return recall(button.getAttribute('aria-expanded') === 'false');
  const { ruling, letter, move, says, write } = button.dataset, i = game.order[game.step];
  if (button.closest('.write, .report, .tools')) return;
  if (ruling) return renderReasons(ruling);
  if (write) return writeOwn(button);
  if (says) {
    game.letters[i] = ownLetter(game.letters[i], says);
    keepPlace();
    return renderCase({ still: true });
  }
  if (letter) game.letters[i] = letter;
  else if (move) game.moves[i] = move;
  else if (++game.step === 2 * PAIRS) {
    const link = { id: game.id, name: game.name, letters: game.letters.join(''), moves: game.moves.join('') };
    history.replaceState({ mine: true, versus: game.versus }, '', toLink(link));
    link.words = game.words;
    file(link, true);
    keepGame(null);
    return renderConstitution(pack, link, true, fromLink(game.versus ?? ''));
  }
  keepPlace();
  if (!letter && !move) turnPage();
  renderCase({ settled: Boolean(letter || move) });
});

/* ── one case from a friend ── */

// They rule before they see what the friend said. mine is their ruling, kept in the history entry for a reload.
function renderSingle(from, link, mine) {
  const { side, theirs, reason } = oneCase(from, link), name = cleanName(link.name), who = name ? `Judge ${name}` : 'Your friend';
  pack = from;
  sent = { ...link, ruling: mine, name: myName() };
  const verdict = !theirs ? '' : `<p>${esc(who)} ruled ${theirs === mine ? 'the same way' : `the other way: <b>${esc(side[theirs])}</b>`}.${reason ? ' The reason:' : ''}</p>${reason ? `<p class="held">“${esc(reason)}”</p>` : ''}`;
  $('single').innerHTML = `<article class="paper docket"><div class="line"><span>${esc(from.title)}</span><span>One case</span></div>
      ${theirs && !mine ? `<p class="aside">${esc(who)} has ruled on this one. You go first.</p>` : ''}
      <h1 tabindex="-1">${esc(side.name)}</h1>
      <p class="facts">${esc(side.text)}</p>
      ${mine ? `<div class="slip" id="verdict" tabindex="-1"><div class="landing">${stamp(soOrdered(myName()), side[mine])}</div>${verdict}</div>`
        : `<p class="ask">Your ruling</p><div class="sides">${['A', 'B'].map(r => `<button class="box" data-rule="${r}"><b>${esc(side[r])}</b></button>`).join('')}</div>`}
    </article>
    ${mine ? `${sendCase('Copy it with your ruling')}
    <section class="paper more"><p><b>In the Matter of Knees</b> is a game about petty disputes. You’re the judge. This is one of twelve cases in the “${esc(from.title)}” docket. Rule on them all, and you find out what kind of judge you are.</p>
      <button class="go" id="play-on">Start judging</button></section>` : ''}`;
  show('single');
  if (mine) return $('verdict').focus({ preventScroll: true });
  scrollTo(0, 0);
  $('single').querySelector('h1').focus({ preventScroll: true });
}
$('single').addEventListener('click', e => {
  const mine = e.target.closest('[data-rule]')?.dataset.rule, link = fromCase(location.hash);
  if (e.target.closest('#play-on')) return start(link.id);
  if (!mine) return;
  history.replaceState({ mine }, '');
  renderSingle(pack, link, mine);
});

/* ── constitution ── */

// All fifteen archetypes, with this judge's stamped.
function map({ row, column }, { f, e, o, hearts, own }, title) {
  const short = name => esc(name.replace('The ', '')).replace(/(Institution|Revolution)/, '$1&shy;'); // where to break on a narrow phone
  const cell = (name, here) => `<td ${here ? 'aria-current="true"' : ''}><a href="archetypes.html#${slug(name)}">${sprite(name)}<span class="${here ? 'stamp' : ''}">${short(name)}</span></a></td>`;
  return `<section class="paper map">
    <h2>${esc(title)}</h2>
    <p>Six rules: ${f} kept, ${e} given an exception, ${o} thrown out.<br>Six reasons: ${PAIRS - hearts - own} by the book, ${hearts} from the heart${own ? `, ${own} not on the list` : ''}.</p>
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
  if (!others.length) return '<h2>Cross-examination</h2><p>This is the only docket on your record. Hear another, and we’ll check whether you still believe the same things.</p>';

  const found = crossExamine(here, others).sort((x, y) => x.same - y.same), n = found.length, matched = found.filter(f => f.same).length;
  const verdict = !n ? 'None of the same questions came up, so there’s nothing to argue about yet.'
    : n === 1 ? `One question came up again, and you gave ${matched ? 'the same answer' : 'a different answer'}.`
    : matched === n ? `${n} questions came up again, and you gave the same answers. Nothing further.`
    : `${n} questions came up again. Your answers matched on ${matched || 'none'} of them.`;
  const all = [here, ...others].sort((x, y) => (x.id < y.id ? -1 : 1));
  const sum = total(all), rulings = sum.f + sum.e + sum.o;
  const row = (label, { name }) => `<div><dt>${label}</dt><dd>${esc(name)}${sprite(name)}</dd></div>`;
  return `<h2>Cross-examination</h2>
    <p>This compares <cite>${esc(here.pack.title)}</cite> with the rest of your record. ${verdict}</p>
    ${n ? `<ul>${found.map(({ asks, same, quotes: [now, before] }) => `<li><h3>${esc(asks)}</h3>
      ${[before, now].map(q => `<p class="from">${esc(packs.find(p => p.id === q.id).title)}: ${q.says}</p><p class="held">“${esc(q.text)}”</p>`).join('')}
      <p class="stamp ${same ? '' : 'o'}">${same ? 'Consistent' : 'Contradiction'}</p></li>`).join('')}</ul>` : ''}
    <h3>Your record</h3>
    <dl>${all.map(d => row(esc(d.pack.title), constitution(d.pack, d.letters, d.moves).judge)).join('')}${row(all.length === 2 ? 'Both together' : `All ${all.length} together`, together(all))}</dl>
    <p class="from">${all.length === 2 ? 'Both' : `All ${all.length}`} together counts every ruling, so it may not be the judge you got most often. Of ${rulings} rules, you kept ${sum.f}, made exceptions to ${sum.e} and threw out ${sum.o}. Of ${rulings} reasons, ${rulings - sum.hearts - sum.own} went by the book${sum.own ? `, ${sum.hearts} came from the heart and ${sum.own} ${sum.own === 1 ? 'wasn’t' : 'weren’t'} on the list` : ` and ${sum.hearts} came from the heart`}.</p>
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
  const DID = { f: `Then a second case put that rule to the test, and ${they} stuck to it.`, e: `Then a second case put that rule to the test, and ${they} added the last part.`, x: `Then a second case put that rule to the test, and ${they} made an exception of their own.`, o: `Then a second case put that rule to the test, and ${they} threw it out.` };
  const BRIEFLY = { f: 'Tested later, and kept.', e: 'Tested later, and the last part was added.', x: 'Tested later, and given an exception of their own.', o: 'Tested later, and thrown out.' };
  const ruling = (i, did) => {
    const letter = link.letters[i], move = link.moves[i], { name: called, ruled, held } = quote(from.pairs[i], letter);
    const clause = move === 'e' && decide(from.pairs[i], letter, move).clause, rule = esc(clause ? held.slice(0, -1) : held); // the link doesn't have anything they wrote themselves
    return `<h3>${esc(called)}</h3><p>${esc(from.pairs[i].first.text)}</p>
      <p class="sided">${esc(who)} ruled: <b>${esc(ruled)}.</b> ${isOwn(letter) ? 'The reason was their own.' : 'The reason:'}</p>
      ${isOwn(letter) ? '' : `<p class="held">“${move === 'o' ? `<del>${rule}</del>` : rule}${clause ? `<ins>, ${esc(clause)}.</ins>` : ''}”</p>`}<p class="from">${esc(did[move])}</p>`;
  };
  const shown = ['e', 'f', 'o'].map(m => [...link.moves].findIndex((move, i) => move === m && !isOwn(link.letters[i]))).find(i => i >= 0) ?? 0; // a rule with an exception shows the most
  const heard = latest(myName()).get(link.id); // they've been through this docket too, so there's nothing to give away
  $('constitution').innerHTML = `${plate(judge, `${who} is`, 'h1')}
    ${heard ? versus(from, heard, link) : ''}
    <form class="paper notice" id="challenge">
      ${heard ? '<p>You’ve heard this docket. Would you rule the same way twice?</p>'
        : `<p><b>In the Matter of Knees</b> is a game about petty disputes. You’re the judge.</p>${$('example').outerHTML.replace(' id="example"', '')}
      <p>How would you rule?</p>`}
      <button class="go">Start judging</button></form>
    <section class="paper about"><h2>What that means</h2><div class="meaning">${meaning(judge.name)}</div>
      <p><a href="archetypes.html">Meet all fifteen judges</a></p></section>
    <section class="paper sample"><h2>How ${esc(they)} got there</h2>
      ${ruling(shown, DID)}
      <details><summary>See the other five cases.${heard ? '' : ' (They’re the first half of this docket, so play first if you want them fresh.)'}</summary>
        ${[...Array(PAIRS).keys()].filter(i => i !== shown).map(i => ruling(i, BRIEFLY)).join('')}</details></section>
    ${map(judge, tally, name ? `Where Judge ${name} landed` : 'Where this judge landed')}
    <div class="after">
      <div class="buttons"><button class="go" form="challenge">Start judging</button></div>
      <p><a href="./">Home</a></p>
    </div>`;
  const field = $('start').querySelector('.field').cloneNode(true);
  field.querySelector('input').value = myName();
  $('challenge').querySelector('.go').before(field);
  $('challenge').onsubmit = e => { e.preventDefault(); start(link.id, toLink(link)); };
}

async function ownResult(from, link, rival) {
  const { articles, struck, judge, tally } = constitution(from, link.letters, link.moves, link.words), name = cleanName(link.name);
  const title = name ? `The constitution of Judge ${name}` : 'Your constitution';
  const source = a => `<p class="from">${esc(a.first)}. ${a.struck ? 'Thrown out' : a.clause ? 'Given an exception' : 'Kept'} in ${esc(a.later)}.</p>`;
  const packs = await allPacks();
  file(link);
  const met = (await been(link.name)).size, following = upNext(link, packs), heard = latest(link.name).size;
  const onward = packs.length < 2 ? 'Play again' : heard < packs.length ? `Next docket: ${esc(following.title)}` : `Hear ${esc(following.title)} again`;
  const friend = rival?.id === link.id && rival, done = packs.length > 1 && heard >= packs.length;
  const finale = '<a class="go finale" href="rulings.html">See your final verdict</a>';

  $('constitution').innerHTML = `
    <article class="paper constitution">
      <h1 tabindex="-1">${esc(title)}</h1>
      ${articles.length ? '<p class="lead">These are the rules you still believed at five o’clock.</p>' : ''}
      ${articles.length
        ? `<ol>${articles.map((a, n) => `<li><p class="article">Article ${n + 1}</p><p class="held">${esc(a.text)}</p>${source(a)}</li>`).join('')}</ol>`
        : '<p class="none">No rule survived the afternoon.</p>'}
      ${struck.length ? `<h2>Thrown out</h2><ol class="gone">${struck.map(a => `<li><p class="held"><del>${esc(a.text)}</del></p>${source(a)}</li>`).join('')}</ol>` : ''}
    </article>
    ${plate(judge, name ? `Judge ${name} is` : 'You are')}
    <div class="sharing"><div class="buttons">${navigator.share ? '<button class="go" id="share">Share</button>' : ''}<button class="${navigator.share ? 'plain' : 'go'}" id="copy">Copy link</button></div>
      <p role="status" id="said"></p>
      <p>${friend ? `Send yours back to ${friend.name ? `Judge ${esc(cleanName(friend.name))}` : 'the other judge'}, and they’ll see how you compare too.` : 'Send it to a friend. If they play from your link, they’ll see where the two of you split.'}</p></div>
    ${friend ? versus(from, link, friend) : ''}
    <div class="onward">${done ? finale : `<button class="plain" data-next>${onward}</button>`}</div>
    <section class="paper about"><h2>What that means</h2><div class="meaning">${meaning(judge.name)}</div>
      <p>You’ve been ${met} of the fifteen judges. <a href="archetypes.html">Meet them all</a></p></section>
    ${realLaw(link, from)}
    ${map(judge, tally, name ? `Where Judge ${name} landed` : 'Where you landed')}
    ${packs.length > 1 ? `<section class="paper exam" id="exam" tabindex="-1">${examination(link, packs)}</section>` : ''}
    <div class="after">
      ${packs.length > 1 ? `<p class="heard" id="so-far">${soFar(heard, packs)}</p>` : ''}
      <div class="buttons">${done ? finale : ''}<button class="${done ? 'plain' : 'go'}" id="next-docket" data-next>${onward}</button></div>
      <p><a href="rulings.html">All your rulings</a> <a href="./">Home</a></p>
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
    for (const a of $('constitution').querySelectorAll('.finale')) a.remove();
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
