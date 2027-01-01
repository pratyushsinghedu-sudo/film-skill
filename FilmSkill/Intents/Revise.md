# Revise

A new version of an existing cut or finished film in which exactly the requested things changed, and nothing else.

## Ideal State

- What will change, where, and what stays was said in plain words before the work, with an honest opinion when the person asked for one, and they agreed.
- `FILM diff` between the old and the new version, in picture, colour and sound, lists only the times that were meant to change.
- An addition the person did not ask for is named as such, and can be taken out without touching the rest.
- The version before still exists: its film under its own name, and its code in a folder of its own that still gives the same shot files.
- Other versions of the film are untouched, proven by equal shot names and an equal mix.
- The new version was checked like a first cut (`Intents/Review.md`), has its own number, and waits for its own yes.

## Anti-criteria

- Never overwrites a film, a pack or a note of an earlier version.
- Never improves something else on the way. What is noticed goes into the report as a suggestion.
- Never takes a yes to a change as a yes to a new final render.
- Never moves the cuts, the length or the sound balance around a change, unless the change asks for it.
- Never repairs a fault by hiding it from the check that found it.

## Evals

- compiled: with the skill Assay installed, it checks every output against the two lists above. Without it, both lists are read line by line before the report.

## Inputs

- The person's words, with the times they gave. A time may mean the moment around it: the shot is looked up in `plan.json` and named back to them.
- The current version, its `plan.json`, its code and its notes.

## Tool contract

```bash
FILM diff "<old film>" "<new film>" --plan "<plan.json>"
FILM export "<plan.json>" --to "<film>/working/07_cuts/2 Second cut.mp4" --as review
FILM check "<film>/working/07_cuts/2 Second cut.mp4" --plan "<plan.json>"
```

### Intent-to-Flag Mapping

| The person says | Flag | Effect |
|---|---|---|
| "what is different now?" | `diff <old> <new> --plan <plan.json>` | times and shots that changed, and where the sound differs |
| "only a tiny thing changed" | `diff … --limit 6` | finds smaller differences, and more compression |

## Output format

The new review copy, and a message: a table with time and change, additions named first, what stayed as it was and how that was checked, and one question.

## References

- `References/Craft.md` § Versions, § Drawing on moving footage.
- `References/StageOutputs.md` § NOTES.md: the section every version gets.
