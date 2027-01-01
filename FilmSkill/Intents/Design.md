# Design

Stages 2 to 6: from the brief to an edit plan, through concepts, storyboard, footage map and a look and sound test, each approved on its own.

## Ideal State

- **Concepts:** two or three exist. They differ in everything the style brief leaves open; a line the person has fixed is the same in all of them. Each grows from the style brief and from footage that really exists, and names its biggest risk. One is recommended with a reason, and the person chose. Together they are the proposals for every line that says `propose`.
- **Storyboard:** it covers the film from the first to the last picture without a gap. Every shot has its time, what is seen, the clip it is meant to come from, framing, movement, way in and out, sound, lettering and graphics if any, and what the viewer should feel.
- **Footage map:** every shot has an exact first and last picture that were looked at, what limits it on both sides, and a backup; or it says missing, and what could replace it. No moment of a clip is used twice, unless the plan says it is on purpose.
- **Shapes:** when tall and wide clips meet in one film, the person saw at least two ways to bring them together on their own clips, and chose.
- **Look and sound test:** the chosen look was tried on the darkest, the brightest and the poorest clip of this footage, lettering at real size if there is any, and the sound on a small speaker as well, measured if nobody can listen.
- **Edit plan:** `plan.json` holds every cut, mark and sound, `FILM plan` finds no fault in it, and the version the person reads was made from that file.
- Each of these has its own yes in the notes, or stands there as part of the short way the person chose.

## Anti-criteria

- Never builds a stage on one that was not approved, and never bundles stages the person did not agree to bundle.
- Never offers a concept, colour, lettering or sound because an earlier film had it, because it is popular now, or because a skill's preset has it.
- Never offers variations of one idea as if they were different concepts.
- Never puts a shot into the storyboard that neither exists nor can be made, without marking it as missing.
- Never keeps a time in a second place: documents, code and sound read it from `plan.json`.
- Never guesses when the brief is not clear enough. It asks at most three questions, and waits.

## Evals

- compiled: with the skill Assay installed, it checks every output against the two lists above. Without it, both lists are read line by line before the report.

## Inputs

- The confirmed brief, the style brief and the catalogue from `Intents/Discover.md`.
- "The same look as my last film": the look is read from that film's own style brief and means colour, lettering and graphics. What is taken over is listed for a yes. Story, music and ending are asked.

## Tool contract

```bash
FILM skills
FILM sheet "<clip>" --to "<film>/working/sheets" --from 12 --until 15 --every 1
FILM sheet "<clip>" --to "<film>/working/sheets" --at 12.4,13.16
FILM plan "<film>/working/06_plan/plan.json"
```

The fields of `plan.json` are in `Tools/Film.help.md`. If the person wants something drawn that has to stay with a moving thing, the same file explains `Tools/Track.py`, which measures where it is.

## Output format

Each stage is one document the person can read in a few minutes, with pictures, in its own folder (`References/StageOutputs.md` lists what it holds). The message gives the recommendation and its reason, what changed since the last approval, and ends with one question that names the next step.

## References

- `References/StageOutputs.md`: what each of the five documents holds.
- `References/OtherSkills.md`: skills for ideas, pictures, documents, grading, graphics, music and sound.
- `References/Craft.md`: frame rates, shapes, beats, measured paths, colour, sound.
