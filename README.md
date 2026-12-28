# In the Matter of Knees

You rule on six tiny disputes and give a reason for each. Then six more arrive, and the other side quotes your own reasons back at you.

Play it: https://brianhuang822.github.io/ruling-minigame/

## How it works

It is a static site with no build step. GitHub Pages serves the repo as is.

- `core.js` has the game logic: hearing order, quotes, exceptions, archetypes and shared links.
- `app.js` has the page itself, and `style.css` the look.
- `packs/` has the cases, one JSON file per pack of six pairs.

A shared link is `#v1.<pack>.<six rule letters a–d>.<six moves f, e or o>`, both in pair order, with `.<name>` at the end if the player gave one. The link holds the whole result, so there is no server. The name is also kept in the player's own browser for next time.

## Archetypes

Two things place a judge on a map of fifteen archetypes, both in `core.js`:

- The row is what they mostly did with their own rules, from the number followed (F), amended (E) and overturned (O). The first match wins: F = 6, O ≥ 3, E ≥ 4, F ≥ 4, anything else.
- The column is what their six reasons cared about. Each rule leans to the `book` or the `heart`: up to two heart rules is by the book, three is a bit of both, four or more is from the heart.

## Run and test

    python3 -m http.server 8000      # then open http://localhost:8000
    node --test tools/test.mjs       # Node 22 or later
    node tools/validate.mjs          # checks every pack

## Add a pack

1. Copy `packs/a.json` to the next free letter, such as `packs/b.json`, and set its `id` to that letter and its `title`.
2. Write six pairs. Each has a `first` and a `later` case, four `rules` and two `exceptions`.
   - `after` is the first ruling that offers the rule, two for A and two for B.
   - `pointsTo` is the ruling it leads to in the later case.
   - `lean` is `book` if the rule is about rules, deals or ownership, and `heart` if it is about how people feel. Each ruling offers one of each, so the player's reason decides the column and not the side they took.
   - `because` is optional: a short sentence counsel adds when the later case falls outside the rule, such as “He hasn’t found out.” after “It’s only wrong if they find out.”
   - `exceptions.A` is the clause added when the player makes an exception by ruling A, and `exceptions.B` when they rule B.
   - `exception` on a rule replaces the shared clause. Use it when the shared clause would read wrongly: “You only have to answer if they ask, except when nobody can prove it” would make Dale answer more, so that rule has “and not even then if nobody can prove it”.
3. Run the validator.

The site finds the file by itself and adds it to the docket list. It asks for each letter in turn until one is missing, so don't skip letters, and expect one harmless 404 in the browser console.

Once people have shared links, don't reorder a pack's pairs or rules, or change a rule's lean: old links would show a different result.
