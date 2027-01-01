# Craft

Faults that really happened while films were made this way, and what holds since then. They are about workmanship. None of them says what a film should look or sound like.

## Footage

- **Whole pictures only.** The film's frame rate follows most of the clips and the place where it is shown. A clip with twice that rate stays even at half speed (every picture) and at full speed (every second one). Any speed in between repeats or skips pictures: the movement stutters, and measured places slip. For faster speeds, average the skipped pictures, but look at quick movement first: averaging can show a person twice.
- **Look at the pictures around every in and out point.** What can spoil a shot sits within a few pictures: a jolt, a hand that opens, somebody walking in, a glance into the camera that nobody wanted. Write the limit down beside the shot, so that a later version with another length does not run into it.
- **Say where the picture stands still.** Stretches without movement were the first complaint about a first cut. `FILM check` lists them. Each one was either approved in the storyboard or is named in the report.
- **Tall and wide clips in one film** can be cropped, framed, put side by side, or become one version per shape. The person chooses, on their own clips.
- **Screen recordings often change their frame rate** while they run; `FILM catalog` says so. Turn them into a steady rate first (`ffmpeg -i in.mp4 -vf fps=30 …`, with the film's rate), or movement jumps. Small text has to be readable at the size the film is shown.
- **AI-made clips are checked picture by picture** for hands, faces, lettering and things that change between pictures. Some platforms ask that realistic ones are labelled: the final checklist says so.
- **Mixed sources rarely match.** Size, sharpness, colour and noise differ between a camera, a screen and a stock library. Put them side by side in the test of stage 5.
- **Generated in-between pictures wobble.** They move in blocks. Steady them on something fixed in the background, never on leaves, water or a crowd.
- **The poorest clip decides the look.** A look that was tuned on the best camera fell apart on phone clips and in dark rooms. It belongs in the test of stage 5.

## Timing

- **One file holds all timing.** Picture, sound and graphics read `plan.json`. Every second copy of a time went out of date.
- **Tie everything drawn into a shot to the time in its clip, not to the picture number in the film.** Shots change their length between versions, and whatever is tied to film numbers then sits in the wrong place.
- **Give every item in a row an end.** The last name in a list was timed as if it stood for ever and could hardly be read.
- **Count how long a word stands complete.** Not how long it is on screen while it comes in and goes out.
- **If the film is cut to music, check the beat over many bars.** A tempo finder reported one and a half times the true tempo. A wrong grid drifts; the right one still fits after eighty bars.

## Drawing on moving footage

- **Measure, never guess.** Anything that has to stay with a moving thing follows measured places: where the thing is on each picture and how the camera moved (`Tools/Track.py`). Then look at the first, the middle and the last picture at full size.
- **The ends of a path are where it breaks.** A label went out one picture before the cut, because the measured path ended early. Another started in the middle of nowhere, because its object came in from outside the frame: such a path has to begin outside the frame too.
- **What passes behind a person disappears behind them** and comes back at their edge, not on their clothes.
- **Leave empty room around every soft edge.** At the border of its own layer it is cut off in a straight line. That was found twice, once only after the final export.
- **Lines on floating-point pictures are not smoothed** by OpenCV. Draw on 8 bit, or four times larger and scale down.
- **A blurred mask draws a dark outline** round hair and skin. Remove the background's share from the edge instead.

## Colour

- **HDR clips are converted before anything else.** Many phones record them, and joined with ordinary clips they come out pale or wrong. `FILM catalog` names them. One way, with an ffmpeg that has `zscale`:

  ```bash
  ffmpeg -i "clip.mov" -vf "zscale=t=linear:npl=300,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p" -c:v libx264 -crf 14 "working/clip bt709.mp4"
  ```

  Compare a picture with what the phone shows. `npl` sets the brightness, and a higher one is darker: on one clip 203 washed out the bright ground, and 400 kept it. Very strong colours can shift.
- **Limit a colour after the contrast step.** Contrast brings colour back into dark parts, and with it the cast that was just removed.
- **Darken by brightness, not channel by channel.** A curve on each colour channel bleached lit skin.
- **A colour table can hold "not a number" for pure black.** Look for it once, and use a new cache folder after every change of a colour recipe.

## Sound

- **A recorded sound arrives late,** 0.03 to 0.10 s after its file begins. Put its loudest instant, not its start, on the picture it belongs to. One picture of error is the limit.
- **Leave room for the first instant of any loud sound.** Low tones on the same instant use up the headroom, and the limiter flattens it. A few hundredths of a second later they do not.
- **Everything else steps back while somebody speaks.** Whether the words can be understood is tested on a small speaker.
- **Measure on a small speaker too:** one channel, without the lows. What leads in the studio can vanish on a phone.
- **Encoding raises the peak,** by up to 0.7 dB in one film. Set the limiter so that the encoded file stays below -1 dB true peak.
- **Separate tracks must add up to the mix.** Tracks that were scaled down to avoid clipping came out 22 dB too quiet. Give each track the limiter's own volume curve, and prove it with `FILM stems`.
- **Speech recognition invents sentences in music** ("thanks for watching"). They are not lyrics. Do check the real words of a song, in every language: one held a line that did not suit the audience.
- **A new sound changes only its own moment.** `FILM diff` between the old and the new film shows where the sound differs: only there.

## Versions

- **Name every shot file after a fingerprint** of everything that made it: its rows in the plan, its code, its input files. A change then redoes only what it touched, and equal names prove that nothing else moved. Large intermediate files belong in the fingerprint, so keep the script that makes them again.
- **Before changing anything, keep the code of the approved version** in a folder of its own, and test that it still gives the same file names.
- **After every redraw, run `FILM diff`.** Only the pictures that were meant to change may be on the list.
- **Noise that is added hides repeated pictures.** Look for repeats before it is added, against the original clip.

## Rendering

- **Join shots with `FILM export`,** or compare the result with the shots. Joining files directly lost, doubled and froze pictures without a word, and the number of pictures was still right.
- **Long renders run in the background,** a few shots at a time, one file per shot. An interruption then costs one shot, not the film.
- **A laptop on battery is several times slower.** Ask for the plug, and for the computer to stay awake, before a long render. Look at the free disk space first.

## Checks

- **Check the checker.** A measurement kept reporting a fault after its repair: it was measuring the edge of a logo. Try every new measurement on a before and an after that you have looked at.
- **Measured is not heard, and stills are not playback.** Say so in every report, and ask the person to watch once with sound.
- **Reviewers are expensive.** Four reviewers on one short film used about a million tokens. Measure first, let one or two fresh pairs of eyes look, and agree on more only when it is worth it.
- **Most findings are real, but not all are worth a repair.** Let someone try to disprove each one before anything is changed.
