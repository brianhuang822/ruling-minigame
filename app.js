import { PAIRS, ROWS, COLUMNS, findPacks, problems, docket, reasons, quote, decide, constitution, crossExamine, together, precedents, cleanName, toLink, fromLink } from './core.js';
import { slug, sprite, meaning } from './judges.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BASE = location.origin + location.pathname;

/* ── packs ── */

const loading = new Map();
function load(id) {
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

// Every pack there is, looked up once.
let known;
const allPacks = () => known ??= findPacks(load).then(packs => { if (!packs.length) known = null; return packs; });

/* ── the judge's name ── */

// Kept in this browser for next time. It leaves the browser only inside a link the player shares.
const KEY = 'matter-of-knees-name';
let myName = '';
try { myName = cleanName(localStorage.getItem(KEY)); } catch { /* storage blocked: the name lasts until the page closes */ }
function showName() {
  $('hon').textContent = `Hon. ${myName || 'You'}`;
}
document.addEventListener('input', e => {
  if (e.target.name !== 'judge') return;
  myName = cleanName(e.target.value);
  showName();
  try { localStorage.setItem(KEY, myName); } catch { /* as above */ }
});

/* ── the record ── */

// Every docket this browser has heard to the end, newest last, so a judge can be cross-examined across them.
// It is stored as links and never leaves the browser. Phones get passed around, so only dockets under one name are compared.
const RECORD = 'matter-of-knees-record';
const sameJudge = (a, b) => a.name.toLowerCase() === b.name.toLowerCase();
let record = [];
function readRecord() {
  try { record = JSON.parse(localStorage.getItem(RECORD) ?? '[]').map(fromLink).filter(Boolean); } catch { /* blocked or damaged: use what this page knows */ }
  return record;
}
function saveRecord(links) {
  record = links.slice(-100);
  try { localStorage.setItem(RECORD, JSON.stringify(record.map(toLink))); } catch { /* as above */ }
}
// A docket heard again replaces the last hearing. Just looking at an old result doesn't.
function file(link, heard) {
  const others = readRecord().filter(r => r.id !== link.id || !sameJudge(r, link));
  if (heard || others.length === record.length) saveRecord([...others, link]);
}

/* ── where we are ── */

// The game in progress lives in the browser's history entry, so a reload or the Back button picks it up again.
// { id, name, order, step, letters, moves }: letters and moves are arrays in pair order.
let game, pack;

function show(id) {
  for (const s of ['home', 'bench', 'constitution']) $(s).hidden = s !== id;
}

async function route() {
  const link = fromLink(location.hash), state = history.state ?? {};
  try {
    if (link) return renderConstitution(await load(link.id), link, state.mine);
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

async function start(id) {
  try { pack = await load(id); } catch (e) {
    console.error(e);
    return renderHome('The cases didn’t load. Check your connection and try again.');
  }
  game = { id, name: myName, order: docket(), step: 0, letters: [], moves: [] };
  history.pushState({ game }, '', BASE);
  allPacks(); // so the next docket is ready to offer at the end
  renderCase();
}

/* ── lobby ── */

function renderHome(problem = '') {
  $('problem').textContent = problem;
  $('start').elements.judge.value = myName;
  $('start').querySelector('button').disabled = false;
  showName();
  show('home');
  scrollTo(0, 0);
  allPacks().then(packs => {
    const picked = $('docket').value;
    if (packs.length) $('docket').innerHTML = packs.map(p => `<option value="${p.id}">${p.id.toUpperCase()}: ${esc(p.title)}</option>`).join('');
    if (packs.some(p => p.id === picked)) $('docket').value = picked;
  });
}
$('start').addEventListener('submit', e => {
  e.preventDefault();
  start($('docket').value);
});

/* ── cases ── */

const soOrdered = name => (name ? `So ordered by Judge ${name}` : 'So ordered');
const stamp = (top, ruling, kind = '') => `<p class="stamp ${kind}"><small>${esc(top)}</small>${esc(ruling)}</p>`;
const MOVES = {
  f: { name: 'Follow it', effect: 'Your rule stands.', stamp: 'Rule followed' },
  e: { name: 'Make an exception', effect: 'Your rule gains an exception.', stamp: 'Exception made' },
  o: { name: 'Overturn it', effect: 'Your rule is struck out.', stamp: 'Rule overturned' },
};

function renderCase({ settled = false } = {}) {
  const i = game.order[game.step], pair = pack.pairs[i], morning = game.step < PAIRS;
  const side = morning ? pair.first : pair.later;
  const sheet = `<div class="line"><span>${morning ? 'Morning' : 'Afternoon'} docket</span><span>Case ${game.step % PAIRS + 1} of ${PAIRS}</span></div>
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
    return `<article class="paper docket">${sheet}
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
  const choice = m => `<button class="box" data-move="${m}"><b>${MOVES[m].name}</b><span>${esc(pair.later[decide(pair, letter, m).ruling])}. ${MOVES[m].effect}</span></button>`;
  return `<article class="paper docket">${sheet}</article>
    <section class="exhibit ${settled ? '' : 'arriving'}" aria-label="Counsel’s exhibit">
      <div class="head"><p>Counsel: In <cite>${esc(name)}</cite> you held:</p><p class="sticker">Exhibit <b>${'ABCDEF'[game.step - PAIRS]}</b></p></div>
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

$('bench').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  const { ruling, letter, move } = button.dataset, i = game.order[game.step];
  if (ruling) return renderReasons(ruling);
  if (letter) game.letters[i] = letter;
  else if (move) game.moves[i] = move;
  else if (++game.step === 2 * PAIRS) {
    const link = { id: game.id, name: game.name, letters: game.letters.join(''), moves: game.moves.join('') };
    history.replaceState({ mine: true }, '', toLink(link));
    file(link, true);
    return renderConstitution(pack, link, true);
  }
  history.replaceState({ game }, '');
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

// This docket against everything else on the judge's record.
function examination(link, packs) {
  const dockets = record.filter(r => sameJudge(r, link) && packs.some(p => p.id === r.id)).map(r => ({ ...r, pack: packs.find(p => p.id === r.id) }));
  const here = { ...link, pack: packs.find(p => p.id === link.id) }, others = dockets.filter(d => d.id !== link.id).reverse();
  if (!others.length) return '<h2>Cross-examination</h2><p>This is the only docket on your record. Hear another, and counsel will check whether you still believe the same things.</p>';

  const found = crossExamine(here, others).sort((x, y) => x.same - y.same), n = found.length, matched = found.filter(f => f.same).length;
  const verdict = !n ? 'None of the same questions came up, so there’s nothing to argue about yet.'
    : n === 1 ? `One question came up again, and you gave ${matched ? 'the same answer' : 'a different answer'}.`
    : matched === n ? `${n} questions came up again, and you gave the same answers. Nothing further.`
    : `${n} questions came up again. Your answers matched on ${matched || 'none'} of them.`;
  const all = [here, ...others].sort((x, y) => (x.id < y.id ? -1 : 1));
  const row = (label, { name }) => `<div><dt>${label}</dt><dd>${esc(name)}${sprite(name)}</dd></div>`;
  return `<h2>Cross-examination</h2>
    <p>Counsel compared docket ${link.id.toUpperCase()} with the rest of your record. ${verdict}</p>
    ${n ? `<ul>${found.map(({ asks, same, quotes: [now, before] }) => `<li><h3>${esc(asks)}</h3>
      ${[before, now].map(q => `<p class="from">Docket ${q.id.toUpperCase()}: ${q.says}</p><p class="held">“${esc(q.text)}”</p>`).join('')}
      <p class="stamp ${same ? '' : 'o'}">${same ? 'Consistent' : 'Contradiction'}</p></li>`).join('')}</ul>` : ''}
    <h3>Your record</h3>
    <dl>${all.map(d => row(`Docket ${d.id.toUpperCase()}`, constitution(d.pack, d.letters, d.moves).judge)).join('')}${row(all.length === 2 ? 'Both together' : `All ${all.length} together`, together(all))}</dl>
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

async function renderConstitution(from, link, mine) {
  const { articles, struck, judge, tally } = constitution(from, link.letters, link.moves), name = cleanName(link.name);
  const title = name ? `The constitution of Judge ${name}` : mine ? 'Your constitution' : 'Another judge’s constitution';
  const source = a => `<p class="from">${esc(a.first)}. ${a.struck ? 'Overturned' : a.clause ? 'Amended' : 'Followed'} in ${esc(a.later)}.</p>`;
  const packs = mine ? await allPacks() : [];
  if (mine) file(link);
  const following = packs[(packs.findIndex(p => p.id === link.id) + 1) % packs.length];

  $('constitution').innerHTML = `
    <article class="paper constitution">
      <h1 tabindex="-1">${esc(title)}</h1>
      ${articles.length
        ? `<ol>${articles.map((a, n) => `<li><p class="article">Article ${n + 1}</p><p class="held">${esc(a.text)}</p>${source(a)}</li>`).join('')}</ol>`
        : '<p class="none">No rule survived the afternoon.</p>'}
      ${struck.length ? `<h2>Struck out</h2><ol class="gone">${struck.map(a => `<li><p class="held"><del>${esc(a.text)}</del></p>${source(a)}</li>`).join('')}</ol>` : ''}
    </article>
    <section class="plate"><div class="canvas c${judge.column}">${sprite(judge.name, true)}</div><p>${name ? `Judge ${esc(name)} is` : mine ? 'You are' : 'This judge is'}</p><h2>${esc(judge.name)}</h2><p>${esc(judge.line)}</p></section>
    <section class="paper about"><h2>What that means</h2><div class="meaning">${meaning(judge.name)}</div>
      <p><a href="archetypes.html">Meet all fifteen judges</a></p></section>
    ${map(judge, tally, name ? `Where Judge ${name} landed` : mine ? 'Where you landed' : 'Where this judge landed')}
    ${packs.length > 1 ? `<section class="paper exam" id="exam" tabindex="-1">${examination(link, packs)}</section>` : ''}
    <div class="after">
      ${mine
        ? `<div class="buttons"><button class="go" id="copy">Copy link</button><button class="plain" id="share" ${navigator.share ? '' : 'hidden'}>Share</button>
            <button class="plain" id="next-docket">${packs.length > 1 ? `Hear docket ${following.id.toUpperCase()}` : 'Take the bench again'}</button></div>
          <p role="status" id="said"></p>`
        : '<form class="paper notice" id="challenge"><p>Would you rule the same way on these cases?</p><button class="go">Take the bench</button></form>'}
      <a href="./">Back to the lobby</a>
    </div>
    ${mine ? realLaw(link, from) : ''}`;

  if (mine) {
    const url = BASE + toLink(link);
    $('copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url);
        $('said').textContent = 'Link copied';
      } catch { $('said').textContent = 'Copying is blocked here. The link is in your address bar.'; }
    };
    $('share').onclick = () => navigator.share({ title: document.title, text: `I’m ${judge.name}. ${judge.line}`, url })
      .catch(e => { if (e.name !== 'AbortError') $('copy').click(); });
    $('next-docket').onclick = () => start(following?.id ?? link.id);
    $('exam')?.addEventListener('click', e => {
      if (e.target.id !== 'clear') return;
      saveRecord([...readRecord().filter(r => !sameJudge(r, link)), link]);
      $('exam').innerHTML = examination(link, packs);
      $('exam').focus();
    });
  } else {
    const field = $('start').querySelector('.field').cloneNode(true);
    field.querySelector('input').value = myName;
    $('challenge').querySelector('p').after(field);
    $('challenge').onsubmit = e => { e.preventDefault(); start(link.id); };
  }
  show('constitution');
  scrollTo(0, 0);
  $('constitution').querySelector('h1').focus({ preventScroll: true });
}

$('line-up').innerHTML = ['The Bylaw Officer', 'The Institutionalist', 'The Peacemaker', 'The Loophole Architect', 'The Weathervane'].map(name => sprite(name)).join('');
addEventListener('popstate', route); // Back, Forward, and a link pasted into this tab
route();
