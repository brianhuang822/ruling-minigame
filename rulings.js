// Every ruling this judge has made, one docket at a time. It's all read from this browser.
import { findPacks, quote, decide, constitution, toLink } from './core.js';
import { sprite } from './judges.js';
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

$('record').innerHTML = `${filed.map(hearing).join('')}
  <div class="paper unheard">${filed.length ? '' : '<p>There’s nothing on file yet. Hear a docket, and every ruling in it is kept here, in this browser.</p>'}
    ${rest.length ? `<h2>Still to be heard</h2><p>${rest.map(p => esc(p.title)).join(', ')}.</p>` : '<p>You’ve heard every docket there is.</p>'}</div>`;
