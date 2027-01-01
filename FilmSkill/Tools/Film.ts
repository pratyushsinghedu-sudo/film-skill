#!/usr/bin/env bun
// Film.ts: the checks and chores every film needs, and no look of any kind. Needs ffmpeg and ffprobe (5.1 or later) on the PATH.
// Runs with bun, or with node 22.18 and later. Help: Film.help.md, or run it without arguments.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { constants, copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const MEDIA = new Set(".mp4 .mov .m4v .mkv .avi .mts .m2ts .ts .mxf .webm .3gp .mpg .mpeg .m2v .vob .wmv .dv .flv .mod .tod .ogv .wav .mp3 .m4a .aac .flac .ogg .opus .wma .caf .amr .aif .aiff".split(" "));
const HERE = dirname(fileURLToPath(import.meta.url));

type Shot = { id: string; name?: string; from: number; to: number; file?: string; [k: string]: unknown };
type Track = { name: string; file: string; on?: boolean };
type Plan = { title?: string; fps: number | string; width?: number; height?: number; total: number; shots: Shot[]; marks?: { name: string; at: number }[]; sound?: Track[] };
class Stop extends Error {} // the request was wrong: message only, exit 2

// ---------------------------------------------------------------- running ffmpeg
function run(cmd: string, args: string[], onData?: (b: Buffer) => void): Promise<{ code: number; out: Buffer; err: string }> {
  return new Promise((done, fail) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] }), out: Buffer[] = [], err: Buffer[] = [];
    p.stdout.on("data", (b: Buffer) => (onData ? onData(b) : out.push(b)));
    p.stderr.on("data", (b: Buffer) => err.push(b));
    p.on("error", () => fail(new Stop(`${cmd} did not start. Is it installed and on the PATH?`)));
    p.on("close", (code) => done({ code: code ?? 1, out: Buffer.concat(out), err: Buffer.concat(err).toString("utf8") }));
  });
}
const lastWords = (err: string) => err.trim().split("\n").slice(-3).join(" | ");
async function must(cmd: string, args: string[]) {
  const r = await run(cmd, args);
  if (r.code) throw new Error(`${cmd} failed: ${lastWords(r.err)}`);
  return r;
}
async function pool<T, R>(items: T[], n: number, work: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) { const i = next++; out[i] = await work(items[i]); } }));
  return out;
}
/** Every picture of a video as raw bytes, one at a time, so a long film never has to fit in memory. */
async function pictures(file: string, filter: string, bytes: number, each: (b: Buffer, i: number) => void): Promise<number> {
  let rest: Buffer = Buffer.alloc(0), n = 0;
  const r = await run("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-map", "0:v:0", "-vf", filter, "-fps_mode", "passthrough", "-f", "rawvideo", "-"], (b) => {
    rest = rest.length ? Buffer.concat([rest, b]) : b;
    let at = 0;
    for (; rest.length - at >= bytes; at += bytes) each(rest.subarray(at, at + bytes), n++);
    rest = rest.subarray(at);
  });
  if (!n) throw new Error(`no pictures could be read from ${file}: ${r.err.trim().split("\n")[0] ?? ""}`);
  return n;
}
/** How many pictures really come out of a file, and what the decoder complained about. The number in the file's header can be wrong. */
async function decode(file: string): Promise<{ n: number; errors: string[] }> {
  const r = await run("ffmpeg", ["-nostdin", "-v", "error", "-progress", "pipe:1", "-i", file, "-map", "0:v:0", "-fps_mode", "passthrough", "-f", "null", "-"]);
  return { n: Number([...r.out.toString("utf8").matchAll(/^frame=\s*(\d+)/gm)].at(-1)?.[1] ?? 0), errors: r.err.trim() ? r.err.trim().split("\n") : [] };
}

// ---------------------------------------------------------------- what a file is
const rate = (s: string | number | undefined) => { const [a, b] = String(s ?? 0).split("/").map(Number); return b ? a / b : a || 0; };
const clock = (s?: string) => { const m = /^(\d+):(\d+):([\d.]+)/.exec(s ?? ""); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0; };
type Facts = { file: string; width: number; height: number; turned: boolean; fps: number; variable: boolean; codec: string; space: string; transfer: string; primaries: string; range: string; videoSeconds: number; audioSeconds: number; audioStart: number; channels: number; sampleRate: number; bits: number };
async function facts(file: string): Promise<Facts> {
  if (!existsSync(file)) throw new Stop(`no such file: ${file}`);
  const r = await run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]);
  let j: any = {}; try { j = JSON.parse(r.out.toString("utf8")); } catch { /* unreadable, handled below */ }
  const v = j.streams?.find((s: any) => s.codec_type === "video" && s.disposition?.attached_pic !== 1), a = j.streams?.find((s: any) => s.codec_type === "audio");
  if (r.code || (!v && !a)) throw new Error(`${basename(file)} cannot be read: ${r.err.trim().split("\n")[0] || "no picture and no sound"}`);
  const angle = v ? Number(v.side_data_list?.find((d: any) => d.rotation !== undefined)?.rotation ?? v.tags?.rotate ?? 0) : 0, side = Math.abs(angle) % 180 === 90;
  const total = Number(j.format?.duration ?? 0), secs = (s: any) => (s ? Number(s.duration) || clock(s.tags?.DURATION) || total : 0);
  return {
    file, width: v ? (side ? v.height : v.width) : 0, height: v ? (side ? v.width : v.height) : 0, turned: angle % 360 !== 0,
    fps: rate(v?.avg_frame_rate) || rate(v?.r_frame_rate), variable: !!v && /mov|mp4|matroska|webm/.test(j.format?.format_name ?? "") && [1, 2].every((k) => Math.abs(rate(v.r_frame_rate) / rate(v.avg_frame_rate) - k) > 0.02), // twice as fast only means interlaced
    codec: v?.codec_name ?? a?.codec_name ?? "", space: v?.color_space ?? "", transfer: v?.color_transfer ?? "", primaries: v?.color_primaries ?? "", range: v?.color_range ?? "",
    videoSeconds: secs(v), audioSeconds: secs(a), audioStart: a && v ? Number(a.start_time ?? 0) - Number(v.start_time ?? 0) : 0,
    channels: Number(a?.channels ?? 0), sampleRate: Number(a?.sample_rate ?? 0), bits: Number(a?.bits_per_sample || a?.bits_per_raw_sample || 0),
  };
}
const HDR = new Set(["smpte2084", "arib-std-b67"]), PLAIN = new Set(["", "unknown", "reserved", "bt709"]);
/** Labels that say a picture is not ordinary BT.709. Joined to other shots as it is, its colours would shift. */
function strange(x: Facts): string {
  return [...new Set([...[x.space, x.primaries].filter((l) => !PLAIN.has(l)), ...(PLAIN.has(x.transfer) || ["smpte170m", "iec61966-2-1"].includes(x.transfer) ? [] : [x.transfer]), ...(x.range === "pc" ? ["full range"] : [])])].join(", ");
}
function files(dir: string): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new Stop(`no such folder: ${dir}`);
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith(".") && !/^(thumbs\.db|desktop\.ini)$/i.test(e.name))
    .map((e) => join(e.parentPath ?? (e as any).path, e.name)).sort();
}
const hash = (file: string) => new Promise<string>((ok, no) => { const h = createHash("sha256"); createReadStream(file).on("data", (b) => h.update(b)).on("end", () => ok(h.digest("hex"))).on("error", no); });
const neverOver = (file: string) => { if (existsSync(file)) throw new Stop(`${file} already exists. Nothing is ever overwritten: choose a new name.`); };
const copyNew = (from: string, to: string) => { neverOver(to); copyFileSync(from, to, constants.COPYFILE_EXCL); };
const save = (file: string, data: unknown) => { neverOver(file); mkdirSync(dirname(resolve(file)), { recursive: true }); writeFileSync(file, JSON.stringify(data, null, 1), { flag: "wx" }); };
const readJson = (file: string, what: string) => { if (!existsSync(file)) throw new Stop(`no such ${what}: ${file}`); try { return JSON.parse(readFileSync(file, "utf8").replace(/^\ufeff/, "")); } catch (e) { throw new Stop(`${file} is not valid JSON: ${(e as Error).message}`); } };
const slash = (p: string) => p.split(sep).join("/");
const clean = (s: string) => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/[. ]+$/, "").trim();
const s2 = (n: number) => n.toFixed(2);

