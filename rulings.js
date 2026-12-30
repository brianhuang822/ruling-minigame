// Every ruling this judge has made, one docket at a time. It's all read from this browser.
import { PAIRS, findPacks, quote, decide, constitution, convictions, together, total, toLink } from './core.js';
import { slug, sprite } from './judges.js';
import { load, myName, latest } from './records.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const DID = { f: 'You stuck to it', e: 'You made an exception', x: 'You made your own exception', o: 'You threw it out' };

const packs = await findPacks(load), heard = latest(myName()), filed = packs.filter(p => heard.has(p.id)), rest = packs.filter(p => !heard.has(p.id));
$('board').insertAdjacentHTML('afterbegin', `<dt>Hon. ${esc(myName() || 'You')}</dt><dd>${filed.length} of ${packs.length} heard</dd>`);

function answers(pair, letter, move, own) {
  const { ruled, held } = quote(pair, letter, own), { ruling, clause } = decide(pair, letter, move, own), rule = esc(clause ? held.slice(0, -1) : held);
  return `<li><h3>${esc(pair.first.name)}</h3><p>${esc(pair.first.text)}</p><p class="from">You ruled: ${esc(ruled)}</p>
    <p class="held">“${move === 'o' ? `<del>${rule}</del>` : rule}${clause ? `<ins>, ${esc(clause)}.</ins>` : ''}”</p>
    <h3>${esc(pair.later.name)}</h3><p>${esc(pair.later.text)}</p><p class="from">${DID[move]}: ${esc(pair.later[ruling])}</p></li>`;
}

function hearing(pack) {
  const link = heard.get(pack.id), { judge } = constitution(pack, link.letters, link.moves);
  return `<details class="paper hearing">
    <summary>${sprite(judge.name)}<h2>${esc(pack.title)}<small class="from">${esc(judge.name)}</small></h2></summary>
    <ol>${pack.pairs.map((pair, i) => answers(pair, link.letters[i], link.moves[i], link.words?.[i])).join('')}</ol>
    <a href="./${esc(toLink(link))}">See the full result</a>
  </details>`;
}

// The end of the game: every docket heard, one judge for the lot, and what they turned out to believe.
function verdict() {
  const all = filed.map(pack => ({ ...heard.get(pack.id), pack })), judge = together(all), { f, e, o } = total(all), name = myName();
  const asked = convictions(all), both = asked.filter(q => q.yes.length && q.no.length);
  const [worst] = [...both].sort((x, y) => Math.min(y.yes.length, y.no.length) - Math.min(x.yes.length, x.no.length));
  const answer = ({ yes, no }) => (yes.length && no.length ? `Yes ${yes.length}, no ${no.length}` : `${yes.length ? 'Yes' : 'No'}${yes.length + no.length > 1 ? ', every time' : ''}`);
  const said = (says, rule) => `<p class="from">${esc(packs.find(p => p.id === rule.id).title)}: ${says}</p><p class="held">“${esc(rule.text)}”</p>`;
  return `<section class="plate"><div class="canvas c${judge.column}">${sprite(judge.name, true)}</div>
      <p>After all ${packs.length} dockets, ${name ? `Judge ${esc(name)} is` : 'you are'}</p><h2>${esc(judge.name)}</h2><p>${esc(judge.line)}</p></section>
    <div class="sharing"><div class="buttons"><button class="go" id="tell">${navigator.share ? 'Share' : 'Copy it for a friend'}</button></div><p role="status" id="told"></p></div>
    <section class="paper exam beliefs"><h2>What you believe</h2>
      <p>You ruled on ${packs.length * PAIRS * 2} cases. Of your ${f + e + o} rules, you kept ${f}, made exceptions to ${e} and threw out ${o}. The same questions kept coming up${both.length ? `. You gave both answers to ${both.length} of these ${asked.length}` : ', and you never changed your answer. Nobody does that'}.</p>
      <dl>${asked.map(q => `<div><dt>${esc(q.asks)}</dt><dd>${answer(q)}</dd></div>`).join('')}</dl>
      ${worst ? `<h3>Your worst one: ${esc(worst.asks)}</h3>${said('yes', worst.yes[0])}${said('no', worst.no.at(-1))}<p class="stamp o">Contradiction</p>` : ''}
    </section>`;
}
const done = packs.length > 1 && !rest.length;
if (done) {
  $('verdict').innerHTML = verdict();
  $('tell').addEventListener('click', async () => {
    const judge = together(filed.map(pack => ({ ...heard.get(pack.id), pack })));
    const text = `I’ve ruled on ${packs.length * PAIRS * 2} petty disputes, and I’m ${judge.name}. ${judge.line} How would you rule?`, url = new URL(`archetypes.html#${slug(judge.name)}`, location.href).href;
    if (navigator.share) try { return await navigator.share({ text, url }); } catch (error) { if (error.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); $('told').textContent = 'Copied. Paste it into a message.'; } catch { $('told').textContent = 'Copying is blocked here. Try a screenshot.'; }
  });
}

$('record').innerHTML = `${filed.map(hearing).join('')}
  <div class="paper unheard">${filed.length ? '' : '<p>There’s nothing on file yet. Hear a docket, and every ruling in it is kept here, in this browser.</p>'}
    ${rest.length ? `<h2>Still to be heard</h2><p>${rest.map(p => esc(p.title)).join(', ')}.</p>` : '<p>You’ve heard every docket there is.</p>'}</div>`;
