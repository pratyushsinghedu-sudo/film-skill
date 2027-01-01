# Film.ts and Track.py

Two measuring tools. They look at footage, plans and finished files; they decide nothing about how a film looks.

`Film.ts` runs with `bun Film.ts …`, or with `node Film.ts …` from version 22.18, and needs `ffmpeg` and `ffprobe` 5.1 or later on the PATH. It uploads nothing. It never overwrites a file, except picture sheets it made itself. Every command takes `--json`. Exit codes: 0 good, 1 a fault was found, 2 the request was wrong.

| Command | What it does |
|---|---|
| `doctor` | Tries everything the tool needs, and says what is missing |
| `skills` | Which helpful skills are installed, job by job (reads `References/OtherSkills.md`) |
| `folders <film folder>` | Makes the folders of a new film and leaves everything that exists alone. Run again, it says how many files lie in each, and what is still empty |
| `catalog <folder> [--to catalog.json]` | Every clip and sound: length, size, frame rate, sound, identical copies, HDR, broken files. Ends with the files it did not look at |
| `originals save <folder> [<folder> …] --list originals.json` | Writes down a checksum of every file, before any work starts |
| `originals check --list originals.json` | Were the originals changed or removed? Exit code 1 if so. New files are listed too, and are no fault |
| `sheet <video> --to <folder>` | Picture sheets to look at. `--every 4` every fourth picture, `--cols 5 --rows 5 --width 480`, `--from 10 --until 20` seconds, or `--at 1.2,3.4` for full-size pictures. The clip's folder is part of the sheet's name |
| `plan <plan.json>` | Holes, overlaps, names used twice; and in the files themselves: wrong number of pictures, wrong size or rate, damage, colours that would shift. Files that do not exist yet are only listed |
| `check <video> [--plan plan.json]` | Decoding errors, loudness and true peak, flashes in brightness and in strong red, still, black and silent stretches, repeated pictures. With the plan also the right length, speed and sound, and sudden changes inside a shot |
| `diff <old> <new> [--plan plan.json] [--limit 12]` | Which pictures differ in brightness or colour, and where the sound differs |
| `export <plan.json> --to film.mp4 --as review\|web\|master\|4k` | Reads every shot picture by picture, adds the sound that is switched on, labels the colours, and counts the result |
| `pack <plan.json> --to <new folder> [--film film.mp4]` | Editing pack: every shot, every sound track, a timeline for Premiere Pro or DaVinci Resolve. With `--film`, it builds the film from the timeline again and compares |
| `stems <finished mix> <track> <track> …` | Do the separate tracks add up to the mix? |

- **`check`** ends with 1 only for what has to be repaired. Still, black, silent and repeated stretches and everything after "look at" are for a person to judge. Fine patterns, such as moving stripes, are not measured.
- **`diff`** compares pictures shrunk to 320 pixels, so a detail of only a few pixels in a large film can slip through. The limit is the largest change, of 255, that still counts as compression; colour gets half of it. Lower finds smaller changes, and more compression; a `web` copy is compressed harder, so compare it with `--limit 24`. Films that differ still end with 0; a different number of pictures ends with 1. Sound that was encoded at another bitrate counts as different.
- **`export`** kinds: `review` to look at, `web` small, `master` near lossless, `4k` the same film enlarged for a platform. A plan with no sound switched on gives a silent film, and the tool says so.

## plan.json

The one place that holds all timing. Pictures are counted from 0; a shot runs from `from` up to, not including, `to`. File names are relative to the plan. Extra fields are welcome and left alone.

```json
{
  "title": "Working title",
  "fps": 25, "width": 1920, "height": 1080, "total": 150,
  "shots": [
    { "id": "01", "name": "what it shows", "from": 0, "to": 60, "file": "shots/01_a1b2c3.mp4", "source": { "clip": "clip_014.mov", "in": 2.4 } },
    { "id": "02", "name": "what it shows", "from": 60, "to": 150, "file": "shots/02_d4e5f6.mp4" }
  ],
  "marks": [{ "name": "a word, a step, a change in the music", "at": 72 }],
  "sound": [
    { "name": "finished mix", "file": "sound/mix.wav", "on": true },
    { "name": "voice", "file": "sound/voice.wav" }
  ]
}
```

`fps` may be a fraction such as `"30000/1001"`. At most one sound is `on`: the finished mix. A film without sound has no `sound` at all.

## Track.py

Optional: needs Python 3 with `numpy` and `opencv-python`. It finds a moving thing on every picture of a clip, measures how the camera moves, and fits a smooth path through both. That helps when something has to stay with a moving thing: a name beside a cyclist, or a patch that hides a licence plate.

```bash
python3 Track.py clip.mp4 --seeds "0:310,420 45:610,424 90:905,430" --hue 100-125 --size 40 --to track.json --sheet track.png
```

On Windows the command is `python`.

- `--seeds`: where the thing is on some pictures (picture number, then x and y in pixels), read from a sheet. The first and last seed are the first and last picture measured, so take them from the first and last picture on which it can be seen.
- `--hue 100-125` or `--hue 35-60,100-125`: its colours (OpenCV hues, 0 to 179; `170-8` runs over red). Or `--light`, or `--dark`.
- `--size`: about half its width in pixels. `--smooth` is 3 by default; higher is calmer.
- `track.json`: `pictures[n].found` (measured), `.smooth` (on the path), `.camera` (a 2x3 matrix from the first picture to this one), and `path` as if the camera had never moved.
- Look at the sheet before using the numbers: the circle has to sit on the thing on every picture. Existing files are never replaced.