// ---------------------------------------------------------------- the plan: the one place that holds all timing
function readPlan(file: string): { plan: Plan; dir: string; fps: number } {
  const plan: Plan = readJson(file, "plan"), bad = (why: string) => new Stop(`${file}: ${why}`);
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.shots) || !plan.shots.length || !(rate(plan.fps) > 0) || !Number.isInteger(plan.total)) throw bad('it needs "fps", "total" (whole pictures) and a list of "shots"');
  for (const s of plan.shots) { if (!s || typeof s !== "object" || s.id === undefined || typeof s.from !== "number" || typeof s.to !== "number" || (s.file !== undefined && typeof s.file !== "string")) throw bad('every shot needs "id", "from" and "to", and "file" as text once it exists'); s.id = String(s.id); }
  for (const t of plan.sound ?? []) if (!t || typeof t.name !== "string" || typeof t.file !== "string") throw bad('every sound needs "name" and "file"');
  return { plan, dir: dirname(resolve(file)), fps: rate(plan.fps) };
}
const shotName = (s: Shot) => clean(`${s.id}${s.name ? ` ${s.name}` : ""}`);
function planFaults(plan: Plan): string[] {
  const bad: string[] = []; let at = 0;
  const twins = (what: string, names: string[]) => { const seen = new Set<string>(); for (const n of names) { const k = n.toLowerCase(); if (!k) bad.push(`a ${what} has a name that leaves no file name`); else if (seen.has(k)) bad.push(`${what} "${n}" appears twice`); seen.add(k); } };
  twins("shot", plan.shots.map((s) => clean(s.id))); twins("sound", (plan.sound ?? []).map((t) => clean(t.name)));
  for (const s of plan.shots) {
    if (!Number.isInteger(s.from) || !Number.isInteger(s.to) || s.to <= s.from) bad.push(`shot ${s.id} runs from ${s.from} to ${s.to}: whole pictures, and at least one`);
    if (s.from !== at) bad.push(`shot ${s.id} starts at picture ${s.from}, but the one before it ends at ${at}: ${s.from > at ? "a hole" : "an overlap"}`);
    at = s.to;
  }
  if (at !== plan.total) bad.push(`the shots end at picture ${at}, the plan says ${plan.total}`);
  for (const m of plan.marks ?? []) if (!(m?.at >= 0 && m.at <= plan.total)) bad.push(`mark "${m?.name}" at ${m?.at} lies outside the film`);
  if ((plan.sound ?? []).filter((t) => t.on).length > 1) bad.push("more than one sound is switched on: only the finished mix may be");
  return bad;
}
const quietly = (plan: Plan) => (plan.sound?.length && !plan.sound.some((t) => t.on) ? "no sound is switched on, so the film is silent" : "");
async function planFiles(plan: Plan, dir: string, fps: number): Promise<{ bad: string[]; missing: string[] }> {
  const bad: string[] = [], missing: string[] = []; let size = plan.width && plan.height ? `${plan.width}x${plan.height}` : "";
  await pool(plan.shots, 4, async (s) => {
    if (!s.file) { missing.push(`shot ${s.id} has no file yet`); return; }
    const f = resolve(dir, s.file); if (!existsSync(f)) { missing.push(`shot ${s.id}: ${s.file}`); return; }
    try {
      const x = await facts(f), d = await decode(f), say = (t: string) => bad.push(`shot ${s.id} ${t}`), mine = `${x.width}x${x.height}`; if (!x.width) { say("has no picture"); return; }
      if (d.errors.length) say(`does not decode cleanly: ${d.errors[0]}`);
      if (d.n !== s.to - s.from) say(`holds ${d.n} pictures, the plan needs ${s.to - s.from}`);
      if (Math.abs(x.fps - fps) > 0.01) say(`runs at ${s2(x.fps)} pictures per second, the plan at ${s2(fps)}`);
      size ||= mine; if (mine !== size) say(`is ${mine}, the film ${size}`); if (x.width % 2 || x.height % 2) say(`is ${mine}: both sides have to be even numbers`);
      if (strange(x)) say(`is labelled ${strange(x)}: turn it into BT.709, limited range, or its colours shift in the film`);
    } catch (e) { bad.push(`shot ${s.id}: ${(e as Error).message}`); }
  });
  for (const t of plan.sound ?? []) {
    const f = resolve(dir, t.file), want = plan.total / fps; if (!existsSync(f)) { missing.push(`sound "${t.name}": ${t.file}`); continue; }
    try { const x = await facts(f); if (!x.audioSeconds) bad.push(`sound "${t.name}" holds no sound`); else if (Math.abs(x.audioSeconds - want) > 1 / fps) bad.push(`sound "${t.name}" lasts ${s2(x.audioSeconds)} s, the film ${s2(want)} s`); } catch (e) { bad.push(`sound "${t.name}": ${(e as Error).message}`); }
  }
  return { bad, missing };
}
async function wholePlan(file: string) {
  const { plan, dir, fps } = readPlan(file), first = planFaults(plan), f = first.length ? { bad: [], missing: [] } : await planFiles(plan, dir, fps), all = [...first, ...f.bad, ...f.missing.map((m) => `${m} is not there`)];
  if (all.length) throw new Error(`the plan is not ready:\n  ${all.join("\n  ")}`);
  return { plan, dir, fps };
}
const shotAt = (plan: Plan | null, i: number) => { const s = plan?.shots.find((q) => i >= q.from && i < q.to); return s ? `, shot ${s.id}` : ""; };
/** Runs of pictures as readable times. */
function spans(hit: number[], fps: number, plan: Plan | null, least = 1): string[] {
  const out: string[] = [];
  for (let i = 0; i < hit.length; ) { let j = i; while (j + 1 < hit.length && hit[j + 1] === hit[j] + 1) j++; if (j - i + 1 >= least) out.push(`${s2(hit[i] / fps)} to ${s2((hit[j] + 1) / fps)} s${shotAt(plan, hit[i])}`); i = j + 1; }
  return out;
}
const fit = (x: Facts, long: number) => { const k = long / Math.max(x.width, x.height), e = (v: number) => Math.max(2, Math.round((v * k) / 2) * 2); return [e(x.width), e(x.height)]; };

