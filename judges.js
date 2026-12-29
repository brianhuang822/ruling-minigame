// The fifteen archetypes as characters: what each one means and what it looks like.
// Names, taglines and the rules for landing on one are in core.js.

export const slug = name => name.toLowerCase().replace(/^the /, '').replace(/ /g, '-');

// looks describes sprites/<slug>.png, which holds two 32 × 32 frames: eyes open, then shut.
export const JUDGES = {
  'bylaw-officer': {
    looks: 'A hedgehog in an officer’s cap, pulling out a tape measure',
    means: 'Cares about who owns it, who signed it and what was agreed, and applies that the same way every time. Friends, family and long weekends get no special treatment. You always know where you stand, which is exactly one metre from the property line.',
    best: 'Treats everybody the same.',
    blind: 'Would ticket an ambulance.',
  },
  textualist: {
    looks: 'An owl with very wide eyes, reading a thick red book',
    means: 'Thinks about the paperwork and the people while making a rule, then never opens the question again. If that’s what the words say, that’s the answer, and it applies to the judge first.',
    best: 'Takes their own medicine without complaint.',
    blind: 'Has won arguments that weren’t worth winning.',
  },
  'true-believer': {
    looks: 'A golden dog holding out a plate of cookies',
    means: 'Puts people’s feelings first, and treats that as a law and not a mood. Kindness isn’t optional here, and neither are the thank-you cards. Nobody has ever talked this judge out of doing the nice thing.',
    best: 'Still kind on the days when it’s hard.',
    blind: 'Can make a hug feel compulsory.',
  },
  bookkeeper: {
    looks: 'A squirrel in a green eyeshade, checking a long receipt',
    means: 'Believes a deal is a deal, and keeps track of all of them. Will let something go when there’s a good reason, but it goes in the ledger. Being owed is fine. Owing is unbearable.',
    best: 'Pays you back, to the cent.',
    blind: 'Remembers the four dollars from 2019.',
  },
  institutionalist: {
    looks: 'A tortoise in a powdered wig, holding a cardboard box',
    means: 'Trusts what has worked before, and changes it only when there’s no other way. Listens to both sides, nods for a long time, and usually leaves things where they were. People lean on this judge more than they admit.',
    best: 'Steady when everyone else is shouting.',
    blind: 'Thinks “we’ve always done it this way” is a reason.',
  },
  'crossing-guard': {
    looks: 'A duck in an orange safety vest, holding up a stop sign',
    means: 'Makes rules to look after people, and holds to them for the same reason. Bends only when keeping the rule would hurt somebody. Warm, firm, and not open to debate while there’s traffic.',
    best: 'Makes everyone feel safe.',
    blind: 'Some people would like to cross by themselves.',
  },
  referee: {
    looks: 'A zebra with a whistle, showing a yellow card',
    means: 'Starts from the rule, then looks at what actually happened. Some calls go by the letter, some get an exception, and now and then one gets reversed. Cares more about a fair game than a popular one.',
    best: 'Decides while others are still discussing it.',
    blind: 'Brings the whistle to dinner.',
  },
  'reasonable-person': {
    looks: 'A sasquatch in a red tie, waving from behind a bush',
    means: 'The law’s favourite imaginary friend: careful, sensible and never in a rush. Courts have been asking what this person would do since at least the 1830s. Keeps some rules, bends some, drops the odd one, and can explain them all.',
    best: 'Right more often than anyone notices.',
    blind: 'Hard to find when you need one.',
  },
  peacemaker: {
    looks: 'A capybara with a dove on its head',
    means: 'Would rather save the friendship than win the argument. Treats the rule as a place to start, then adjusts it until everyone can live with it. Nobody gets everything they wanted, and nobody goes home angry.',
    best: 'Can seat two exes at the same table.',
    blind: 'Sometimes one side is just wrong.',
  },
  'fine-print': {
    looks: 'A fox peering at a contract through a magnifying glass',
    means: 'Respects the rule, reads it twice, and finds the part that doesn’t apply today. The rule stays exactly as written, with a growing list of footnotes. None of it is cheating, technically.',
    best: 'Spots the problem before you sign.',
    blind: 'The footnotes are now longer than the rule.',
  },
  'loophole-architect': {
    looks: 'A beaver in a yellow hard hat, holding a blueprint with a tiny door in it',
    means: 'Hates to throw out a good rule, so builds a door in it instead. There’s always a way to keep the principle and still let this one person through. By the end of the day, the wall is mostly doors.',
    best: 'Finds the answer nobody else thought of.',
    blind: 'An exception for everyone is just a different rule.',
  },
  'soft-touch': {
    looks: 'A very fluffy sheep hugging a big red heart',
    means: 'Has rules, and means them, until somebody looks sad. Then there’s an exception, and it’s a thoughtful one. Everybody’s situation is special here, and most of them have brought a note.',
    best: 'Sees the person before the problem.',
    blind: 'Word gets around.',
  },
  revolutionary: {
    looks: 'A grey cat in a red beret, tearing a document in half',
    means: 'Writes a proper rule, and tears it up when it gives the wrong answer. Would sooner start over than patch a bad law. The next draft is already done, with better headings.',
    best: 'Admits a rule was wrong instead of defending it.',
    blind: 'Nobody can keep up with the memos.',
  },
  weathervane: {
    looks: 'A rooster perched behind a golden weathervane arrow',
    means: 'Takes each case as it comes, and isn’t attached to whatever was decided before. That can look like having no principles, or it can look like listening. It depends on the wind.',
    best: 'Never too proud to change their mind.',
    blind: 'Promises made before lunch.',
  },
  'free-spirit': {
    looks: 'A white rabbit in a flower crown, holding a daisy',
    means: 'Goes by how it feels right now, and feelings move. A rule made at breakfast is a nice memory by dinner. Kind in every direction, just not the same direction twice.',
    best: 'Never holds a grudge.',
    blind: 'Somebody else has to remember the plan.',
  },
};

// The picture. Next to the name it is decoration; on its own at a large size it gets a description.
export function sprite(name, described = false) {
  const id = slug(name);
  return `<span class="sprite" ${described ? `role="img" aria-label="${JUDGES[id].looks}"` : 'aria-hidden="true"'} style="background-image:url(sprites/${id}.png);--wait:-${(id.length * 17) % 50 / 10}s"></span>`;
}

export function meaning(name) {
  const { means, best, blind } = JUDGES[slug(name)];
  return `<p>${means}</p><dl><dt>At their best</dt><dd>${best}</dd><dt>Blind spot</dt><dd>${blind}</dd></dl>`;
}
