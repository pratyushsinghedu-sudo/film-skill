---
name: FilmSkill
version: 2.0.0
description: "Turns any footage the person brings (camera, phone, drone, screen recordings, stock, animated or AI-generated clips) into a finished short film (teaser, promo, highlight, aftermovie) in nine stages, with their explicit approval at every gate. Carries the way of working, the checks and the lessons, never a style: the look, sound and theme are the person's choice for every film. USE WHEN make a film from my footage, teaser or promo from my clips, event highlight, aftermovie, storyboard my footage, first cut, change the cut, review the cut, render the finals, editing pack. NOT FOR talking-head edits (edit-video), a quick cut without stages (video-use), films made with no clips at all (HyperFrames, StoryFilm)."
metadata:
  short-description: "Turns any footage you have into a finished short film, with your approval at every stage and a style that you choose."
evals:
  deterministic:
    - command: "bun test ./skills/FilmSkill"
      falsifier: "run from ~/.claude: a test fails when a check no longer catches the fault it exists for (a lost picture, a hole in the plan, too many flashes, a changed original, a colour shift), or when one of the common style words stands in the skill"
  manual:
    reason: "whether the film is good, and whether its style is really the person's, only the person can judge"
    falsifier: "the person rejects the cut, or finds a theme, motif or look in it that they did not choose"
---

# FilmSkill

**Contents:** Ideal State · Intent Routing · Stages and gates · Other skills · Data & Config · Gotchas · Examples

The person's footage goes in, whatever it was made with: camera, phone, drone, screen recording, stock library, animation or an AI tool, also mixed; a finished film that they approved at every stage comes out. This skill holds the way of working: what exists at every gate, how a film is built so that one change redoes only what it touched, how it is checked, and which faults have happened before.

**It holds no style.** Theme, look, colours, lettering, graphics, music, sound and pace are the person's decision, made fresh for every film and written into that film's style brief (a short form for the look and sound they want). An earlier film is never a template, unless the person names it.

"The person" is whoever ordered the film. They have the last word on everything a viewer sees or hears; the agent brings the craft, the memory and the honesty. `FILM` stands for `bun <this folder>/Tools/Film.ts` here and in every intent, or `node <this folder>/Tools/Film.ts` without Bun.

## Ideal State

- Every finished stage has its own yes from the person, or belongs to the short way they chose. The project notes hold the date and their words, and no stage was built on an unapproved one.
- Everything in the film that is a matter of taste traces to a line of its style brief, or to a choice the person made between proposals.
- The original files are byte for byte what they were: `FILM originals check` passes after every delivery.
- Each stage used the installed skills that do its jobs best, and its report names them.
- A reader of any report can tell what was measured, what was looked at, and what nobody has watched, heard or opened.

## Intent Routing

| Intent | Trigger | File |
|--------|---------|------|
| **Discover** | "make a film from my footage", "here are my clips", "set up the folders", any new film | `Intents/Discover.md` |
| **Design** | "give me concepts", "storyboard", "map the footage", "show me the look", "plan the edit" | `Intents/Design.md` |
| **Cut** | "make the first cut", "edit it", "let me see the film" | `Intents/Cut.md` |
| **Revise** | "change this", "can you add", "at second 12", any feedback on a cut or a finished film | `Intents/Revise.md` |
| **Review** | "check it", "rate it", "is it good enough", and before every delivery | `Intents/Review.md` |
| **Deliver** | "render the final", "export it", "4K", "for my website", "editing pack" | `Intents/Deliver.md` |

| File | Read when |
|------|-----------|
| `References/Questions.md` | asking about a new film and filling its style brief |
| `References/StageOutputs.md` | setting up the folders, and writing any stage document, note or report |
| `References/OtherSkills.md` | at the start of every stage, to find the skills that help |
| `References/Craft.md` | before building shots, graphics or sound, and when something looks wrong |
| `Setup.md` | first use on a computer, or when `FILM doctor` reports something missing |

`Tools/Film.help.md` explains every command and the fields of `plan.json`.

## Stages and gates