// ---------------------------------------------------------------- check: everything about a finished file that can be measured
const LINEAR = Float32Array.from({ length: 256 }, (_, v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
/** Counts pairs of opposite changes over a quarter of the picture, by the usual rules for flashing: one for brightness, one for strong red. */
function flashCounter(N: number) {
  const ref = new Float32Array(N), dir = new Int8Array(N), rref = new Float32Array(N), rdir = new Int8Array(N), rsat = new Uint8Array(N), light: number[] = [], red: number[] = [], dark: number[] = [];
  return {
    light, red, dark, add(b: Buffer, i: number) {
      let sum = 0, up = 0, down = 0, rup = 0, rdown = 0;
      for (let k = 0; k < N; k++) {
        const r = LINEAR[b[3 * k]], g = LINEAR[b[3 * k + 1]], u = LINEAR[b[3 * k + 2]], l = 0.2126 * r + 0.7152 * g + 0.0722 * u, v = Math.max(0, r - g - u) * 320, sat = r > 0 && r / (r + g + u) >= 0.8 ? 1 : 0; sum += l;
        if (!i) { ref[k] = l; rref[k] = v; rsat[k] = sat; continue; }
        const c = l - ref[k], d = v - rref[k];
        if (c >= 0.1 && ref[k] < 0.8) { if (dir[k] !== 1) up++; dir[k] = 1; ref[k] = l; }
        else if (c <= -0.1 && l < 0.8) { if (dir[k] !== -1) down++; dir[k] = -1; ref[k] = l; }
        else if (dir[k] === 1 ? l > ref[k] : dir[k] === -1 && l < ref[k]) ref[k] = l;
        if (Math.abs(d) > 20 && (sat || rsat[k])) { const w = d > 0 ? 1 : -1; if (rdir[k] !== w) { if (w > 0) rup++; else rdown++; } rdir[k] = w; rref[k] = v; rsat[k] = sat; }
        else if (rdir[k] === 1 ? v > rref[k] : rdir[k] === -1 && v < rref[k]) { rref[k] = v; rsat[k] = sat; }
      }
      if (up >= N / 4) light.push(i);
      if (down >= N / 4) light.push(i);
      if (rup >= N / 4) red.push(i);
      if (rdown >= N / 4) red.push(i);
      if (sum / N < 0.0005) dark.push(i);
    },
  };
}
const worstSecond = (events: number[], fps: number) => { let n = 0, at = 0; for (const a of events) { const c = Math.floor(events.filter((e) => e >= a && e < a + fps).length / 2); if (c > n) { n = c; at = a / fps; } } return { n, at }; };
async function check(file: string, plan: Plan | null) {
  const x = await facts(file); if (!x.width) throw new Stop(`${file} has no picture`);
  const fps = x.fps, bad: string[] = [], look: string[] = [], [fw, fh] = fit(x, 160), [mw, mh] = fit(x, 480), M = mw * mh, flash = flashCounter(fw * fh);
  // movement: how much the liveliest 3% of the picture changes, so a small moving subject still counts
  const moved: number[] = [], same: number[] = [], bins = new Uint32Array(4097); let last: Uint16Array | null = null;
  const movement = pictures(file, `scale=${mw}:${mh}:flags=area,format=gray16le,gblur=sigma=2`, M * 2, (b, i) => {
    const now = new Uint16Array(M); for (let k = 0; k < M; k++) now[k] = b[2 * k] | (b[2 * k + 1] << 8);
    if (last) {
      bins.fill(0); let sum = 0;
      for (let k = 0; k < M; k++) { const d = Math.abs(now[k] - last[k]); sum += d; bins[Math.min(4096, d >> 4)]++; }
      let left = Math.floor(M * 0.03), q = 4096; while (q > 0 && left >= bins[q]) left -= bins[q--];
      moved[i] = (q * 16) / 257; if (sum / M / 257 < 0.004) same.push(i);
    } else moved[i] = 99;
    last = now;
  });
  const sound = (af: string) => (x.audioSeconds ? run("ffmpeg", ["-nostdin", "-hide_banner", "-nostats", "-i", file, "-vn", "-af", af, "-f", "null", "-"]) : null);
  const [n, , whole, loud, quiet] = await Promise.all([pictures(file, `scale=${fw}:${fh}:flags=area,format=rgb24`, fw * fh * 3, flash.add), movement, run("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-f", "null", "-"]), sound("ebur128=peak=true:framelog=quiet"), sound("silencedetect=n=-60dB:d=0.3")]);
  const errors = whole.err.trim() ? whole.err.trim().split("\n") : [], num = (re: RegExp) => { const m = [...(loud?.err ?? "").matchAll(re)].at(-1); return m ? Number(m[1]) : null; };
  const lufs = num(/I:\s+(-?[\d.]+) LUFS/g), peak = num(/Peak:\s+(-?[\d.]+) dBFS/g), seconds = n / fps, light = worstSecond(flash.light, fps), red = worstSecond(flash.red, fps);
  const starts = [...(quiet?.err ?? "").matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1]))), ends = [...(quiet?.err ?? "").matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  if (errors.length) bad.push(`${errors.length} decoding errors, the first: ${errors[0]}`);
  if (plan) {
    if (n !== plan.total) bad.push(`${n} pictures, the plan says ${plan.total}`);
    if (Math.abs(fps - rate(plan.fps)) > 0.01) bad.push(`${Number(fps.toFixed(3))} pictures per second, the plan says ${s2(rate(plan.fps))}: it runs at the wrong speed`);
    if (plan.sound?.some((t) => t.on) && !x.audioSeconds) bad.push("the plan has a sound, the film has none");
    if (plan.width && plan.height && (x.width !== plan.width || x.height !== plan.height)) look.push(`${x.width}x${x.height}, the plan says ${plan.width}x${plan.height}`);
    for (let i = 1; i < n; i++) { // a jump inside a shot is a missing picture, or something on purpose
      const s = plan.shots.find((q) => i > q.from && i < q.to); if (!s || moved[i] <= 40) continue;
      const w = [i - 3, i - 2, i - 1, i + 1, i + 2, i + 3].filter((q) => q > s.from && q < s.to).map((q) => moved[q]).sort((a, b) => a - b);
      if (w.length >= 4 && moved[i] > 4 * w[w.length >> 1]) look.push(`a sudden change inside shot ${s.id} at ${s2(i / fps)} s`);
    }
  }
  if (x.audioSeconds && Math.abs(x.audioStart) > Math.max(1 / fps, 0.03)) bad.push(`the sound starts ${s2(Math.abs(x.audioStart))} s ${x.audioStart > 0 ? "after" : "before"} the picture`);
  if (x.audioSeconds && Math.abs(x.audioStart + x.audioSeconds - seconds) > Math.max(1.5 / fps, 0.05)) bad.push(`the sound ends at ${s2(x.audioStart + x.audioSeconds)} s and the picture at ${s2(seconds)} s`);
  if (light.n > 3) bad.push(`${light.n} flashes in one second (from ${s2(light.at)} s): more than three can cause seizures`);
  if (red.n > 3) bad.push(`${red.n} red flashes in one second (from ${s2(red.at)} s): more than three can cause seizures`);
  if (peak !== null && peak >= 0) bad.push(`the sound clips: true peak ${peak} dB`); else if (peak !== null && peak > -1) look.push(`true peak ${peak} dB: most platforms ask for -1 dB or lower`);
  if (x.variable) look.push("the frame rate varies");
  if (HDR.has(x.transfer)) look.push("it is labelled HDR: ordinary screens may show it wrong");
  return { file, pictures: n, width: x.width, height: x.height, fps, colour: x.space, seconds, soundSeconds: x.audioSeconds, decodeErrors: errors.length, lufs, truePeak: peak, flashes: light, redFlashes: red, still: spans(moved.flatMap((v, i) => (v < 1.2 ? [i] : [])), fps, plan, Math.ceil(0.32 * fps)), dark: spans(flash.dark, fps, plan, 2), silent: starts.map((a, i) => `${s2(a)} to ${s2(ends[i] ?? seconds)} s`), repeated: spans(same, fps, plan), look, problems: bad };
}

