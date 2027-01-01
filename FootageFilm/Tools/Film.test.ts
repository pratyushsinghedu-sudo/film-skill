// Most tests make the fault a check exists for and prove that the check catches it. All pictures and sounds are made by ffmpeg here.
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

setDefaultTimeout(90000);
const SKILL = join(import.meta.dir, ".."), FILM = join(import.meta.dir, "Film.ts"), TRACK = join(import.meta.dir, "Track.py");
const dir = mkdtempSync(join(tmpdir(), "film test ")), at = (...p: string[]) => join(dir, ...p); // a folder name with spaces, on purpose
const sh = (cmd: string, args: string[]) => { const r = Bun.spawnSync([cmd, ...args]); return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() }; };
const film = (...args: string[]) => sh(process.execPath, [FILM, ...args]);
const json = (...args: string[]) => { const r = film(...args, "--json"); return { ...r, data: r.out ? JSON.parse(r.out) : null }; };
const make = (out: string, ...args: string[]) => { const r = sh("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args, out]); if (r.code) throw new Error(r.err); return out; };
const X264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p"];
const clip = (name: string, seconds: number, filter = "null", src = "testsrc2=s=320x180:r=25") => make(at(name), "-f", "lavfi", "-i", src, "-t", String(seconds), "-vf", filter, ...X264);
const wav = (name: string, seconds: number, expr: string, codec = "pcm_f32le") => make(at(name), "-f", "lavfi", "-i", `aevalsrc=${expr}:s=48000:c=stereo`, "-t", String(seconds), "-c:a", codec);
const plan = (name: string, change: (p: any) => void = () => {}) => {
  const p = { title: "Test & film", fps: 25, width: 320, height: 180, total: 75, shots: [{ id: "01", name: "first: one", from: 0, to: 25, file: "s1.mp4" }, { id: "02", name: "second", from: 25, to: 50, file: "s2.mp4" }, { id: "03", from: 50, to: 75, file: "s3.mp4" }], marks: [{ name: "a mark", at: 30 }], sound: [{ name: "finished mix", file: "mix.wav", on: true }, { name: "low", file: "low.wav" }, { name: "high", file: "high.wav" }] };
  change(p); writeFileSync(at(name), JSON.stringify(p)); return at(name);
};
/** Clips whose pictures carry their own number as brightness, the right half a little brighter than the left, so that a lost, doubled or turned picture cannot hide. */
const numbered = (name: string, first: number, ...codec: string[]) => make(at(name), "-f", "lavfi", "-i", `nullsrc=s=320x180:r=25:d=1,geq=lum='22+3*(N+${first})-2+4*gte(X,W/2)':cb=128:cr=128`, "-pix_fmt", "yuv420p", ...(codec.length ? codec : ["-c:v", "libx264", "-crf", "8"]));
const planes = (f: string) => { const b = Bun.spawnSync(["ffmpeg", "-nostdin", "-v", "error", "-i", f, "-vf", "extractplanes=y,scale=2:1:flags=area", "-fps_mode", "passthrough", "-f", "rawvideo", "-"]).stdout; return Array.from({ length: b.length / 2 }, (_, i) => [b[2 * i], b[2 * i + 1]]); };
const numbers = (f: string) => planes(f).map(([l, r]) => (r > l ? Math.round(((l + r) / 2 - 22) / 3) : -1));
const ALL = Array.from({ length: 75 }, (_, i) => i);

beforeAll(() => {
  clip("s1.mp4", 1); clip("s2.mp4", 1, "hue=h=90"); clip("s3.mp4", 1, "hue=h=200"); clip("m.mp4", 3);
  wav("low.wav", 3, "0.1*sin(440*2*PI*t)|0.1*sin(440*2*PI*t)"); wav("high.wav", 3, "0.05*sin(1200*2*PI*t)|0.05*sin(900*2*PI*t)");
  wav("mix.wav", 3, "0.1*sin(440*2*PI*t)+0.05*sin(1200*2*PI*t)|0.1*sin(440*2*PI*t)+0.05*sin(900*2*PI*t)");
  make(at("clean.mp4"), "-i", at("m.mp4"), "-i", at("mix.wav"), "-c:v", "copy", "-c:a", "aac", "-shortest"); numbered("n1.mp4", 0); numbered("n2.mp4", 25); numbered("n3.mp4", 50);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("folders: a new film gets all of them, what is there stays, and a second look counts the files", () => {
  const f = at("new film"); mkdirSync(join(f, "music"), { recursive: true }); writeFileSync(join(f, "music", "mine.mp3"), "keep me"); const first = json("folders", f); expect(first.code).toBe(0);
  expect(first.data.made).toEqual(["raw footage", "references", "logos", "voice", "working", "final export"]); expect(readdirSync(f)).toHaveLength(7); expect(readFileSync(join(f, "music", "mine.mp3"), "utf8")).toBe("keep me"); expect(film("folders", f).out).toContain("raw footage: empty, REQUIRED");
  copyFileSync(at("s1.mp4"), join(f, "raw footage", "a.mp4")); writeFileSync(join(f, "raw footage", "notes.txt"), "x"); writeFileSync(join(f, "stray.mov"), "x"); const again = json("folders", f).data; expect(again.made).toEqual([]); expect(again.fill[0].files).toBe(1); expect(again.others).toEqual(["stray.mov"]); expect(film("folders", at("s1.mp4")).code).toBe(2);
});

describe("the plan", () => {
  test("a good plan passes, also with the mark some Windows editors put in front", () => { const r = json("plan", plan("good.json")); expect(r.code).toBe(0); expect(r.data).toEqual({ faults: [], missing: [], note: "" }); writeFileSync(at("bom.json"), `\ufeff${readFileSync(at("good.json"), "utf8")}`); expect(film("plan", at("bom.json")).code).toBe(0); });
  test("holes, overlaps, a wrong total, twins, two sounds at once and lost marks are found", () => {
    const f = json("plan", plan("bad.json", (p) => { p.shots[1].from = 27; p.shots[2].from = 45; p.shots[2].id = "01"; p.total = 80; p.marks[0].at = 99; p.sound[1].on = true; p.sound[2].name = "LOW"; })).data.faults.join("\n");
    for (const word of ["a hole", "an overlap", 'shot "01" appears twice', 'sound "LOW" appears twice', "the plan says 80", "outside the film", "more than one sound"]) expect(f).toContain(word);
  });
  test("a shot with the wrong number of pictures is found, a file not made yet is only listed", () => {
    const r = json("plan", plan("late.json", (p) => { p.shots[0].to = 20; p.shots[1].from = 20; p.shots[2].file = "not there.mp4"; }));
    expect(r.code).toBe(1); expect(r.data.faults.join()).toContain("holds 25 pictures, the plan needs 20"); expect(r.data.missing).toHaveLength(1);
  });
  test("shots that would change their colours are refused by name", () => {
    make(at("old.mp4"), "-i", at("s1.mp4"), "-vf", "setparams=colorspace=smpte170m", ...X264); make(at("hdr.mp4"), "-i", at("s2.mp4"), "-vf", "setparams=color_trc=smpte2084:color_primaries=bt2020", ...X264);
    const r = json("plan", plan("label.json", (p) => { p.shots[0].file = "old.mp4"; p.shots[1].file = "hdr.mp4"; })); expect(r.code).toBe(1); expect(r.data.faults.join("\n")).toMatch(/shot 01 is labelled smpte170m[^]*shot 02 is labelled bt2020, smpte2084|shot 02 is labelled bt2020, smpte2084[^]*shot 01 is labelled smpte170m/);
  });
  test("a plan of the wrong shape is a wrong request, not a fault", () => { for (const [n, text] of [["a", "null"], ["b", '{"fps":25,"total":1,"shots":[null]}'], ["c", '{"fps":25,"total":1,"shots":[{"id":1,"from":0,"to":1}],"sound":[{"name":"x"}]}'], ["d", "{"]]) { writeFileSync(at(`${n}.json`), text); expect(film("plan", at(`${n}.json`)).code).toBe(2); } });
});

describe("check", () => {
  test("a clean film has no problems", () => { const r = json("check", at("clean.mp4"), "--plan", plan("good.json")); expect(r.data.problems).toEqual([]); expect(r.code).toBe(0); expect(r.data).toMatchObject({ pictures: 75, flashes: { n: 0 }, redFlashes: { n: 0 } }); expect(r.data.lufs).toBeLessThan(-10); });
  test("a still stretch, a black stretch and silence are listed with their times", () => {
    const f = make(at("still.mp4"), "-f", "lavfi", "-i", "testsrc2=s=320x180:r=25:d=3", "-f", "lavfi", "-i", "aevalsrc='if(between(t,1,2),0,0.2*sin(440*2*PI*t))':s=48000:d=3", "-vf", "loop=loop=20:size=1:start=20,trim=end_frame=75,drawbox=color=black:t=fill:enable='between(n,60,69)'", ...X264, "-c:a", "aac"), d = json("check", f).data;
    expect(d.still.join()).toMatch(/0\.8\d to 1\.6\d s/); expect(d.dark).toEqual(["2.40 to 2.80 s"]); expect(d.silent.join()).toMatch(/1\.0\d to (1\.9|2\.0)\d s/);
  });
  test("more than three flashes in a second are a problem, in brightness and in red alone", () => {
    const f = clip("strobe.mp4", 2, "null", "color=black:s=320x180:r=25,drawbox=color=white:t=fill:enable='lt(mod(n,4),2)'"), r = json("check", f); expect(r.code).toBe(1); expect(r.data.flashes.n).toBeGreaterThan(3); expect(r.data.problems.join()).toContain("flashes in one second");
    const red = json("check", clip("red.mp4", 2, "null", "color=0x7F7F7F:s=320x180:r=25,drawbox=color=red:t=fill:enable='lt(mod(n,4),2)'")); expect(red.data.flashes.n).toBe(0); expect(red.data.redFlashes.n).toBeGreaterThan(3); expect(red.code).toBe(1);
  });
  test("a missing picture, short sound and clipping are problems", () => {
    const loud = wav("loud.wav", 2, "1.2*sin(440*2*PI*t)|1.2*sin(440*2*PI*t)"), f = make(at("faults.mov"), "-i", clip("m2.mp4", 2.96), "-i", loud, "-c:v", "copy", "-c:a", "pcm_f32le"), p = json("check", f, "--plan", plan("good.json")).data.problems.join("\n");
    expect(p).toContain("74 pictures, the plan says 75"); expect(p).toContain("the sound ends at 2.00 s"); expect(p).toContain("the sound clips");
  });
  test("the wrong speed, late sound and a missing sound are problems", () => {
    const good = plan("good.json"), of = (f: string) => json("check", f, "--plan", good).data.problems.join("\n");
    expect(of(clip("fast.mp4", 2.5, "null", "testsrc2=s=320x180:r=30"))).toContain("runs at the wrong speed"); expect(of(at("m.mp4"))).toContain("the film has none");
    expect(of(make(at("after.mkv"), "-i", at("m.mp4"), "-itsoffset", "0.5", "-i", at("low.wav"), "-t", "3", "-c:v", "copy", "-c:a", "pcm_s16le"))).toContain("0.50 s after the picture");
    expect(of(make(at("short.mkv"), "-i", at("m.mp4"), "-i", wav("one.wav", 1, "0.1*sin(440*2*PI*t)|0.1*sin(440*2*PI*t)"), "-c:v", "copy", "-c:a", "pcm_s16le"))).toContain("the sound ends at 1.00 s");
  });
  test("a picture that jumps inside a shot is pointed out", () => { const f = clip("jump.mp4", 3, "null", "gradients=s=320x180:r=25:speed=0.005:seed=1:c0=gray:c1=black,drawbox=color=white:t=fill:enable='eq(n,37)'"); expect(json("check", f, "--plan", plan("nosound.json", (p) => { p.sound = []; })).data.look.join()).toContain("a sudden change inside shot 02 at 1.48 s"); });
});

test("diff names exactly what changed: a small thing, a colour, a sound, and not compression", () => {
  const big = "testsrc2=s=1280x720:r=25", a = clip("a.mp4", 3, "null", big), b = clip("b.mp4", 3, "drawbox=x=400:y=240:w=12:h=12:color=white:t=fill:enable='between(n,30,34)'", big), c = make(at("c.mp4"), "-i", a, "-c:v", "libx264", "-crf", "20", "-preset", "veryfast");
  const r = json("diff", a, b, "--plan", plan("good.json")).data; expect(r.spans).toEqual(["1.20 to 1.40 s, shot 02"]); expect(r.shots).toEqual(["02"]); expect(r.sound.same).toBe(true); expect(json("diff", a, c).data.changed).toBe(0);
  expect(json("diff", at("m.mp4"), clip("turned.mp4", 3, "hue=h=90")).data.changed).toBe(75); expect(film("diff", a, at("s1.mp4")).code).toBe(1);
  make(at("other.mp4"), "-i", at("m.mp4"), "-f", "lavfi", "-i", "aevalsrc=0.1*sin(440*2*PI*t)+0.05*sin(1200*2*PI*t)+0.02*sin(3000*2*PI*t)*between(t\\,1\\,1.5)|0.1*sin(440*2*PI*t)+0.05*sin(900*2*PI*t):s=48000:d=3", "-c:v", "copy", "-c:a", "aac", "-shortest");
  const s = json("diff", at("clean.mp4"), at("other.mp4")).data; expect(s.changed).toBe(0); expect(s.sound.same).toBe(false); expect(s.sound.where.join()).toMatch(/^(0\.9|1\.0) to 1\.[56] s$/); expect(json("diff", at("m.mp4"), at("clean.mp4")).data.sound.where).toEqual(["only the second has sound"]);
});

test("originals: a changed, a missing and a new file are noticed in every folder, and the list is never replaced", () => {
  mkdirSync(at("raw", "day 1"), { recursive: true }); mkdirSync(at("music")); for (const f of ["one.mp4", "two.mp4"]) copyFileSync(at("s1.mp4"), at("raw", "day 1", f)); copyFileSync(at("low.wav"), at("music", "song.wav")); const list = at("list.json"), save = () => json("originals", "save", at("raw"), at("music"), "--list", list), check = () => json("originals", "check", "--list", list);
  expect(save().data.listed).toBe(3); expect(check().code).toBe(0); expect(save().code).toBe(2);
  appendFileSync(at("raw", "day 1", "one.mp4"), "x"); rmSync(at("raw", "day 1", "two.mp4")); writeFileSync(at("raw", "logo.png"), "new"); appendFileSync(at("music", "song.wav"), "x");
  const r = check(); expect(r.code).toBe(1); expect(r.data).toMatchObject({ same: 0, changed: ["raw/day 1/one.mp4", "music/song.wav"], missing: ["raw/day 1/two.mp4"], added: ["raw/logo.png"] }); writeFileSync(at("broken.json"), "{}"); expect(film("originals", "check", "--list", at("broken.json")).code).toBe(2);
});

test("catalog finds identical copies, HDR, silent clips and broken files, and names what it did not look at", () => {
  mkdirSync(at("shoot")); for (const f of ["a.mp4", "b.mp4"]) copyFileSync(at("s1.mp4"), at("shoot", f)); writeFileSync(at("shoot", "broken.mov"), "not a film"); copyFileSync(at("mix.wav"), at("shoot", "talk.wav")); make(at("shoot", "tape.mpg"), "-f", "lavfi", "-i", "testsrc2=s=320x180:r=25:d=1"); writeFileSync(at("shoot", "notes.txt"), "x"); make(at("shoot", "phone.mp4"), "-i", at("s2.mp4"), "-vf", "setparams=color_trc=arib-std-b67:color_primaries=bt2020", ...X264);
  const r = json("catalog", at("shoot"), "--to", at("catalog.json")), row = (f: string) => r.data.clips.find((q: any) => q.file === f);
  expect(r.data.clips).toHaveLength(6); expect(r.data.others).toEqual(["notes.txt"]); expect(row("a.mp4")).toMatchObject({ width: 320, height: 180, fps: 25, sound: false }); expect(row("b.mp4").notes.join()).toContain("same as a.mp4"); expect(row("broken.mov").notes.join()).toContain("cannot be read"); expect(row("phone.mp4").notes.join()).toContain("HDR"); expect(row("tape.mpg").notes).toEqual(["no sound"]); expect(row("talk.wav").seconds).toBeCloseTo(3, 1); expect(existsSync(at("catalog.json"))).toBe(true);
});

test("sheets: two clips of the same name stay apart, odd folder names work, and nothing is promised that is not there", () => {
  for (const d of ["card 1", "card 2"]) { mkdirSync(at(d)); copyFileSync(at(d === "card 1" ? "s1.mp4" : "s2.mp4"), at(d, "C0001.mp4")); } const out = at("100% sheets"), go = (d: string, ...x: string[]) => json("sheet", at(d, "C0001.mp4"), "--to", out, ...x);
  const s = [...go("card 1", "--every", "5", "--cols", "2", "--rows", "2").data, ...go("card 2", "--every", "5", "--cols", "2", "--rows", "2").data, ...go("card 1", "--at", "0,0.5").data]; expect(new Set(s).size).toBe(6); for (const f of s) expect(existsSync(f)).toBe(true); expect(readdirSync(out)).toHaveLength(6);
  expect(go("card 1", "--at", "0.5,99").code).toBe(2); expect(go("card 1", "--from", "50").code).toBe(2);
});

describe("delivery", () => {
  const three = (name: string, files: string[], sound = false) => plan(name, (p) => { p.shots.forEach((s: any, i: number) => (s.file = files[i])); if (!sound) p.sound = []; });
  test("an export keeps every picture in order, whatever else is in the shot files", () => {
    make(at("talk.mp4"), "-i", at("n1.mp4"), "-f", "lavfi", "-i", "sine=440:r=48000:d=1.4", "-c:v", "copy", "-c:a", "aac"); numbered("other codec.mov", 25, "-c:v", "mpeg4", "-q:v", "1"); make(at("sound first.mp4"), "-f", "lavfi", "-i", "sine=440:r=48000:d=1", "-i", at("n3.mp4"), "-map", "0:a", "-map", "1:v", "-c:v", "copy", "-c:a", "aac");
    make(at("side.mp4"), "-i", at("n2.mp4"), "-vf", "transpose=1", "-c:v", "libx264", "-crf", "4", "-pix_fmt", "yuv420p"); make(at("turned.mp4"), "-display_rotation", "90", "-i", at("side.mp4"), "-c", "copy");
    const go = (name: string, files: string[], as = "master") => { const r = film("export", three(`${name}.json`, files), "--to", at("out", `${name}.mp4`), "--as", as); expect(r.err).toBe(""); expect(numbers(at("out", `${name}.mp4`))).toEqual(ALL); };
    go("plain", ["n1.mp4", "n2.mp4", "n3.mp4"]); go("mixed", ["talk.mp4", "other codec.mov", "sound first.mp4"]); go("rotated", ["n1.mp4", "turned.mp4", "n3.mp4"], "web");
  });
  test("an export has the right labels and sound, and never replaces a file", () => {
    const p = plan("good.json"), out = at("out", "film.mp4"), r = json("export", p, "--to", out, "--as", "review"); expect(r.err).toBe(""); expect(r.data).toMatchObject({ pictures: 75, width: 320, height: 180, colour: "bt709", sound: true, note: "" });
    expect(json("check", out, "--plan", p).data.problems).toEqual([]); const again = film("export", p, "--to", out, "--as", "review"); expect(again.code).toBe(2); expect(again.err).toContain("already exists");
    expect(json("export", p, "--to", at("out", "big.mp4"), "--as", "4k").data).toMatchObject({ width: 3840, height: 2160, pictures: 75 }); expect(film("export", p, "--to", at("out", "film.mov"), "--as", "web").code).toBe(2);
    expect(film("export", p, "--to", at("out", "small.mp4"), "--as", "web").code).toBe(0); expect(json("diff", out, at("out", "small.mp4"), "--limit", "24").data).toMatchObject({ changed: 0, sound: { same: true } });
    expect(json("export", plan("quiet.json", (q) => { q.sound[0].on = false; }), "--to", at("out", "quiet.mp4"), "--as", "web").data).toMatchObject({ sound: false, note: "no sound is switched on, so the film is silent" });
  });
  test("an export keeps the colours of shots without a label", () => { const p = plan("good.json"), out = at("colour.mp4"); expect(film("export", p, "--to", out, "--as", "master").code).toBe(0); const mean = (f: string) => planes(f)[0]; mean(out).forEach((v, i) => expect(Math.abs(v - mean(at("s1.mp4"))[i])).toBeLessThanOrEqual(1)); });
  test("an export waits until every shot is there", () => { const r = film("export", plan("late.json", (p) => { p.shots[2].file = "gone.mp4"; }), "--to", at("no.mp4"), "--as", "master"); expect(r.code).toBe(1); expect(r.err).toContain("gone.mp4"); expect(existsSync(at("no.mp4"))).toBe(false); });
  test("the pack rebuilds the film, and only tracks are switched off, never clips", () => {
    const p = plan("pack.json", (q) => { q.title = "Test & film\u000b"; }), out = at("made.mp4"); expect(film("export", p, "--to", out, "--as", "master").code).toBe(0); const r = json("pack", p, "--to", at("the pack"), "--film", out); expect(r.err).toBe(""); expect(r.data).toMatchObject({ shots: 3, sounds: 3, comparedWithFilm: true });
    const x = readFileSync(at("the pack", "timeline.xml"), "utf8"); expect(x).toContain("<name>Test &amp; film</name>"); expect(readdirSync(at("the pack", "shots"))).toEqual(["01 first one.mp4", "02 second.mp4", "03.mp4"]);
    expect([...x.matchAll(/<clipitem.*?<enabled>(\w+)<\/enabled>/gs)].every((m) => m[1] === "TRUE")).toBe(true); expect([...x.matchAll(/<\/clipitem><enabled>(\w+)<\/enabled>/g)].map((m) => m[1])).toEqual(["TRUE", "TRUE", "FALSE", "FALSE", "FALSE", "FALSE"]);
    expect(film("pack", p, "--to", at("the pack")).code).toBe(2); expect(film("pack", p, "--to", at("wrong pack"), "--film", clip("green.mp4", 3, "hue=h=120")).code).toBe(1); expect(existsSync(at("wrong pack"))).toBe(false); expect(film("pack", p, "--to", at("no pack"), "--film", at("nofilm.mp4")).code).toBe(2); expect(existsSync(at("no pack"))).toBe(false);
  });
  test("tracks that do not add up to the mix are noticed", () => {
    const good = json("stems", at("mix.wav"), at("low.wav"), at("high.wav")); expect(good.code).toBe(0); expect(good.data.steps).toBeLessThan(1);
    const bad = json("stems", at("mix.wav"), wav("quiet.wav", 3, "0.01*sin(440*2*PI*t)|0.01*sin(440*2*PI*t)"), at("high.wav")); expect(bad.code).toBe(1); expect(bad.data.level).toBeLessThan(-3);
  });
});

test("a wrong request is refused in words, also through a link and with node", () => {
  for (const a of [["check", at("m.mp4"), "--Plan", "x"], ["check", at("m.mp4"), at("s1.mp4")], ["diff", at("m.mp4")], ["nonsense"], ["sheet", at("m.mp4")]]) expect(film(...a).code).toBe(2); expect(film("--help").code).toBe(0);
  symlinkSync(import.meta.dir, at("link"), "junction"); const node = Bun.which("node"); if (node && Number(sh(node, ["--version"]).out.slice(1).split(".")[0]) >= 23) expect(sh(node, [at("link", "Film.ts"), "check", at("nosuch.mp4")]).code).toBe(2);
});

const python = ["python3", "python"].find((p) => { try { return sh(p, ["-B", TRACK, "--ready"]).code === 0; } catch { return false; } });
test.skipIf(!python)("Track.py follows a thing in front of a moving camera, also in a turned clip, and overwrites nothing", () => {
  // a red square that wanders sideways in front of a blurred noise wall, filmed by a camera that drifts 2 pixels right and 1 down per picture
  make(at("wall.png"), "-f", "lavfi", "-i", "nullsrc=s=1000x700:d=0.04,geq=lum='random(1)*255':cb=128:cr=128,gblur=sigma=5,eq=contrast=6", "-frames:v", "1");
  make(at("moving.mp4"), "-loop", "1", "-framerate", "25", "-i", at("wall.png"), "-f", "lavfi", "-i", "color=red:s=40x40:r=25", "-t", "1", "-filter_complex", "[0]crop=800:500:'2*n':n[w];[w][1]overlay=x='100+20*n':y='200+30*sin(n/4)':shortest=1", ...X264);
  const go = (f: string, seeds: string, to: string) => sh(python!, ["-B", TRACK, at(f), "--seeds", seeds, "--hue", "170-8", "--size", "24", "--to", at(to), "--sheet", at(`${to}.png`)]), r = go("moving.mp4", "0:140,227 12:380,217 24:620,219", "track हि.json"); expect(r.err).toBe(""); expect(r.code).toBe(0);
  const t = JSON.parse(readFileSync(at("track हि.json"), "utf8")); expect(existsSync(at("track हि.json.png"))).toBe(true);
  for (let n = 0; n < 25; n++) { const [x, y] = t.pictures[n].smooth, c = t.pictures[n].camera; expect(Math.hypot(x - (139.5 + 20 * n), y - (219.5 + 30 * Math.sin((n + 1) / 4)))).toBeLessThan(4); expect(Math.hypot(c[0][2] + 2 * n, c[1][2] + n)).toBeLessThan(3); }
  expect(go("moving.mp4", "0:140,227 24:620,219", "moving.mp4").code).toBe(2); expect(film("check", at("moving.mp4")).code).toBe(0);
  make(at("lying.mp4"), "-i", at("moving.mp4"), "-vf", "transpose=1", ...X264); make(at("upright.mp4"), "-display_rotation", "90", "-i", at("lying.mp4"), "-c", "copy"); expect(go("upright.mp4", "0:140,227 12:380,217 24:620,219", "up.json").out).toContain("found on 25 of 25");
});

describe("the skill itself", () => {
  const texts = ["SKILL.md", "Setup.md", ...["Intents", "References", "Tools"].flatMap((d) => readdirSync(join(SKILL, d)).filter((f) => f.endsWith(".md")).map((f) => `${d}/${f}`))];
  test("every job of a film names skills to look for and what to do without them", () => { const s = json("skills").data; expect(s.length).toBeGreaterThan(8); for (const q of s) { expect(q.installed.length + q.missing.length).toBeGreaterThan(0); expect(q.without.length).toBeGreaterThan(10); } });
  test("none of the usual style words stands in it (a first net, it does not replace reading)", () => {
    const style = /#[0-9a-f]{6}\b|\b(cinematic|neon|retro|vintage|vaporwave|cyberpunk|minimalist|grunge|glitch|lo-?fi|techno|trap|orchestral|synthwave|drum and bass|helvetica|futura|montserrat|roboto|bebas|teal and orange|moody|epic|gritty)\b/i;
    for (const f of texts) { const hit = readFileSync(join(SKILL, f), "utf8").split(/\r?\n/).map((l, i) => [i + 1, l] as const).filter(([, l]) => style.test(l)); expect({ file: f, hit }).toEqual({ file: f, hit: [] }); }
  });
});
