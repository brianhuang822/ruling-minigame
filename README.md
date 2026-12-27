# In the Matter of Knees

You rule on six tiny disputes and give a reason for each. Then six more arrive, and the other side quotes your own reasons back at you.

Play it: https://brianhuang822.github.io/ruling-minigame/

## How it works

It is a static site with no build step. GitHub Pages serves the repo as is.

- `core.js` has the game logic: hearing order, quotes, exceptions, endings and shared links.
- `app.js` has the page itself, and `style.css` the look.
- `packs/` has the cases, one JSON file per pack of six pairs.

A shared link is `#v1.<pack>.<six rule letters a–d>.<six moves f, e or o>`, both in pair order. It holds the whole result, so nothing is stored anywhere.

## Run and test

    python3 -m http.server 8000      # then open http://localhost:8000
    node --test tools/test.mjs       # Node 22 or later
    node tools/validate.mjs          # checks every pack

## Add a pack

1. Copy `packs/a.json` to the next free letter, such as `packs/b.json`, and set its `id` to that letter.
2. Write six pairs. Each has a `first` and a `later` case, four `rules` and two `exceptions`.
   - `after` is the first ruling that offers the rule, two for A and two for B.
   - `pointsTo` is the ruling it leads to in the later case.
   - `exceptions.A` is the clause added when the player makes an exception by ruling A, and `exceptions.B` when they rule B.
3. Run the validator.

The site finds the file by itself and offers a choice of dockets. It asks for each letter in turn until one is missing, so don't skip letters, and expect one harmless 404 in the browser console.

Once people have shared links, don't reorder a pack's pairs or rules: the links point to them by position.