// ---------------------------------------------------------------- diff: what differs between two versions, in picture, colour and sound
/** Pictures as they are stored: brightness and both colour planes. A normal conversion follows the colour labels, so equal pictures with different labels would look different. */
const STORED = (w: number, h: number) => ({ filter: `format=yuv420p,scale=${w}:${h}:flags=area`, bytes: (w * h * 3) / 2 });
async function samePictures(a: string[], b: string, base: number) {
  // compression noise shrinks when pixels are averaged. The limit is meant for six by six, as in a film of 1920 pixels, and grows for smaller films
  const x = await facts(b), long = Math.max(x.width, x.height), wide = Math.min(320, Math.max(32, long / 4)), limit = base * Math.max(1, (6 * wide) / long), [w, h] = fit(x, wide), { filter, bytes } = STORED(w, h), N = w * h, F: (Buffer | null)[][] = [[], []], hit: number[] = []; let light = 0, colour = 0, at = 0;
  const step = () => { for (; F[0][at] && F[1][at]; at++) { const p = F[0][at]!, q = F[1][at]!; let m = 0, c = 0; for (let k = 0; k < bytes; k++) { const d = Math.abs(p[k] - q[k]); if (k < N ? d > m : d > c) k < N ? (m = d) : (c = d); } if (m > limit || c > limit / 2) hit.push(at); else { light = Math.max(light, m); colour = Math.max(colour, c); } F[0][at] = F[1][at] = null; } };
  const side = async (list: string[], k: number) => { let n = 0; for (const f of list) n += await pictures(f, filter, bytes, (p) => { F[k].push(Buffer.from(p)); step(); }); return n; };
  const [n, m] = await Promise.all([side(a, 0), side([b], 1)]); return { a: n, b: m, hit, light, colour };
}
async function sameSound(a: Facts, b: Facts): Promise<{ same: boolean; where: string[] }> {
  if (!a.audioSeconds && !b.audioSeconds) return { same: true, where: [] }; if (!a.audioSeconds || !b.audioSeconds) return { same: false, where: [`only the ${a.audioSeconds ? "first" : "second"} has sound`] };
  const read = async (f: string) => { const r = await must("ffmpeg", ["-nostdin", "-v", "error", "-i", f, "-map", "0:a:0", "-ac", "2", "-ar", "16000", "-f", "f32le", "-"]); return new Float32Array(r.out.buffer.slice(r.out.byteOffset, r.out.byteOffset + (r.out.length & ~3))); };
  const [p, q] = await Promise.all([read(a.file), read(b.file)]), W = 3200, hit: number[] = [];
  for (let i = 0; i * W < Math.max(p.length, q.length); i++) { let x = 0, y = 0, d = 0; for (let k = i * W; k < (i + 1) * W; k++) { const u = p[k] ?? 0, v = q[k] ?? 0; x += u * u; y += v * v; d += (u - v) ** 2; } if (Math.sqrt(d / W) > 0.0006 && d > 0.0025 * Math.max(x, y)) hit.push(i); }
  const joined: [number, number][] = []; for (const i of hit) { const l = joined.at(-1); if (l && i - l[1] <= 3) l[1] = i; else joined.push([i, i]); }
  return { same: !hit.length, where: joined.map(([s, e]) => `${(s / 10).toFixed(1)} to ${((e + 1) / 10).toFixed(1)} s`) };
}
async function diff(a: string, b: string, plan: Plan | null, limit: number) {
  const x = await facts(a), y = await facts(b); if (!x.width || !y.width) throw new Stop("both files need a picture");
  const [d, sound] = await Promise.all([samePictures([a], b, limit), sameSound(x, y)]);
  return { a: d.a, b: d.b, changed: d.hit.length, spans: spans(d.hit, x.fps, plan), shots: plan ? [...new Set(d.hit.map((i) => plan.shots.find((s) => i >= s.from && i < s.to)?.id).filter(Boolean))] : [], largestElsewhere: d.light, largestColourElsewhere: d.colour, sound };
}

