# Setup

## What it does

FootageFilm needs two programs to measure and export film: `ffmpeg` and `ffprobe`, version 5.1 or later (they come together, from [ffmpeg.org](https://ffmpeg.org)). Its tool runs with [Bun](https://bun.sh) or with [Node.js](https://nodejs.org) 22.18 or later. Only `Tools/Track.py`, which measures moving things for graphics that have to stay with them, also needs Python 3 with `numpy` and `opencv-python`.

Other skills are welcome and none is required. `References/OtherSkills.md` says which ones help with which job, and what to do without them.

## Fill in

Nothing has to be filled in. Technical habits can be kept in `~/.claude/LIFEOS/USER/CUSTOMIZATIONS/SKILLS/FootageFilm/PREFERENCES.md`, for example:

```markdown
- Frame rate 30, wide 1920x1080
- Editing program: DaVinci Resolve
- This laptop: two shots at a time, no graphics card
- Licences for music: ask the office first
```

Technical habits only. A look, a theme, colours, lettering or music never go in there: the person chooses them for every film.

## Accounts and secrets

None. The tool works on this computer, uploads nothing and needs no key.

## Prove it works

Run the line for your system. With Node.js, write `node` instead of `bun`.

```bash
bun ~/.claude/skills/FootageFilm/Tools/Film.ts doctor
```

```powershell
bun "$HOME\.claude\skills\FootageFilm\Tools\Film.ts" doctor
```

Every line that is needed says `ok`. A line that says `without` is optional.
