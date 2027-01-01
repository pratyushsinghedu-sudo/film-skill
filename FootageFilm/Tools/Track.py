# Track.py: where a moving thing is on every picture of a clip, how the camera moves, and a smooth path through both.
# It measures only. What is drawn along the path, if anything, is the film's own design.
# Needs ffmpeg, and Python with numpy and opencv-python. Help: Film.help.md, section Track.py.
import argparse, json, os, subprocess, sys

sys.dont_write_bytecode = True
try:
    import cv2, numpy as np
except ImportError:
    sys.exit("Track.py needs numpy and opencv-python")


def stop(why):
    print(why, file=sys.stderr)
    sys.exit(2)


def read(clip, first, last):
    """the pictures as a viewer sees them: turned upright, whatever the file says about its size"""
    one = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", clip, "-map", "0:v:0", "-frames:v", "1", "-f", "image2pipe", "-c:v", "bmp", "-"], capture_output=True)
    img = cv2.imdecode(np.frombuffer(one.stdout, np.uint8), cv2.IMREAD_COLOR) if one.stdout else None
    if img is None:
        stop(f"{clip} cannot be read: {one.stderr.decode('utf-8', 'replace').strip().splitlines()[:1]}")
    h, w = img.shape[:2]
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", clip, "-map", "0:v:0", "-vf", f"select='between(n,{first},{last})'", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True).stdout
    return np.frombuffer(raw[:len(raw) // (h * w * 3) * (h * w * 3)], np.uint8).reshape(-1, h, w, 3)


def mask_of(img, hues, light, dark):
    h = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(int)
    m = np.zeros(img.shape[:2], bool)
    for a, b in hues:
        inside = (h[..., 0] >= a) & (h[..., 0] <= b) if a <= b else (h[..., 0] >= a) | (h[..., 0] <= b)          # a red range may run over the end: 170-8
        m |= inside & (h[..., 1] > 80) & (h[..., 2] > 60)
    if light:
        m |= (h[..., 2] > 135) & (h[..., 1] < 95)
    if dark:
        m |= h[..., 2] < 60
    return m.astype(np.uint8)


def find(img, at, size, look):
    """the middle of the patch of the right colour that lies nearest to the place it should be"""
    r = int(size * 2.5) + 8
    x, y = int(round(at[0])), int(round(at[1]))
    x0, y0 = max(x - r, 0), max(y - r, 0)
    part = img[y0:y + r, x0:x + r]
    if part.size == 0:
        return None
    k = max(3, int(size / 4) | 1)
    m = cv2.morphologyEx(mask_of(part, *look), cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    n, _, stats, middle = cv2.connectedComponentsWithStats(m)
    good = [(np.hypot(*(middle[i] + (x0, y0) - at)) - .02 * stats[i][4], i) for i in range(1, n) if stats[i][4] > .15 * size * size]
    if not good:
        return None
    i = min(good)[1]
    left, top, wide, high = stats[i][:4]
    cut = left + x0 <= 1 or top + y0 <= 1 or left + x0 + wide >= img.shape[1] - 1 or top + y0 + high >= img.shape[0] - 1
    return float(middle[i][0] + x0), float(middle[i][1] + y0), bool(cut)


def camera(a, b, hide, size):
    """how the still background moves from one picture to the next. The moving thing is left out"""
    keep = np.full(a.shape, 255, np.uint8)
    if hide is not None:
        cv2.circle(keep, (int(hide[0]), int(hide[1])), int(size * 1.6), 0, -1)
    p = cv2.goodFeaturesToTrack(a, 800, .006, 9, mask=keep)
    if p is None or len(p) < 12:
        return None, 0
    q, ok1, _ = cv2.calcOpticalFlowPyrLK(a, b, p, None, winSize=(45, 45), maxLevel=5)
    back, ok2, _ = cv2.calcOpticalFlowPyrLK(b, a, q, None, winSize=(45, 45), maxLevel=5)
    ok = (ok1[:, 0] == 1) & (ok2[:, 0] == 1) & (np.abs(back - p)[:, 0].max(1) < 1.)
    if ok.sum() < 12:
        return None, int(ok.sum())
    m, inside = cv2.estimateAffinePartial2D(p[ok], q[ok], ransacReprojThreshold=1.5, maxIters=5000)
    return (None, 0) if m is None else (np.vstack([m, [0, 0, 1]]), int(inside.sum()))


def smooth(t, p, strength):
    """a curve through the measured places: as close as they allow, without their jitter"""
    t = np.asarray(t, int); n = t[-1] - t[0] + 1
    w = np.zeros(n); w[t - t[0]] = 1
    y = np.zeros((n, 2)); y[t - t[0]] = p
    if n < 4:
        return np.stack([np.interp(np.arange(n), t - t[0], np.asarray(p)[:, k]) for k in (0, 1)], 1)
    d = np.diff(np.eye(n), 3, axis=0)
    return np.linalg.solve(np.diag(w) + strength * d.T @ d, w[:, None] * y)


def main():
    if sys.argv[1:] == ["--ready"]:
        return print(f"numpy {np.__version__}, OpenCV {cv2.__version__}")
    a = argparse.ArgumentParser(description="Measure a moving thing and the camera. Draws nothing into the film.")
    a.add_argument("clip"); a.add_argument("--seeds", required=True, help='where it is on some pictures, read from a sheet: "0:310,420 90:905,430"')
    a.add_argument("--hue", default="", help="its colours as OpenCV hues, 0 to 179: 100-125 or 35-60,100-125"); a.add_argument("--light", action="store_true"); a.add_argument("--dark", action="store_true")
    a.add_argument("--size", type=float, default=40, help="about half its width, in pixels"); a.add_argument("--smooth", type=float, default=3.)
    a.add_argument("--to", required=True); a.add_argument("--sheet")
    o = a.parse_args()
    seeds = sorted((int(s.split(":")[0]), *map(float, s.split(":")[1].split(","))) for s in o.seeds.split())
    hues = [tuple(map(int, h.split("-"))) for h in o.hue.split(",") if h]
    if len(seeds) < 2 or not (hues or o.light or o.dark):
        a.error("give at least two seeds, and --hue, --light or --dark")
    for f in (o.to, o.sheet):
        if f and os.path.exists(f):
            stop(f"{f} already exists. Nothing is ever overwritten: choose a new name.")
        if f and not os.path.isdir(os.path.dirname(os.path.abspath(f))):
            stop(f"there is no folder for {f}")
    first, last = seeds[0][0], seeds[-1][0]
    F = read(o.clip, first, last)
    if len(F) != last - first + 1:
        stop(f"the clip holds {len(F)} of the {last - first + 1} pictures asked for")
    n = len(F); expect = np.stack([np.interp(np.arange(n), [s[0] - first for s in seeds], [s[k] for s in seeds]) for k in (1, 2)], 1)
    spot = [find(f, e, o.size, (hues, o.light, o.dark)) for f, e in zip(F, expect)]
    enhance = cv2.createCLAHE(3., (8, 8)); G = [enhance.apply(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)) for f in F]
    T, points, notes = [np.eye(3)], [], []
    for i in range(1, n):
        m, k = camera(G[i - 1], G[i], spot[i - 1], o.size); points.append(k)
        if m is None:
            notes.append(f"picture {first + i}: the background gives too few points, so the camera is taken as standing still"); m = np.eye(3)
        T.append(m @ T[-1])
    t = [i for i in range(n) if spot[i]]
    if len(t) < 2:
        sys.exit("it was found on fewer than two pictures: check the seeds and the colour on a sheet")
    still = np.array([(np.linalg.inv(T[i]) @ [*spot[i][:2], 1.])[:2] for i in t])          # as if the camera had never moved from the first picture
    way = smooth(t, still, o.smooth); off = np.hypot(*(way[np.array(t) - t[0]] - still).T)
    lost = [first + i for i in range(n) if not spot[i]]; cut = [first + i for i in t if spot[i][2]]
    if lost:
        notes.append(f"not found on pictures {lost}: the path there is a guess")
    if cut:
        notes.append(f"cut by the edge of the frame on pictures {cut}: measured places there sit too far inside, and anything drawn along the path has to begin or end outside the frame")
    out = {str(first + i): {"found": [round(v, 1) for v in spot[i][:2]] if spot[i] else None, "smooth": [round(float(v), 1) for v in (T[i] @ [*way[i - t[0]], 1.])[:2]] if t[0] <= i <= t[-1] else None, "camera": T[i][:2].round(6).tolist()} for i in range(n)}
    json.dump({"clip": o.clip, "first": first, "last": last, "path": [[round(float(x), 1), round(float(y), 1), first + t[0] + i] for i, (x, y) in enumerate(way)], "pictures": out, "notes": notes}, open(o.to, "x", encoding="utf-8"), indent=1)
    print(f"found on {len(t)} of {n} pictures; off the smooth path: middle {np.median(off):.1f}, worst {off.max():.1f} pixels; background points: at least {min(points) if points else 0}")
    for s in notes:
        print("note:", s)
    if o.sheet:
        tiles = []
        for i in range(n):
            y = F[i].copy(); q = np.c_[way, np.ones(len(way))] @ T[i][:2].T
            cv2.polylines(y, [np.round(q * 8).astype(np.int32)], False, (255, 255, 255), max(2, y.shape[1] // 640), cv2.LINE_AA, 3)
            if spot[i]:
                cv2.circle(y, (int(spot[i][0]), int(spot[i][1])), int(o.size), (80, 255, 80), max(2, y.shape[1] // 640), cv2.LINE_AA)
            y = cv2.resize(y, (384, round(384 * y.shape[0] / y.shape[1])), interpolation=cv2.INTER_AREA); cv2.putText(y, str(first + i), (6, 18), 0, .5, (80, 255, 80), 1, cv2.LINE_AA); tiles.append(y)
        while len(tiles) % 6:
            tiles.append(np.zeros_like(tiles[0]))
        with open(o.sheet, "xb") as f:          # not cv2.imwrite: on Windows it silently fails in folders with other letters
            f.write(cv2.imencode(".png", np.vstack([np.hstack(tiles[j:j + 6]) for j in range(0, len(tiles), 6)]))[1].tobytes())


main()
