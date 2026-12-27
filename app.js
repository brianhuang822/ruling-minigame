import { PAIRS, LETTERS, findPacks, problems, docket, quote, decide, constitution, toLink, fromLink } from './core.js';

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

/* ── where we are ── */

// The game in progress lives in the browser's history entry, so a reload or the Back button picks it up again.
// { id, order, step, letters, moves }: letters and moves are arrays in pair order.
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
  game = { id, order: docket(), step: 0, letters: [], moves: [] };
  history.pushState({ game }, '', BASE);
  renderCase();
}

/* ── lobby ── */

function renderHome(problem = '') {
  $('problem').textContent = problem;
  $('packs').querySelector('button').disabled = false;
  show('home');
  scrollTo(0, 0);
  findPacks(load).then(packs => {
    if (packs.length > 1) $('packs').innerHTML = packs.map(p => `<button class="go" data-pack="${p.id}">Hear docket ${p.id.toUpperCase()}</button>`).join('');
  });
}

/* ── cases ── */

const stamp = (top, ruling, kind = '') => `<p class="stamp ${kind}"><small>${esc(top)}</small>${esc(ruling)}</p>`;
const MOVES = {
  f: { name: 'Follow it', effect: 'Your rule stands.', stamp: 'Rule followed' },
  e: { name: 'Make an exception', effect: 'Your rule gains an “except…” clause.', stamp: 'Exception made' },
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
      <p class="by">You, J.</p>
      <div class="landing">${stamp('So ordered', ruled)}</div>
    </div>
    ${next()}
  </article>`;
}

function renderReasons(ruling) {
  const pair = pack.pairs[game.order[game.step]];
  for (const b of $('bench').querySelectorAll('[data-ruling]')) b.setAttribute('aria-pressed', b.dataset.ruling === ruling);
  $('reasons').innerHTML = `<p class="ask">Your reason</p>${pair.rules.map((rule, k) => (rule.after === ruling
    ? `<button class="box" data-letter="${LETTERS[k]}"><b>${esc(rule.text)}</b></button>` : '')).join('')}`;
}

function laterCase(pair, letter, move, sheet, settled) {
  const { name, ruled, held, must } = quote(pair, letter), done = move && decide(pair, letter, move);
  const rule = !done ? esc(held)
    : done.struck ? `<del>${esc(held)}</del>`
    : done.clause ? `${esc(held.slice(0, -1))}<ins>, ${esc(done.clause)}</ins>.` : esc(held);
  const choice = m => `<button class="box" data-move="${m}"><b>${MOVES[m].name}</b><span>${esc(pair.later[decide(pair, letter, m).ruling])}. ${MOVES[m].effect}</span></button>`;
  return `<article class="paper docket">${sheet}</article>
    <section class="exhibit ${settled ? '' : 'arriving'}" aria-label="Counsel’s exhibit">
      <div class="head"><p>Counsel: In <cite>${esc(name)}</cite> you held:</p><p class="sticker">Exhibit <b>${'ABCDEF'[game.step - PAIRS]}</b></p></div>
      <blockquote class="held">“${rule}”</blockquote>
      <p>So you must rule <strong>${esc(must)}.</strong></p>
      ${stamp('So ordered', ruled)}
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
    const link = { id: game.id, letters: game.letters.join(''), moves: game.moves.join('') };
    history.replaceState({ mine: true }, '', toLink(link));
    return renderConstitution(pack, link, true);
  }
  history.replaceState({ game }, '');
  renderCase({ settled: Boolean(letter || move) });
});

/* ── constitution ── */

function renderConstitution(from, { id, letters, moves }, mine) {
  const { articles, struck, judge } = constitution(from, letters, moves);
  const source = a => `<p class="from">${esc(a.first)}. ${a.struck ? 'Overturned' : a.clause ? 'Amended' : 'Followed'} in ${esc(a.later)}.</p>`;
  $('constitution').innerHTML = `
    <article class="paper constitution">
      <h1 tabindex="-1">${mine ? 'Your constitution' : 'Another judge’s constitution'}</h1>
      ${articles.length
        ? `<ol>${articles.map((a, n) => `<li><p class="article">Article ${n + 1}</p><p class="held">${esc(a.text)}</p>${source(a)}</li>`).join('')}</ol>`
        : '<p class="none">No rule survived the afternoon.</p>'}
      ${struck.length ? `<h2>Struck out</h2><ol class="gone">${struck.map(a => `<li><p class="held"><del>${esc(a.text)}</del></p>${source(a)}</li>`).join('')}</ol>` : ''}
    </article>
    <section class="plate"><p>${mine ? 'You are' : 'This judge is'}</p><h2>${esc(judge.name)}</h2><p>${esc(judge.line)}</p></section>
    <div class="after">
      <div class="buttons">
        ${mine ? `<button class="go" id="copy">Copy link</button><button class="plain" id="share" ${navigator.share ? '' : 'hidden'}>Share</button>` : ''}
        <button class="${mine ? 'plain' : 'go'}" id="again">${mine ? 'Take the bench again' : 'Take the bench'}</button>
      </div>
      <p role="status" id="said"></p>
    </div>`;
  if (mine) {
    const url = BASE + toLink({ id, letters, moves });
    $('copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url);
        $('said').textContent = 'Link copied';
      } catch { $('said').textContent = 'Copying is blocked here. The link is in your address bar.'; }
    };
    $('share').onclick = () => navigator.share({ title: document.title, text: `I’m ${judge.name}. ${judge.line}`, url })
      .catch(e => { if (e.name !== 'AbortError') $('copy').click(); });
  }
  $('again').onclick = async () => {
    if (!mine || (await findPacks(load)).length < 2) return start(id);
    history.pushState(null, '', BASE); // more than one pack: back to the lobby to choose
    renderHome();
  };
  show('constitution');
  scrollTo(0, 0);
  $('constitution').querySelector('h1').focus({ preventScroll: true });
}

$('packs').addEventListener('click', e => { if (e.target.dataset.pack) start(e.target.dataset.pack); });
addEventListener('popstate', route); // Back, Forward, and a link pasted into this tab
route();