| Stage | What the person gets | What their yes allows |
|---|---|---|
| 1 Discovery | the brief, the style brief, the list of their clips | concepts |
| 2 Concepts | two or three that really differ, one recommended | a storyboard of the chosen one |
| 3 **Storyboard** | every shot from the first to the last picture | choosing the exact pictures for it |
| 4 Footage map | the exact pictures of every shot, backups, gaps | a look and sound test |
| 5 Look and sound test | a few seconds of their own footage in the chosen look, with sound | the edit plan |
| 6 Edit plan | all timing in one file, and a version to read | the first cut |
| 7 **Review cut** | a complete film to watch, again after every round of changes | the final checklist |
| 8 **Final permission** | the checklist, and one question | rendering the final film |
| 9 Delivery | the final files, reviewed from start to end | nothing more: posting is a request of its own |

- **One stage at a time.** The work is shown and explained, then it stops until the person answers. The storyboard, the cut and the final render are three separate approvals; one yes never covers the next.
- **What counts as a yes.** Every stage ends with one question that names the next step, and only a clear yes to it opens that step: "yes", "approved", "OK, go ahead", also when another request follows it. Praise alone ("nice!") is not yet a yes: the question is asked once more, in one short sentence. "It is good, but …", a question, or silence is never a yes.
- **The short way.** For a small film, or when the person says "do whatever you want", the agent offers fewer stops, and the person chooses: concept and storyboard shown together, stages 4 to 6 done without a stop and reported, then the review cut and the final permission. On the short way, clear praise without a wish opens the next step too, except the final render; the agent says what it takes the praise to mean. The short way never covers facts, consent, money or the final render, and the agent never takes it on its own.
- **A no costs nothing.** Feedback goes into the notes in their words, and the stage is done again.

## Other skills

**Whatever other skill a stage needs is used, not imitated.** At the start of every stage, name its jobs, run `FILM skills` and look through the session's skill list, then invoke the skills that do those jobs: those of LifeOS (an open-source set of skills for Claude Code) first, then any others. `References/OtherSkills.md` maps jobs to skills and says what to do without them. The gates above outrank a skill that wants to run straight through, and no skill's house look enters the film unless the person chose it.

## Data & Config

Nothing has to be configured. First use on a computer: [Setup.md](Setup.md). Technical habits (frame rate, sizes, editing program, the limits of the computer) are read from `~/.claude/LIFEOS/USER/CUSTOMIZATIONS/SKILLS/FilmSkill/PREFERENCES.md` when it exists. A look, theme, lettering or music found there is ignored: that is asked for every film. A film's own data stays in the film's folder, never in this skill.

## Gotchas

All of these happened.

- **"It is good, but …" was a change request,** and so was a friendly question about the cut. Neither opened the next stage.
- **Reviews of still pictures miss what one viewing shows.** After three rounds of reviews the person found that the same moment of a clip was used twice in the film. Compare the plan for repeated moments, and ask for one viewing with sound before the final render.
- **An idea on top of what was agreed is an addition, not a surprise.** It is built so that it can be dropped alone, and the report names it first.
- **A style creeps in through examples.** One single example in a question or a concept steers the person. Show at least two that differ, or none.
- **The other versions had the same fault.** What a review finds in one version is usually in the others too. Say so, and leave them alone until the person decides.

## Examples

**Example 1: A new film**
```
User: "I have 40 clips from our move to the new workshop. Can you make a film of about 90 seconds for our website?"
→ Discover intent
→ Checksums and a list of the clips, one message with the few questions that matter first, and a word on privacy before any picture is looked at. No idea, colour or song is suggested yet
```

**Example 2: Feedback on a cut**
```
User: "I like it, but second 14 drags and the title is hard to read"
→ Revise intent
→ A short proposal, then a second cut in which only those two places differ, proven picture by picture; the first cut is still there
```

**Example 3: The finish**
```
(after the final checklist and its one question)
User: "Yes, render it"
→ Deliver intent
→ The final film in the sizes that were asked for, under new names, reviewed from start to end, an editing pack, and a list of what is still needed before it is published
```
