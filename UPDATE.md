# How to add new facts to Anekdot

This file is read by the automatic update task (every Monday, Wednesday and Friday). It works just as well by hand.

## Steps

1. Run `python3 -I tools/check.py --list` to see every topic that already exists. **Never repeat a topic**, even with different wording. Also avoid facts that are too close (same person, same event, same Wikipedia page).
2. Write **15 new facts** in English and append them to the end of `items` in `data/anecdotes.json`:
   - Spread them across categories, favouring the ones with the fewest facts (about 2 per category).
   - Mix eras, continents and subjects (Asia, Africa, Oceania and the seas & poles have the fewest facts: favour them): history, geopolitics, science, space, nature, body & medicine, inventions, arts & culture.
   - About 1 in 4 should be `"format": "carrousel"`, the rest `"video"`.
3. If a new fact clearly fits one of the `series` at the top of the file (myths busted, happy accidents, strange borders, animal superpowers, mind-bending space, medicine's strange past, ancient wonders, small countries), append its id to that series' `ids`.
4. Set `"updated"` at the top of the file to today's date.
5. Run `python3 -I tools/check.py --online`. Fix every ✗ error (usually a Wikipedia title that doesn't exist: search en.wikipedia.org for the exact article title). A "no image" warning is acceptable but prefer a page that has an image. If Wikipedia is rate-limiting, wait a minute and retry.
6. If the folder is a git repository with a remote, commit (`Add N new facts`) and push so the published app (and the iPhone) gets them.

## Format of one fact

```json
{"id":"spa-016","cat":"space","format":"video","emoji":["🌕","🧲","✨"],
 "title":"A short, surprising hook (under 80 characters)",
 "text":["Sentence one sets the scene.","Sentence two gives the twist.","Sentence three lands the punchline."],
 "more":"One extra 'Did you know?' detail.",
 "wiki":"Exact English Wikipedia article title",
 "tags":["two","tags"],
 "added":"YYYY-MM-DD",
 "year":1969,
 "region":"space"}
```

- `id`: category prefix + next free number — history `his`, geopolitics `geo`, science `sci`, space `spa`, nature `nat`, body `bod`, inventions `inv`, culture `cul`.
- `text`: 2 to 4 short sentences (they become narrated captions, so keep each under ~25 words). Put numbers and dates in digits: they get highlighted.
- `emoji`: 2 or 3 emojis that illustrate the fact (one per scene).
- `year` (optional): the year the fact is anchored to (an event, a discovery, an invention), negative for BC (`-30` = 30 BC). Leave it out for timeless facts (e.g. how the heart works). It places the fact in the **Time Machine** and powers "Which came first?" quiz questions.
- `region` (required): where it happens — `europe`, `asia`, `africa`, `americas`, `oceania`, `oceans` (seas & poles), `space`, or `world` (everywhere / not tied to a place).
- Quiz questions are generated automatically from the numbers in the title and sentences, so a precise figure in digits makes a better quiz.
- `added`: today's date. Facts added in the last 7 days get a "New" badge and are shown first.

## Accuracy rules (important)

- Only well-established facts that the Wikipedia article (or another reliable source) supports. No urban legends presented as true.
- If a figure is an estimate, say "about" / "around". If historians disagree, say so.
- Myth-busting facts are welcome ("No, Vikings didn't wear horned helmets").
- Nothing hateful, gory, or about living private individuals.
