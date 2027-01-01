# Film Skill

A skill for [Claude Code](https://claude.com/claude-code) that turns **any footage you have** into a finished short film: a teaser, a promo, a highlight, an aftermovie.

Clips can come from a camera, a phone, a drone, a screen recording, a stock library, an animation program or an AI tool, and you can mix them. You need at least some clips: the skill does not generate them.

It is a way of working, **not a style**. You choose the look, the theme, the lettering and the music, fresh for every film. The skill brings the stages, the checks and the lessons learned.

## How it works

The work stops after every stage and waits for your yes. The storyboard, the cut and the final render are three separate approvals. For a small film you can choose a shorter way with fewer stops.

| Stage | What you get |
|---|---|
| 1 Discovery | a few questions, a brief in your words, a list of your clips |
| 2 Concepts | two or three ideas that really differ, one recommended |
| 3 **Storyboard** | every shot from the first to the last picture |
| 4 Footage map | the exact pictures for every shot, with backups |
| 5 Look and sound test | a few seconds of your footage in the look you chose |
| 6 Edit plan | all timing in one file |
| 7 **Review cut** | a complete film to watch, again after every round of changes |
| 8 **Final permission** | a checklist and one question |
| 9 Delivery | the final film, reviewed from start to end, in the sizes you need, and an editing pack for Premiere Pro or DaVinci Resolve |

- Your original files are never changed, and checksums prove it.
- A change redoes only the shots it touches. A comparison of picture, colour and sound shows where two versions differ.
- Reports say what was measured, what was looked at, and what nobody has watched or heard yet.

## Your footage and your privacy

- Your clips stay on your computer. Nothing is uploaded or published without your separate yes.
- To judge the clips, the agent looks at still pictures from them, and those go to the AI service that runs the agent. It tells you so and asks before it looks at the first one. Clips you call private are only measured, never looked at.

## Install

You need [ffmpeg](https://ffmpeg.org) 5.1 or later, and [Bun](https://bun.sh) or [Node.js](https://nodejs.org) 22.18 or later.

1. Press **Code** on this page and choose **Download ZIP**, or clone the repository with git.
2. Copy the folder `FilmSkill` into `~/.claude/skills/` (Windows: `%USERPROFILE%\.claude\skills\`). To use it in one project only, copy it into that project's `.claude/skills/`.
3. Check it. With Node.js, write `node` instead of `bun`.

   macOS and Linux:

   ```bash
   bun ~/.claude/skills/FilmSkill/Tools/Film.ts doctor
   ```

   Windows PowerShell:

   ```powershell
   bun "$HOME\.claude\skills\FilmSkill\Tools\Film.ts" doctor
   ```

Then start a new session in an empty folder, or in the folder with your clips, and say what you want, for example:

> Make a short film from my clips.

If you have no folders yet, the skill makes them, tells you what goes where, and waits until your files are in:

| Folder | What you put in |
|---|---|
| `raw footage` | your clips, from any source (the only one that is required) |
| `references` | films or pictures you like |
| `logos` | logos, as original files |
| `music` | songs you may use |
| `voice` | voice recordings |
| `working` | nothing: the skill keeps its plans and cuts here |
| `final export` | nothing: your finished films arrive here |

If you already have folders of your own, it uses those.

## Other skills

FilmSkill runs the production and uses other installed skills for the craft. They are **not included here and not installed with it**. None is required: it uses what it finds, and [OtherSkills.md](FilmSkill/References/OtherSkills.md) says how each job is done without them.

### Recommended for good results

Install these first. They do the jobs that are hardest to do well by hand.

| Skill | Use | Install |
|---|---|---|
| `hyperframes`, `hyperframes-registry`, `media-use` | Animated titles, logos and graphics, ready-made effects, music and media | `npx skills add heygen-com/hyperframes` |
| `earshot`, `real-sound` | Sound effects, soundtracks from real recordings, checking sound | `npx skills add Leonxlnx/earshot` |
| `video-use` | Cutting, colour grading, speech to text | `npx skills add browser-use/video-use` |
| `ArtDirection`, `BeCreative` | Reviewing pictures with fresh eyes, different ideas for concepts | part of [LifeOS](https://github.com/danielmiessler/LifeOS) |

Some skills need extra programs, downloads or an account. Read each project's own page before you install it.

### All the others

| Skill | Use | Where it comes from |
|---|---|---|
| `effects` | Effects around a person | [claude-video-effects](https://github.com/Vibha-Ramprakash/claude-video-effects) |
| `remotion-best-practices` | Graphics in motion made with Remotion | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| `figma` | Bringing Figma designs into a film | [hyperframes](https://github.com/heygen-com/hyperframes) |
| `choreograph`, `animation-vocabulary` | Timing of movement, and the right words for it | [emilkowalski/skills](https://github.com/emilkowalski/skills) |
| `taste-copywriting` | Short, clear words on screen | [taste-skill](https://github.com/Leonxlnx/taste-skill) |
| `find-skills` | Finding a skill for any other job | [vercel-labs/skills](https://github.com/vercel-labs/skills) |
| `Council` | Comparing ideas from several points of view | LifeOS |
| `Research` | Facts, rules, licences, places | LifeOS |
| `Art`, `Excalidraw` | Style pictures and storyboard drawings | LifeOS |
| `HTML`, `Visualize`, `Presentation` | Stage documents that are easy to read | LifeOS |
| `Writing` | Words for the screen and the voice-over | LifeOS |
| `AudioEditor` | Cleaning up a recorded voice | LifeOS |
| `Music` | Choosing music that fits your taste | LifeOS |
| `Calibrate`, `Assay` | Checking results against your taste and your request | LifeOS |
| `RootCauseAnalysis`, `Science` | Finding a fault that keeps coming back | LifeOS |
| `SuggestSkills`, `CreateSkill`, `Cortex` | Spotting missing skills, keeping lessons for next time | LifeOS |
| `Broadcast` | Posting the film, only when you ask for it | LifeOS |

LifeOS is an open-source set of skills for Claude Code: [danielmiessler/LifeOS](https://github.com/danielmiessler/LifeOS). FilmSkill also uses a skill called `animate` if you have it.

To see which ones you have, run the tool from the install step with `skills` instead of `doctor`.

## The tool on its own

`FilmSkill/Tools/Film.ts` also works without an agent. It measures; it decides nothing about looks. From that folder:

```bash
bun Film.ts catalog "my clips"                        # length, size, rate, sound, identical copies, broken files
bun Film.ts originals save "my clips" --list o.json   # later: originals check --list o.json
bun Film.ts check film.mp4                            # errors, loudness, flashes, still and silent stretches
bun Film.ts diff old.mp4 new.mp4                      # which pictures differ, and where the sound does
```

All commands and the format of the edit plan: [Film.help.md](FilmSkill/Tools/Film.help.md).

## Tests

The tests need Bun, and take less than a minute:

```bash
bun test ./FilmSkill
```

Most of them make a fault on purpose and prove that the matching check finds it. All test pictures and sounds are generated; this repository holds no footage, music, fonts or templates.

Tried so far only on Windows 11 with ffmpeg 9.0. Not tried yet: macOS and Linux, older versions of ffmpeg, and opening the editing pack in Premiere Pro or DaVinci Resolve. The pack is checked by building the film from its timeline again. Reports are welcome.

## Licence

[MIT](LICENSE). The films you make with it are yours. Music, voices, clips made by others and the people in your footage need their own permission.
