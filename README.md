# In the Matter of Knees

A game about petty disputes. You rule on six of them and give a reason for each. Then six more arrive, and your own reasons get used against you.

Play it: https://brianhuang822.github.io/ruling-minigame/

## How it works

It is a static site with no build step. GitHub Pages serves the repo as is.

- `core.js` has the game logic: hearing order, quotes, exceptions, archetypes, cross-examination, shared links and comparing two of them.
- `app.js` has the page itself, and `style.css` the look.
- `records.js` loads the packs and keeps the player's name, past dockets and one unfinished docket in their browser. `rulings.html` lists every answer they've given, read from there.
- `packs/` has the cases. Each file is a docket: a theme and six pairs of cases.

Players who don't like any reason on offer can write their own, and their own exception too. There's no way to know where a rule like that points, so the afternoon case asks them.

A shared link is `#v1.<pack>.<six rule letters>.<six moves>`, both in pair order, with `.<name>` at the end if the player gave one. Letters `a` to `d` are the pack's four rules, and `e` to `h` are a reason the player wrote: ruled A and it now says A, A then B, B then A, B then B. The moves are `f` kept, `e` the exception on offer, `x` an exception the player wrote, and `o` thrown out. What they wrote stays in their own browser. The link only says that there was something, so a friend sees “The reason was their own.”

The link holds everything else about the result, so there is no server. Opened in anyone else's browser, it shows a page written for someone new to the game: the archetype, what the game is, and one morning case from start to finish. The other five are folded away, and the afternoon cases are never shown. The name is also kept in the player's own browser for next time.

A friend who plays from a shared link gets a card at the end that sets the two of them side by side and lists the cases where they split. The same card tops a shared link for anyone who has already heard that docket. It works from the two links alone.

Any case can be copied for a friend, as a message with the case, both rulings and a link. That link is `#c1.<pack>.<pair, 1 to 6><m or a>.<ruling>`, `m` for the morning case and `a` for the afternoon one, with `.<name>` at the end as above. The ruling is `0` if the sender hasn't ruled yet, `A` or `B`, or the letter of the rule they picked for a morning case. The friend rules first, then sees what the sender said. A reason or exception the sender wrote never goes in.

“Home” is at the top of every page. Leaving in the middle of a docket keeps it, and the start page offers to carry on. Only the latest one is kept.

Every case has a “Something wrong with this case?” link under it. It puts the case and the player's answers into a message they can send or copy, or into a new GitHub issue. The player's name isn't in it.

## Archetypes

Two things place a judge on a map of fifteen archetypes, both in `core.js`:

- The row is what they mostly did with their own rules, from the number kept (F), given an exception (E) and thrown out (O). The first match wins: F = 6, O ≥ 3, E ≥ 4, F ≥ 4, anything else.
- The column is what their six reasons cared about. Each rule leans to the `book` or the `heart`: up to two heart rules is by the book, three is a bit of both, four or more is from the heart. Reasons the player wrote don't lean either way, so the column goes by the share of the others.

The row and column are shares of the total, so the same map works for every docket a player has heard put together.

What each one means, and what it looks like, is in `judges.js`. `archetypes.html` shows all fifteen and marks the ones the player has been, and `archetypes.html#referee` opens one of them. If you change who lands where in `core.js`, change the “How do you get one?” section of that page too.

The sprites are in `sprites/`, one 64 × 32 PNG each, and any pixel editor can open them. The left half is the judge with eyes open and the right half is the blink. `judges.png` is the page's share picture, so redo it if a sprite changes.

## Cross-examination

A player's own result compares that docket with the others they have heard under the same name. The dockets are kept in the browser's local storage as links, and nothing is sent anywhere. If a docket was heard twice, the last hearing is the one that's compared.

Most rules answer one of thirteen questions, listed as `BELIEFS` in `core.js`, such as “Do you pay for an accident?” If two dockets answer the same question, the page quotes a rule from each and stamps them consistent or a contradiction. Rules the player threw out don't count, and neither do reasons they wrote.

In a simulation, a player with firm beliefs matched on about 98% of questions between two dockets, and one tapping at random matched on half. The simulation takes the tags as given, so it can't show whether a tag is fair: read them. Real players haven't been measured.

## The final verdict

Once every docket has been heard, `rulings.html` opens with one judge for the lot, how often each question got a yes and a no, and the judge's worst contradiction. A new docket takes it away until that one has been heard too.

## Real law

Each pack can list real cases and laws that resemble its own. They appear on the player's own result, after the archetype, and not on shared links, where they would give the cases away. They were checked in December 2026.

## Run and test

    python3 -m http.server 8000      # then open http://localhost:8000
    node --test tools/test.mjs       # Node 22 or later
    node tools/validate.mjs          # checks every pack, and points out long ones

## Add a pack

1. Copy `packs/a.json` to the next free letter, such as `packs/b.json`, and set its `id` to that letter. Give it a theme: a short, silly `title`, and an `about` line naming two or three things in it. Players pick dockets by title and never see the letter.
2. Write six pairs. Each has a `first` and a `later` case, four `rules` and two `exceptions`.
   - Keep it easy to read. Players said the long ones were hard work, so stay under about 50 words for a later case, 20 for a sentence and 15 for a rule, and use words a twelve-year-old knows.
   - `after` is the first ruling that offers the rule, two for A and two for B.
   - `pointsTo` is the ruling it leads to in the later case.
   - `lean` is `book` if the rule is about rules, deals or ownership, and `heart` if it is about how people feel. Each ruling offers one of each, so the player's reason decides the column and not the side they took.
   - `because` is optional: a short sentence that connects the rule to the later case, such as “He hasn’t found out.” after “It’s only wrong if they find out.” It can only use facts the case text gives.
   - The ruling has to follow from the rule as it's worded. “If nobody objects, go ahead” says nothing about what to do when somebody does object, so it can't force a ruling there. “You can cut in, but only if nobody minds” can. Avoid opening with “you can only”, which argues against the first ruling it’s offered under. Players notice.
   - `exceptions.A` is the clause added when the player makes an exception by ruling A, and `exceptions.B` when they rule B.
   - `exception` on a rule replaces the shared clause. Use it when the shared clause would read wrongly: “You only have to answer if they ask, except when nobody can prove it” would make Dale answer more, so that rule has “and not even then if nobody can prove it”.
   - `belief` and `says` are optional and go together: the question from `BELIEFS` that the rule answers, and `yes` or `no`. Read the rule next to every other rule on that question. Each pair should be a fair match or a fair contradiction, and if one isn't, leave the rule without a belief.
3. Add real law if there is any, as an optional `law` list. Each entry has the `case` it goes with, and the `name`, `where`, `text` and `url` of the real one. Read the source before you write the text.
4. Run the validator.

The site finds the file by itself and adds it to the docket list. It asks for each letter in turn until one is missing, so don't skip letters, and expect one harmless 404 in the browser console. The first dozen are asked for together, to save time on slow phones. If there are ever many more, raise `TOGETHER` in `core.js`.

Once people have shared links, don't reorder a pack's pairs or rules, or change a rule's lean: old links would show a different result.
