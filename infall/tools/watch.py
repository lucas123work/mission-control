"""Opens the built app in an iPhone simulator and watches it start. Fails if its first page never shows, or if it closes by itself.
The launch picture is about 2.5% bright and the first setup page about 8%. Every step has a time limit and says how long it took."""
import base64, io, json, os, subprocess, sys, time
from PIL import Image

APP, NAME = sys.argv[1], "com.example.infall"
seen = []


def simctl(*words, limit=120, must=True):
    start = time.time()
    try:
        r = subprocess.run(["xcrun", "simctl", *words], capture_output=True, text=True, timeout=limit)
        ok, out = r.returncode == 0, (r.stdout + r.stderr).strip()
    except subprocess.TimeoutExpired:
        ok, out = False, f"no answer in {limit} s"
    if words[0] != "list":
        print(f"{'ok  ' if ok else 'FAIL'} {words[0]}: {time.time() - start:.0f} s {'' if ok else out[-300:]}", flush=True)
    if must and not ok:
        end(f"The simulator failed at '{words[0]}': {out[-200:]}")
    return ok, out


def busy():
    """What is using the Mac's processors, so a slow start can be blamed on the right program."""
    rows = subprocess.run(["ps", "-Ao", "pcpu=,comm="], capture_output=True, text=True).stdout.splitlines()
    top = sorted((r.split(None, 1) for r in rows if len(r.split(None, 1)) == 2), key=lambda r: -float(r[0]))[:6]
    print(f"busy at {time.time() - start:.0f} s, load {os.getloadavg()[0]:.0f}:", ", ".join(f"{n.rsplit('/', 1)[-1][:34]} {c}%" for c, n in top), flush=True)


def alive(pid):
    """A simulator app is a process on the Mac itself, so this needs no answer from the simulator."""
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        pass
    state = subprocess.run(["ps", "-o", "stat=,command=", "-p", str(pid)], capture_output=True, text=True).stdout.strip()
    print("process:", state or "gone", flush=True)
    return bool(state) and not state.startswith("Z") and "App.app" in state


def end(problem):
    print(f"::{'error' if problem else 'notice'}::{problem or 'The first page showed'}. Brightness: {', '.join(seen) or 'not read'}")
    sys.exit(1 if problem else 0)


phones = [d for l in json.loads(simctl("list", "devices", "available", "-j")[1])["devices"].values() for d in l if d["name"].startswith("iPhone")]
device = phones[0]["udid"]
print(phones[0]["name"], flush=True)
simctl("boot", device)
simctl("bootstatus", device, "-b", limit=420)
simctl("install", device, APP, limit=600)
out = simctl("launch", device, NAME, limit=300)[1]      # answers "com.example.infall: 1234"
number = out.rsplit(":", 1)[-1].strip()
if not number.isdigit():
    end(f"The app started with no process number: {out[-200:]}")

start = time.time()
while time.time() - start < 660:
    time.sleep(20)
    busy()
    if not simctl("io", device, "screenshot", "screen.png", limit=200, must=False)[0]:
        continue
    picture = Image.open("screen.png").convert("RGB")
    tones = picture.convert("L").histogram()
    bright = sum(tones[90:]) / sum(tones)
    seen.append(f"{time.time() - start:.0f}s {bright:.1%}")
    small = io.BytesIO()
    picture.resize((240, round(240 * picture.height / picture.width))).save(small, "JPEG", quality=45)
    print("SCREEN", seen[-1], base64.b64encode(small.getvalue()).decode(), flush=True)
    if len(seen) > 1 and bright > 0.04 and time.time() - start > 30:
        end(None if alive(int(number)) else "The app closed by itself")
end("The first page never showed" if alive(int(number)) else "The app closed by itself")