// ---------------------------------------------------------------- export and the editing pack
/** Shots without a colour label are BT.709. Unless that is said, ffmpeg guesses another standard and shifts every colour. */
const DECLARE = "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709";
const LABEL = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0"];
async function exportFilm(planFile: string, to: string, as: string) {
  if (extname(to).toLowerCase() !== ".mp4") throw new Stop("--to has to end in .mp4"); neverOver(to);
  const kinds: Record<string, string[]> = { review: ["-preset", "medium", "-crf", "20", "-maxrate", "16M", "-bufsize", "32M"], web: ["-preset", "slow", "-crf", "22", "-maxrate", "8M", "-bufsize", "16M"], master: ["-preset", "slow", "-crf", "14", "-maxrate", "50M", "-bufsize", "50M"], "4k": ["-preset", "medium", "-crf", "19", "-maxrate", "60M", "-bufsize", "120M"] };
  if (!kinds[as]) throw new Stop(`--as has to be ${Object.keys(kinds).join(", ")}, not ${as}`);
  const { plan, dir, fps } = await wholePlan(planFile), on = (plan.sound ?? []).find((t) => t.on), { width: w, height: h } = await facts(resolve(dir, plan.shots[0].file!)), k = 2160 / Math.min(w, h);
  if (as === "4k" && k <= 1) throw new Stop("the shots are 4K already: use --as master");
  const T = String(plan.total / fps), size = (w * h * 3) / 2, level = as !== "4k" && w * h <= 1920 * 1088 && fps <= 30.01 ? ["-level", "4.1"] : [], tmp = mkdtempSync(join(tmpdir(), "film-")), part = join(tmp, "film.mp4"); mkdirSync(dirname(resolve(to)), { recursive: true });
  // every shot is decoded on its own and handed over picture by picture. Joining the files directly loses or doubles pictures as soon as one has sound of another length, another codec or a turned picture
  const enc = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", `${w}x${h}`, "-framerate", String(plan.fps), "-i", "pipe:0", ...(on ? ["-i", resolve(dir, on.file), "-map", "0:v:0", "-map", "1:a:0", "-af", `apad,atrim=end=${T}`, "-c:a", "aac", "-b:a", "320k", "-ar", "48000"] : ["-map", "0:v:0"]), "-vf", `${DECLARE}${as === "4k" ? `,scale=trunc(iw*${k}/2)*2:trunc(ih*${k}/2)*2:flags=lanczos+accurate_rnd+full_chroma_int` : ""}`, "-c:v", "libx264", ...kinds[as], ...level, "-profile:v", "high", "-pix_fmt", "yuv420p", "-g", String(Math.round(fps * 2)), ...LABEL, "-movflags", "+faststart", part], { stdio: ["pipe", "ignore", "pipe"] });
  let words = "", over = false; enc.stderr.on("data", (b) => (words += b)); enc.stdin.on("error", () => { over = true; }); const closed = once(enc, "close");
  try {
    for (const s of plan.shots) {
      const dec = spawn("ffmpeg", ["-nostdin", "-v", "error", "-i", resolve(dir, s.file!), "-map", "0:v:0", "-vf", DECLARE, "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-"], { stdio: ["ignore", "pipe", "ignore"] }); let got = 0;
      for await (const b of dec.stdout) { if (over) break; got += (b as Buffer).length; if (!enc.stdin.write(b)) await Promise.race([once(enc.stdin, "drain"), closed]); }
      if (over || enc.exitCode !== null) throw new Error(`the export stopped: ${lastWords(words)}`);
      if (got !== size * (s.to - s.from)) throw new Error(`shot ${s.id} gave ${s2(got / size)} pictures instead of ${s.to - s.from}`);
    }
    enc.stdin.end(); const [code] = await closed; if (code) throw new Error(`the export failed: ${lastWords(words)}`);
    const d = await decode(part), x = await facts(part); if (d.n !== plan.total || d.errors.length) throw new Error(`the export holds ${d.n} pictures instead of ${plan.total}${d.errors.length ? `, and ${d.errors[0]}` : ""}`);
    copyNew(part, to); return { file: to, pictures: d.n, width: x.width, height: x.height, colour: x.space, sound: !!x.audioSeconds, bytes: statSync(to).size, note: quietly(plan) };
  } finally { if (enc.exitCode === null) enc.kill(); await closed.catch(() => {}); rmSync(tmp, { recursive: true, force: true }); }
}
const xml = (s: string) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
async function pack(planFile: string, to: string, film?: string) {
  if (existsSync(to) && (!statSync(to).isDirectory() || readdirSync(to).length)) throw new Stop(`${to} is not an empty folder. Nothing is ever overwritten: choose a new one.`);
  if (film && !existsSync(film)) throw new Stop(`no such film: ${film}`);
  const { plan, dir, fps } = await wholePlan(planFile), sounds = plan.sound ?? [], mine = !existsSync(to), base = Math.round(fps), RATE = `<rate><timebase>${base}</timebase><ntsc>${Math.abs(fps - base) > 0.001 ? "TRUE" : "FALSE"}</ntsc></rate>`, url = (p: string) => xml(pathToFileURL(resolve(p)).href.replace("file:///", "file://localhost/")), made: string[] = [];
  try {
    mkdirSync(join(to, "shots"), { recursive: true }); mkdirSync(join(to, "sound"), { recursive: true });
    const one = await facts(resolve(dir, plan.shots[0].file!)), PIC = `<samplecharacteristics>${RATE}<width>${one.width}</width><height>${one.height}</height><anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics>`;
    const item = (id: string, name: string, a: number, b: number, fid: string, body: string, extra = "") => `<clipitem id="${id}"><name>${xml(name)}</name><enabled>TRUE</enabled><duration>${b - a}</duration>${RATE}<start>${a}</start><end>${b}</end><in>0</in><out>${b - a}</out><file id="${fid}">${body}</file>${extra}</clipitem>`;
    const media = (p: string, n: number, inner: string) => `<name>${xml(basename(p))}</name><pathurl>${url(p)}</pathurl>${RATE}<duration>${n}</duration><media>${inner}</media>`;
    const put = (from: string, p: string) => { copyNew(resolve(dir, from), p); made.push(p); return p; }, write = (name: string, text: string) => { const p = join(to, name); writeFileSync(p, text, { flag: "wx" }); made.push(p); };
    const shots: string[] = [], video = plan.shots.map((s, i) => { const p = put(s.file!, join(to, "shots", shotName(s) + extname(s.file!))); shots.push(p); return item(`shot${i}`, shotName(s), s.from, s.to, `video${i}`, media(p, s.to - s.from, `<video>${PIC}</video>`)); });
    const audio: string[] = [];
    for (const [i, t] of sounds.entries()) {
      const p = put(t.file, join(to, "sound", clean(t.name) + extname(t.file))), x = await facts(p);
      // the clip stays on and only its track is off: a clip that is off as well stays silent when an editor switches the track on
      for (let c = 1; c <= Math.max(1, x.channels); c++) audio.push(`<track>${item(`sound${i}_${c}`, t.name, 0, plan.total, `audio${i}`, c === 1 ? media(p, plan.total, `<audio><samplecharacteristics><depth>${x.bits || 16}</depth><samplerate>${x.sampleRate}</samplerate></samplecharacteristics><channelcount>${x.channels}</channelcount></audio>`) : "", `<sourcetrack><mediatype>audio</mediatype><trackindex>${c}</trackindex></sourcetrack>`)}<enabled>${t.on ? "TRUE" : "FALSE"}</enabled><outputchannelindex>${((c - 1) % 2) + 1}</outputchannelindex></track>`);
    }
    const title = plan.title ?? "Film", names = (on: boolean) => sounds.filter((t) => !!t.on === on).map((t) => t.name).join(", ");
    write("timeline.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4"><sequence id="film"><name>${xml(title)}</name><duration>${plan.total}</duration>${RATE}<timecode>${RATE}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode><media><video><format>${PIC}</format><track>${video.join("\n")}</track></video><audio><numOutputChannels>2</numOutputChannels>${audio.join("\n")}</audio></media></sequence></xmeml>\n`);
    // read the timeline back as a stranger would, and build the film from it
    const urls = [...readFileSync(join(to, "timeline.xml"), "utf8").matchAll(/<pathurl>([^<]+)<\/pathurl>/g)].map((m) => fileURLToPath(m[1].replace("file://localhost/", "file:///").replace(/&quot;/g, '"').replace(/&amp;/g, "&"))), gone = urls.filter((p) => !existsSync(p));
    if (gone.length || urls.length !== shots.length + sounds.length) throw new Error(`the timeline does not point to all of its files: ${gone.join(", ")}`);
    if (film) { const d = await samePictures(urls.slice(0, shots.length), film, 20), f = await facts(film); if (d.hit.length || d.a !== d.b) throw new Error(`built from the timeline, the film differs from ${film}: ${d.a} against ${d.b} pictures, changed: ${spans(d.hit, f.fps, plan).join("; ") || "none"}`); }
    write("Read me first.txt", `\ufeff${[`${title}: editing pack`, "", "Open timeline.xml in Premiere Pro (File, Import) or in DaVinci Resolve (File, Import, Timeline).", "If the program asks for missing files, point it to this folder.", "", ...(names(true) ? [`The timeline plays: ${names(true)}.`] : []), ...(names(false) ? [`Also there, with their tracks switched off: ${names(false)}.`, "A stereo sound lies on two tracks, left and right. Switch both on or off together."] : []), "", "Lettering, colour and effects are already inside each shot.", film ? "Checked: the shots, put together in the order of the timeline, give the finished film." : "Not compared with a finished film.", "The timeline has not been opened in an editing program."].join("\r\n")}\r\n`);
    return { folder: to, shots: shots.length, sounds: sounds.length, comparedWithFilm: !!film };
  } catch (e) { if (mine) rmSync(to, { recursive: true, force: true }); else for (const p of made) rmSync(p, { force: true }); throw e; } // a half-made pack would only be in the way
}

// ---------------------------------------------------------------- the rest
async function stems(mix: string, tracks: string[]) {
  const read = async (f: string) => { const x = await facts(f); if (!x.audioSeconds) throw new Stop(`${f} has no sound`); const r = await must("ffmpeg", ["-nostdin", "-v", "error", "-i", f, "-map", "0:a:0", "-ac", "2", "-ar", "48000", "-f", "f32le", "-"]); return new Float32Array(r.out.buffer.slice(r.out.byteOffset, r.out.byteOffset + (r.out.length & ~3))); };
  const [m, ...t] = await Promise.all([mix, ...tracks].map(read)); let worst = 0, a = 0, b = 0;
  for (let i = 0; i < m.length; i++) { let s = 0; for (const q of t) s += q[i] ?? 0; worst = Math.max(worst, Math.abs(s - m[i])); a += m[i] * m[i]; b += s * s; }
  const sameLength = t.every((q) => q.length === m.length); return { steps: worst * 32768, level: 10 * Math.log10((b || 1e-20) / (a || 1e-20)), sameLength, ok: worst * 32768 <= 2 && sameLength };
}
const font = () => [process.env.FILM_FONT, "C:/Windows/Fonts/arial.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf", "/Library/Fonts/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans.ttf", "/usr/share/fonts/TTF/DejaVuSans.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"].find((f) => f && existsSync(f)) ?? null;
const timeLabel = (from: number) => { const f = font(); return f ? `,drawtext=fontfile='${slash(f).replace(/:/g, "\\:")}':text='%{pts\\:flt\\:${from}}':x=6:y=6:fontsize=16:fontcolor=lime:box=1:boxcolor=black@0.5` : ""; };
async function sheet(file: string, o: { every: number; cols: number; rows: number; width: number; from: number; until?: number; at?: number[]; dir: string }) {
  const x = await facts(file); if (!x.width) throw new Stop(`${file} has no picture`);
  // the folder's name belongs into the sheet's name: cameras give the same file names on every card
  const name = clean(`${basename(dirname(resolve(file)))} - ${basename(file, extname(file))}`), late = [...(o.at ?? []), o.from].filter((t) => t >= x.videoSeconds && t > 0); if (late.length) throw new Stop(`${basename(file)} lasts ${s2(x.videoSeconds)} s: there is nothing at ${late.join(", ")} s`);
  mkdirSync(o.dir, { recursive: true }); const begun = Date.now() - 2000, fresh = (p: string) => existsSync(p) && statSync(p).mtimeMs >= begun;
  if (o.at) return pool(o.at, 3, async (t) => { const p = join(o.dir, `${name} at ${t.toFixed(2).padStart(6, "0")}s.png`); await must("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(Math.max(0, t - 0.4 / (x.fps || 25))), "-i", file, "-frames:v", "1", "-update", "1", p]); if (!fresh(p)) throw new Error(`no picture came out at ${t} s`); return p; });
  const head = `${name}${o.from ? ` from ${o.from}s` : ""} every ${o.every} - `; await must("ffmpeg", ["-nostdin", "-v", "error", "-y", ...(o.from ? ["-ss", String(o.from)] : []), "-i", file, ...(o.until !== undefined ? ["-t", String(o.until - o.from)] : []), "-map", "0:v:0", "-vf", `select='not(mod(n\\,${o.every}))',scale=${o.width}:-2:flags=area${timeLabel(o.from)},tile=${o.cols}x${o.rows}`, "-fps_mode", "passthrough", `${join(o.dir, head).replace(/%/g, "%%")}%03d.png`]);
  const out = readdirSync(o.dir).filter((q) => q.startsWith(head) && fresh(join(o.dir, q))).sort().map((q) => join(o.dir, q)); if (!out.length) throw new Error("no sheet came out"); return out;
}
/** The folders of a film. Makes what is missing, touches nothing that is there, and says what lies in the folders the person fills. */
const FILL: [string, string, boolean][] = [["raw footage", "the clips, from any source", true], ["references", "films or pictures they like", false], ["logos", "logos, as original files", false], ["music", "songs they may use", false], ["voice", "voice recordings", false]];
function folders(film: string) {
  if (existsSync(film) && !statSync(film).isDirectory()) throw new Stop(`${film} is a file, not a folder`);
  const all = [...FILL.map(([n]) => n), "working", "final export"], made = all.filter((n) => !existsSync(join(film, n))); for (const n of made) mkdirSync(join(film, n), { recursive: true });
  return { made, fill: FILL.map(([name, what, required]) => ({ name, what, required, files: files(join(film, name)).filter((f) => !required || MEDIA.has(extname(f).toLowerCase())).length })), others: readdirSync(film).filter((n) => !all.includes(n) && !n.startsWith(".") && n !== "desktop.ini") };
}
async function catalog(dir: string) {
  const every = files(dir), all = every.filter((f) => MEDIA.has(extname(f).toLowerCase())), others = every.filter((f) => !all.includes(f)).map((f) => slash(relative(dir, f))), sizes = new Map<number, string[]>(), twin = new Map<string, string>(); for (const f of all) { const n = statSync(f).size; sizes.set(n, [...(sizes.get(n) ?? []), f]); }
  for (const g of sizes.values()) if (g.length > 1) { const h = await pool(g, 3, hash); g.forEach((f, i) => { const j = h.indexOf(h[i]); if (j < i) twin.set(f, g[j]); }); }
  const clips = await pool(all, 6, async (f) => {
    const notes: string[] = [], row = { file: slash(relative(dir, f)), bytes: statSync(f).size, notes }; if (twin.has(f)) notes.push(`same as ${slash(relative(dir, twin.get(f)!))}`);
    try {
      const x = await facts(f);
      if (x.width) {
        if (HDR.has(x.transfer)) notes.push("HDR: has to be converted for an ordinary film"); if (x.variable) notes.push("frame rate varies"); if (!x.audioSeconds) notes.push("no sound");
        // a look at the last second is quick, but starting there can upset a healthy file. Only when all of it was read is it called broken
        const e = await run("ffmpeg", ["-nostdin", "-v", "error", "-sseof", "-1", "-i", f, "-map", "0:v:0", "-f", "null", "-"]); if (e.code || e.err.trim()) { const d = await decode(f); if (d.errors.length || !d.n) notes.push(`does not decode cleanly: ${d.errors[0] ?? "no pictures"}`); }
      }
      return { ...row, seconds: x.videoSeconds || x.audioSeconds, width: x.width, height: x.height, fps: Number(x.fps.toFixed(3)), codec: x.codec, sound: !!x.audioSeconds };
    } catch (e) { notes.push((e as Error).message); return { ...row, seconds: 0, width: 0, height: 0, fps: 0, codec: "", sound: false }; }
  });
  return { clips, others };
}
async function originals(what: string, dirs: string[], list: string) {
  const home = dirname(resolve(list)), key = (d: string) => { const r = relative(home, resolve(d)); return isAbsolute(r) ? slash(resolve(d)) : slash(r) || "."; }, read = async (d: string) => { const all = files(d), h = await pool(all, 4, hash); return Object.fromEntries(all.map((f, i) => [slash(relative(d, f)), { bytes: statSync(f).size, sha256: h[i] }])); };
  if (what === "save") { neverOver(list); if (!dirs.length) throw new Stop("originals save needs at least one folder"); const folders: Record<string, Awaited<ReturnType<typeof read>>> = {}; for (const d of dirs) folders[key(d)] = await read(d); const n = Object.values(folders).reduce((t, f) => t + Object.keys(f).length, 0); if (!n) throw new Stop("there are no files in it"); save(list, { made: new Date().toISOString(), folders }); return { listed: n, same: n, changed: [] as string[], missing: [] as string[], added: [] as string[] }; }
  if (what !== "check") throw new Stop("use: originals save <folder> --list <file>, or originals check --list <file>"); if (dirs.length) throw new Stop("originals check needs no folder: the list knows them");
  const folders = readJson(list, "list")?.folders as Record<string, Record<string, { sha256: string }>>; if (!folders || typeof folders !== "object") throw new Stop(`${list} is not a list made by originals save`);
  const out = { listed: 0, same: 0, changed: [] as string[], missing: [] as string[], added: [] as string[] };
  for (const [d, old] of Object.entries(folders)) { const dir = resolve(home, d), now = existsSync(dir) ? await read(dir) : {}, p = (f: string) => `${d}/${f}`; for (const f of Object.keys(old)) { out.listed++; if (!now[f]) out.missing.push(p(f)); else if (now[f].sha256 !== old[f].sha256) out.changed.push(p(f)); else out.same++; } out.added.push(...Object.keys(now).filter((f) => !old[f]).map(p)); }
  return out;
}
/** Which of the skills named in References/OtherSkills.md are installed, job by job. */
function skills() {
  const roots = [...new Set([resolve(HERE, "../.."), join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "skills"), resolve(".claude/skills")])].filter((r) => existsSync(r)), have = new Set(roots.flatMap((r) => readdirSync(r).filter((d) => existsSync(join(r, d, "SKILL.md")))));
  return readFileSync(join(HERE, "../References/OtherSkills.md"), "utf8").split(/\r?\n/).filter((l) => /^\| [^|-]/.test(l) && !l.startsWith("| Job")).map((l) => { const [, job, names, without] = l.split("|").map((c) => c.trim()), all = [...names.matchAll(/`([^`]+)`/g)].map((m) => m[1]); return { job, installed: all.filter((n) => have.has(n)), missing: all.filter((n) => !have.has(n)), without }; });
}
async function doctor() {
  const v = async (c: string, a: string[]) => { try { const r = await run(c, a); return r.code ? null : (r.out.toString() || r.err || "there").split("\n")[0].trim(); } catch { return null; } }, ff = await v("ffmpeg", ["-version"]), fp = await v("ffprobe", ["-version"]), enc = ff ? (await run("ffmpeg", ["-hide_banner", "-encoders"])).out.toString() : "";
  const real = async (filter: string) => !!ff && (await v("ffmpeg", ["-nostdin", "-v", "error", "-f", "lavfi", "-i", `color=black:s=64x64:r=5:d=1${filter}`, "-fps_mode", "passthrough", "-f", "null", "-"])) !== null, ready = [join(HERE, "Track.py"), "--ready"], py = (await v("python3", ["-B", ...ready])) ?? (await v("python", ["-B", ...ready])), row = (name: string, need: boolean, says: string | null, without: string) => ({ name, need, ok: !!says, says: says ?? without });
  return [row("ffmpeg", true, ff, "install it from ffmpeg.org"), row("ffprobe", true, fp, "it comes with ffmpeg"), row("ffmpeg is new enough", true, (await real("")) ? "yes" : null, "version 5.1 or later is needed"), row("libx264", true, enc.includes("libx264") ? "there" : null, "this ffmpeg cannot write H.264"), row("times on picture sheets", false, font() && (await real(timeLabel(0))) ? font() : null, "sheets will have no times: set FILM_FONT to a .ttf file, and use an ffmpeg with drawtext"), row("Python with OpenCV", false, py, "only Track.py needs it")];
}

