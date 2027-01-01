# Stage outputs

What exists after each stage, and what is inside it.

## Folders

The person's own folder names win. Without any, `FILM folders "<film>"` makes these, and the person puts their files into the first five. The numbered folders follow as the stages need them.

```
<film>/
  raw footage/          their clips. Read only, for ever
  references/  logos/  music/  voice/      what else they gave. Read only
  working/
    originals.json      checksums of every folder above
    NOTES.md            decisions, approvals, facts, files, how to rebuild
    01_brief/  02_concepts/  03_storyboard/  04_footage_map/  05_look_and_sound/  06_plan/
    07_cuts/            "1 First cut.mp4", "2 Second cut.mp4", …
      source/           the code of the current version, and one folder for every approved older one
    08_editing_pack/
  final export/         only films the person allowed to be rendered as final
```

## What each stage holds

| Stage | Inside |
|---|---|
| 1 Brief | The answers to `References/Questions.md`, the style brief, the catalogue of the clips, the tools and skills that were tried and work, open points with who will answer them and when |
| 2 Concepts | For each: the idea in one sentence, the story from the first to the last picture, look, music and sound, ending, the clips that carry it, its biggest risk. One is recommended, with the reason |
| 3 Storyboard | For every shot: start and length, what is seen, the clip it is meant to come from and roughly where in it, framing and movement, how it comes in and goes out, lettering and graphics if any, sound, what the viewer should feel, and a picture |
| 4 Footage map | For every shot: clip, exact first and last picture used, what limits it on both sides, why this take, a backup. Then a list of what is missing and what could replace it |
| 5 Look and sound test | A few seconds of the real footage in the chosen look, among them the darkest, the brightest and the poorest clip; the lettering at real size, if any; the sound; still pictures before and after |
| 6 Edit plan | `plan.json` (its fields: `Tools/Film.help.md`), a version a person can read made from that file, and the export settings |
| 7 Review cut | One complete film, clearly named as a review copy; the list of everything that differs from the approved plan; the results of the checks; known weak spots |
| 8 Final checklist | Length, shape, size, frame rate, loudness, every line of lettering, what is secret and stayed secret, consent, licences, every change since the last approval, file names and formats. Then one question: may this be rendered as the final film? |
| 9 Delivery | The final files, the review of the exported file, repairs, the editing pack, the notes, what is still needed before anything is published |

With few clips, the storyboard and the footage map may be shown together if the person agrees.

## NOTES.md

Written so that a stranger could continue tomorrow:

- **Where the work stands:** what is done, what is running, what comes next. Written before every long step, because a session can end at any moment.
- **The rules the person set**, in their own words.
- **Approvals:** stage, date, and the words they used.
- **Facts:** what was measured, what was told, what is only assumed. These three are kept apart.
- **Still needed from the person.**
- **One section per version:** what was asked (in their words), what changed with times, what was tried and dropped, files, checks with their numbers, known weak spots, what nobody did.
- **How to rebuild** every file, and what is not stored and has to be made again first.

## A report to the person

- Opens with the answer: what is ready and where.
- Names every addition they did not ask for, one by one, so that each can be dropped.
- Gives numbers for what was measured, and says plainly what nobody has watched, heard or opened.
- Ends with one question, the decision that is needed now.
