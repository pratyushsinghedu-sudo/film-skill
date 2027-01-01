# Cut

Stage 7: a complete review copy of the film, built from the approved plan, that the person can watch and judge.

## Ideal State

- One film file from the first to the last picture, with its sound, in the approved length, named as a review copy with its number.
- Every shot is a file of its own, listed in `plan.json` and named after a fingerprint of everything that made it, so that a later change redoes only what it touched.
- Picture, sound, lettering and graphics match the approved storyboard, look test and plan. Every difference is on a list with its time and reason.
- Anything drawn onto moving footage sits on its measured place on the first, a middle and the last picture on which it can be seen, checked at full size.
- Every line of lettering was compared letter by letter with the brief, and every word stands complete long enough to be read once.
- A sound that belongs to something seen (a step, a door, a word) starts within one picture of it.
- `FILM check` reports no problem, and the report names every still, black or silent stretch it lists that the storyboard does not already have.

## Anti-criteria

- Never calls a review copy final, and never puts one into the folder for final films.
- Never changes how a real person looks, what they wear or what they did, and never pins a name to someone without their consent. Making someone unrecognisable to protect them is allowed when the person asks for it.
- Never shows a number, speed, distance, score or result that was not measured or given by the person.
- Never shows what the brief keeps secret, not even for a single picture.
- Never says how something sounds or moves when it was only measured or seen in still pictures.
- Never adds an idea without naming it as an addition that can be dropped alone.

## Evals

- compiled: with the skill Assay installed, it checks every output against the two lists above. Without it, both lists are read line by line before the report.
- library: video

## Inputs

- The approved `plan.json`, storyboard, look test and sound test.
- The originals, read only.

## Safety gates

- Three flashes in any second are the limit, in brightness and in strong red; more can cause seizures. A film above it does not leave the computer. `FILM check` counts both by the usual rules, but it cannot judge fine patterns such as moving stripes: those are looked at.
- Long renders run in the background, a few shots at a time, so that the computer stays usable.

## Tool contract

```bash
FILM plan "<plan.json>"
FILM export "<plan.json>" --to "<film>/working/07_cuts/1 First cut.mp4" --as review
FILM check "<film>/working/07_cuts/1 First cut.mp4" --plan "<plan.json>"
FILM sheet "<film>/working/07_cuts/1 First cut.mp4" --to "<film>/working/07_cuts/sheets"
```

Any tool may make a shot. It ends as one file with exactly the pictures the plan gives it, in the size and rate of the film, in ordinary BT.709 colours. `FILM plan` names every shot that is not.

## Output format

The film file, and a message: what is ready, what differs from the approved plan, the results of the checks with their numbers, weak spots, what nobody has watched or heard, and one question.

## References

- `References/Craft.md`: read before building shots, graphics or sound.
- `References/OtherSkills.md`: cutting, grading, graphics, sound, listening.
- `Intents/Review.md`: the review every cut goes through before the person sees it.