// ---------------------------------------------------------------- the command line
const HELP = `Film.ts <command>
  doctor                                            what is installed
  skills                                            which helpful skills are installed, job by job
  folders <film folder>                             make the folders of a new film, and say what is in them
  catalog <folder> [--to file.json]                 every clip and sound: length, size, rate, faults, identical copies
  originals save <folder> [<folder> ...] --list file.json    write down a checksum of every file
  originals check --list file.json                  prove that none of them was changed
  sheet <video> --to <folder> [--every 4] [--cols 5] [--rows 5] [--width 480] [--from s] [--until s] [--at 1.2,3.4]
  plan <plan.json>                                  holes, overlaps, wrong shots, files not there yet
  check <video> [--plan plan.json]                  errors, loudness, flashes, still, black and silent stretches
  diff <old> <new> [--plan plan.json] [--limit 12]  what differs between two versions, in picture, colour and sound
  export <plan.json> --to <new.mp4> --as review|web|master|4k
  pack <plan.json> --to <new folder> [--film final.mp4]
  stems <finished mix> <track> <track> ...          do the separate tracks add up to the mix
Add --json for machine output. Exit codes: 0 good, 1 a fault was found, 2 the request was wrong.`;
const TAKES: Record<string, [number, number, string[]]> = { doctor: [0, 0, []], skills: [0, 0, []], folders: [1, 1, []], catalog: [1, 1, ["to"]], originals: [1, 99, ["list"]], sheet: [1, 1, ["to", "every", "cols", "rows", "width", "from", "until", "at"]], plan: [1, 1, []], check: [1, 1, ["plan"]], diff: [2, 2, ["plan", "limit"]], export: [1, 1, ["to", "as"]], pack: [1, 1, ["to", "film"]], stems: [3, 99, []] };
async function main(argv: string[]): Promise<number> {
  if (!argv.length || ["help", "--help", "-h"].includes(argv[0])) { console.log(HELP); return 0; }
  const o: Record<string, string> = {}, a: string[] = [], cmd = argv[0], takes = TAKES[cmd]; if (!takes) throw new Stop(`there is no command "${cmd}"\n\n${HELP}`);
  for (let i = 1; i < argv.length; i++) if (argv[i].startsWith("--")) { const k = argv[i].slice(2); if (k === "json") { o.json = "yes"; continue; } if (!takes[2].includes(k)) throw new Stop(`${cmd} does not know --${k}\n\n${HELP}`); o[k] = argv[++i] ?? ""; if (!o[k]) throw new Stop(`--${k} needs a value`); } else a.push(argv[i]);
  if (a.length < takes[0] || a.length > takes[1]) throw new Stop(`${cmd} takes ${takes[0] === takes[1] ? takes[0] : `at least ${takes[0]}`} name${takes[0] === 1 ? "" : "s"}, not ${a.length}\n\n${HELP}`);
  const opt = (k: string) => { if (!o[k]) throw new Stop(`${cmd} needs --${k}\n\n${HELP}`); return o[k]; }, n = (k: string, d: number, least = 0) => { const v = o[k] === undefined ? d : Number(o[k]); if (!Number.isFinite(v) || v < least) throw new Stop(`--${k} has to be a number, ${least} or more`); return v; }, whole = (k: string, d: number) => Math.round(n(k, d, 1));
  const say = (x: unknown, text: () => string) => console.log(o.json ? JSON.stringify(x, null, 1) : text()), list = (t: string, l: unknown[], none = "none") => `${t}: ${l.length ? l.join("; ") : none}`, plan = o.plan ? readPlan(o.plan).plan : null;
  switch (cmd) {
    case "doctor": { const d = await doctor(); say(d, () => d.map((q) => `${q.ok ? "ok     " : q.need ? "MISSING" : "without"}  ${q.name}: ${q.says}`).join("\n")); return d.some((q) => q.need && !q.ok) ? 1 : 0; }
    case "skills": { const s = skills(); say(s, () => s.map((q) => `${q.job}: ${q.installed.length ? `use ${q.installed.join(", ")}` : `none installed. ${q.without}`}`).join("\n")); return 0; }
    case "folders": { const d = folders(a[0]); say(d, () => [list("made", d.made, "nothing, all of them were there"), ...d.fill.map((q) => `${q.name}: ${q.files ? `${q.files} file${q.files === 1 ? "" : "s"}` : `empty${q.required ? ", REQUIRED" : ", optional"}`}  (${q.what})`), ...(d.others.length ? [`also in the film's folder: ${d.others.join(", ")}`] : [])].join("\n")); return 0; }
    case "catalog": { const c = await catalog(a[0]); if (o.to) save(o.to, c); say(c, () => [...c.clips.map((q) => `${q.file}  ${s2(q.seconds)} s  ${q.width ? `${q.width}x${q.height}  ${q.fps}/s` : "sound"}  ${q.codec}${q.notes.length ? `  [${q.notes.join("; ")}]` : ""}`), `${c.clips.length} files, ${(c.clips.reduce((t, q) => t + q.seconds, 0) / 60).toFixed(1)} minutes, ${c.clips.filter((q) => q.notes.some((m) => m !== "no sound")).length} with a remark`, ...(c.others.length ? [`not looked at, ${c.others.length} other files: ${c.others.slice(0, 8).join(", ")}${c.others.length > 8 ? ", ..." : ""}`] : [])].join("\n")); return 0; }
    case "originals": { const q = await originals(a[0], a.slice(1), opt("list")); say(q, () => (a[0] === "save" ? `${q.listed} originals written down` : `${q.same} of ${q.listed} originals unchanged\n${list("changed", q.changed)}\n${list("missing", q.missing)}\n${list("new", q.added)}`)); return q.changed.length || q.missing.length ? 1 : 0; }
    case "sheet": { const at = o.at?.split(",").map(Number); if (at?.some((q) => !Number.isFinite(q) || q < 0)) throw new Stop("--at takes seconds, for example 1.2,3.4"); const from = n("from", 0), until = o.until === undefined ? undefined : n("until", 0); if (until !== undefined && until <= from) throw new Stop("--until has to be later than --from"); const m = await sheet(a[0], { every: whole("every", 4), cols: whole("cols", 5), rows: whole("rows", 5), width: whole("width", 480), from, until, at, dir: opt("to") }); say(m, () => m.join("\n")); return 0; }
    case "plan": { const { plan: p, dir, fps } = readPlan(a[0]), f = await planFiles(p, dir, fps), bad = [...planFaults(p), ...f.bad], note = quietly(p); say({ faults: bad, missing: f.missing, note }, () => `${p.shots.length} shots, ${p.total} pictures, ${s2(p.total / fps)} s\n${list("faults", bad)}\n${list("not there yet", f.missing, "nothing")}${note ? `\nnote: ${note}` : ""}`); return bad.length ? 1 : 0; }
    case "check": { const c = await check(a[0], plan), f = (w: { n: number; at: number }, what: string) => `${what}: ${w.n} in the worst second${w.n ? ` (from ${s2(w.at)} s)` : ""}, the limit is 3`; say(c, () => [`${basename(c.file)}: ${c.pictures} pictures, ${c.width}x${c.height}, ${Number(c.fps.toFixed(3))} per second, ${s2(c.seconds)} s of picture, ${s2(c.soundSeconds)} s of sound`, `decoding errors: ${c.decodeErrors}`, !c.soundSeconds ? "no sound" : c.truePeak === null ? "the sound track is silent" : `loudness ${c.lufs} LUFS, true peak ${c.truePeak} dB`, f(c.flashes, "flashes"), f(c.redFlashes, "red flashes"), list("still for a third of a second or longer", c.still), list("black", c.dark), list("silent", c.silent), list("the same picture again", c.repeated), list("look at", c.look, "nothing"), list("PROBLEMS", c.problems)].join("\n")); return c.problems.length ? 1 : 0; }
    case "diff": { const d = await diff(a[0], a[1], plan, n("limit", 12)); say(d, () => `${d.a} and ${d.b} pictures, ${d.changed} differ\n${list("where", d.spans, "nowhere")}${plan ? `\n${list("shots", d.shots)}` : ""}\nlargest difference in all other pictures: ${d.largestElsewhere} of 255 in brightness, ${d.largestColourElsewhere} in colour\nsound: ${d.sound.same ? "the same" : `differs, ${d.sound.where.join("; ")}`}`); return d.a === d.b ? 0 : 1; }
    case "export": { const e = await exportFilm(a[0], opt("to"), opt("as")); say(e, () => `${e.file}: ${e.pictures} pictures, ${e.width}x${e.height}, ${(e.bytes / 1e6).toFixed(1)} MB${e.note ? `\nnote: ${e.note}` : ""}`); return 0; }
    case "pack": { const p = await pack(a[0], opt("to"), o.film); say(p, () => `${p.folder}: ${p.shots} shots, ${p.sounds} sounds. ${p.comparedWithFilm ? "Built from the timeline, it gives the film." : "Not compared with a film: add --film."}`); return 0; }
    default: { const q = await stems(a[0], a.slice(1)); say(q, () => `added up, the tracks are at most ${q.steps.toFixed(2)} steps of 16 bit from the mix, ${q.level >= 0 ? "+" : ""}${q.level.toFixed(2)} dB in level${q.sameLength ? "" : ", and not all of the same length"}`); return q.ok ? 0 : 1; }
  }
}
const real = (p: string) => { try { return realpathSync(p); } catch { return resolve(p); } }; // a skill folder is often a link
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e: Error) => { console.error(e instanceof Stop ? e.message : `failed: ${e.message}`); process.exitCode = e instanceof Stop ? 2 : 1; });
