// The portrait hallway. The part after # in the address is the judge being read about, so each one can be linked to.
import { ROWS, COLUMNS } from './core.js';
import { slug, sprite, meaning } from './judges.js';
import { myName, been } from './records.js';

const $ = id => document.getElementById(id);
const NOTES = [
  'Makes a rule and sticks to it, every time.',
  'Keeps the rule unless there’s a very good reason.',
  'Keeps some rules, bends some, and might drop one.',
  'Keeps the rule and adds a clause.',
  'Would sooner drop a rule than be stuck with it.',
];
const all = ROWS.flatMap((row, y) => row.types.map(([name, line], x) => ({ id: slug(name), name, line, x, y })));
const at = (x, y) => all[y * COLUMNS.length + x];

const mine = await been(myName());
if (mine.size) $('board').insertAdjacentHTML('beforeend', `<dt>You’ve been</dt><dd>${mine.size} of 15</dd>`);

$('hall').innerHTML = `<p class="columns">${COLUMNS.map((c, x) => `<span class="c${x}">${c}</span>`).join('')}</p>
  ${ROWS.map((row, y) => `<h2>${row.label}</h2><p>${NOTES[y]}</p>
    <ul>${COLUMNS.map((_, x) => { const { id, name } = at(x, y); return `<li><a class="frame" href="#${id}"><span class="canvas c${x}">${sprite(name)}</span><b>${name}</b>${mine.has(name) ? '<span class="mine">You</span>' : ''}</a></li>`; }).join('')}</ul>`).join('')}`;

const step = (judge, by) => all[(all.indexOf(judge) + by + all.length) % all.length];

function open() {
  const judge = all.find(j => j.id === location.hash.slice(1));
  $('file').hidden = !judge;
  document.title = `${judge ? judge.name : 'Meet the judges'} | In the Matter of Knees`;
  $('hall').querySelector('[aria-current]')?.removeAttribute('aria-current');
  if (!judge) return;
  $('hall').querySelector(`[href="#${judge.id}"]`).setAttribute('aria-current', 'true');
  // Straight across the map: whoever does the opposite with a rule, for the opposite reason. The middle has no opposite.
  const { name, line, x, y } = judge, rival = at(COLUMNS.length - 1 - x, ROWS.length - 1 - y), before = step(judge, -1), after = step(judge, 1);
  $('file').innerHTML = `<div class="canvas c${x}">${sprite(name, true)}</div>
    <h2 id="who" tabindex="-1">${name}</h2>
    <p class="from">${ROWS[y].label}. ${COLUMNS[x]}.${mine.has(name) ? ' You’ve been this one.' : ''}</p>
    <p class="held">${line}</p>
    <div class="meaning">${meaning(name)}</div>
    ${rival === judge ? '' : `<p class="rival"><a href="#${rival.id}">${sprite(rival.name)}<span>Argues with <b>${rival.name}</b></span></a></p>`}
    <nav aria-label="Other judges"><a href="#${before.id}">←&nbsp;${before.name}</a><a href="#${after.id}">${after.name}&nbsp;→</a></nav>`;
  $('file').scrollIntoView();
  $('who').focus({ preventScroll: true });
}
addEventListener('hashchange', open);
open();
