// The fifteen archetypes as characters: what each one means and what it looks like.
// Names, taglines and the rules for landing on one are in core.js.

export const slug = name => name.toLowerCase().replace(/^the /, '').replace(/ /g, '-');

// looks describes sprites/<slug>.png, which holds two 32 × 32 frames: eyes open, then shut.
export const JUDGES = {
  'bylaw-officer': {
    looks: 'A hedgehog in an officer’s cap, pulling out a tape measure',
    means: 'Bylaw Officers want to know who owns it and who signed for it. Once that’s settled they apply the rule to everybody, including their own mother. They can tell you how far your shed is from the property line, because they’ve checked.',
    good: 'Doesn’t play favourites.',
    bad: 'Would ticket an ambulance.',
  },
  textualist: {
    looks: 'An owl with very wide eyes, reading a thick red book',
    means: 'A Textualist thinks about both the paperwork and the people when making a rule, and after that the wording is final, even when it’s going to cost them. They’ll read you the sentence again if that helps.',
    good: 'Loses to their own rules without complaining.',
    bad: 'Corrects the birthday card.',
  },
  'true-believer': {
    looks: 'A golden dog holding out a plate of cookies',
    means: 'True Believers pick a rule because of how it makes people feel, and then they follow it all the way down. If somebody’s feelings are at stake the case is already decided, and counsel can save the clever argument for someone else. They also send a card.',
    good: 'Nice to people who have done nothing to earn it.',
    bad: 'Can make a hug feel compulsory.',
  },
  bookkeeper: {
    looks: 'A squirrel in a green eyeshade, checking a long receipt',
    means: 'To a Bookkeeper a deal is a deal, and they remember all of them. They’ll let one go if you have a good reason, but they will write down that they did. They hate owing people even more than being owed.',
    good: 'Pays you back, to the cent.',
    bad: 'Remembers the four dollars from 2019.',
  },
  institutionalist: {
    looks: 'A tortoise in a powdered wig, holding a cardboard box',
    means: 'Institutionalists go with whatever worked last time. They’ll hear both sides, and once or twice they’ll even be talked into a change, but mostly things stay put. It’s useful to have one around when everyone else is panicking.',
    good: 'Has the spare key and knows where it is.',
    bad: 'Thinks “we’ve always done it this way” is a reason.',
  },
  'crossing-guard': {
    looks: 'A duck in an orange safety vest, holding up a stop sign',
    means: 'Crossing Guards make rules so that nobody gets hurt, and that’s also why they rarely bend one. If keeping the rule would upset somebody, they might wave you through. You’ll get across fine, as soon as they turn the sign around.',
    good: 'Notices who got left behind.',
    bad: 'You’re forty-one and they’re holding your hand.',
  },
  referee: {
    looks: 'A zebra with a whistle, showing a yellow card',
    means: 'Referees start with the rule, then ask to see the replay. If the play was stranger than the rule expected, they’ll change the call. Being upset won’t help you much, because they go by who owned it and what was agreed.',
    good: 'Makes the call while everyone else is still discussing it.',
    bad: 'Brings the whistle to dinner.',
  },
  'reasonable-person': {
    looks: 'A sasquatch in a red tie, waving from behind a bush',
    means: 'The law made this person up. When a court needs to know if somebody was careless, it asks what a reasonable person would have done, and it has since at least the 1830s. In practice that means keeping some of your rules and changing the ones that stopped making sense.',
    good: 'Reads the instructions first.',
    bad: 'Takes forty minutes to pick a restaurant.',
  },
  peacemaker: {
    looks: 'A capybara with a dove on its head',
    means: 'Peacemakers will give up an argument to keep a friend. They treat a rule as an opening offer, and adjust it until both sides can live with it. If you’ve ever split a bill and felt good about it afterwards, one of them was at the table.',
    good: 'Can get two exes through a wedding.',
    bad: 'Sometimes one side is just wrong.',
  },
  'fine-print': {
    looks: 'A fox peering at a contract through a magnifying glass',
    means: 'This one likes rules, and has read yours more closely than you did. Somewhere in there is a clause that gets them out of it today. The rule usually stays on the books, with one more footnote.',
    good: 'Spots the problem before you sign.',
    bad: 'Can’t say yes without adding “subject to.”',
  },
  'loophole-architect': {
    looks: 'A beaver in a yellow hard hat, holding a blueprint with a tiny door in it',
    means: 'Loophole Architects hate to throw out a good rule, so they keep the principle and cut a door in it for this one person. By the end of the day there’s more door than wall.',
    good: 'Gets you in without a ticket, legally.',
    bad: 'Nobody can remember what the rule was.',
  },
  'soft-touch': {
    looks: 'A very fluffy sheep hugging a big red heart',
    means: 'The Soft Touch has rules and fully intends to use them. Then somebody turns up looking sad, and there’s a new exception with their name on it. Most of the neighbourhood has one by now.',
    good: 'Asks how you’re doing and waits for the answer.',
    bad: 'Word gets around.',
  },
  revolutionary: {
    looks: 'A grey cat in a red beret, tearing a document in half',
    means: 'If a rule gives one bad answer, a Revolutionary throws it out and writes another. They still care about contracts, receipts and who owns what. It’s only their own rules that keep getting replaced.',
    good: 'Will say “I was wrong” out loud.',
    bad: 'Nobody can keep up with the memos.',
  },
  weathervane: {
    looks: 'A rooster perched behind a golden weathervane arrow',
    means: 'A Weathervane takes each case as it comes and doesn’t feel bound by what they said this morning. Ask the same question twice and you may get two answers, both of them sincere.',
    good: 'Easy to talk to. You might even win.',
    bad: 'Promises made before lunch don’t count.',
  },
  'free-spirit': {
    looks: 'A white rabbit in a flower crown, holding a daisy',
    means: 'Free Spirits go by how they feel about it, and they may feel differently by dinner. The rule they made this morning has already been forgiven and let go.',
    good: 'Never holds a grudge.',
    bad: 'Somebody else has to book the flights.',
  },
};

// The picture. Next to the name it is decoration; on its own at a large size it gets a description.
export function sprite(name, described = false) {
  const id = slug(name);
  return `<span class="sprite" ${described ? `role="img" aria-label="${JUDGES[id].looks}"` : 'aria-hidden="true"'} style="background-image:url(sprites/${id}.png);--wait:-${(id.length * 17) % 50 / 10}s"></span>`;
}

export function meaning(name) {
  const { means, good, bad } = JUDGES[slug(name)];
  return `<p>${means}</p><dl><dt>Good news</dt><dd>${good}</dd><dt>Bad news</dt><dd>${bad}</dd></dl>`;
}
