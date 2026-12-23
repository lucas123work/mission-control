"""Watches the app start in a simulator, and fails if its first page never shows.
The launch picture is about 2.5% bright and the first setup page about 8%."""
import base64, io, subprocess, sys, time
from PIL import Image

device, start, seen, shown = sys.argv[1], time.time(), [], False
while time.time() - start < 240:
    time.sleep(10)
    subprocess.run(["xcrun", "simctl", "io", device, "screenshot", "screen.png"], check=True, capture_output=True)
    picture = Image.open("screen.png").convert("RGB")
    tones = picture.convert("L").histogram()
    bright = sum(tones[90:]) / sum(tones)
    seen.append(f"{time.time() - start:.0f}s {bright:.1%}")
    small = io.BytesIO()
    picture.resize((240, round(240 * picture.height / picture.width))).save(small, "JPEG", quality=45)
    print("SCREEN", seen[-1], base64.b64encode(small.getvalue()).decode(), flush=True)
    if len(seen) > 1 and bright > 0.04 and time.time() - start > 30:
        shown = True
        break
print(f"::{'notice' if shown else 'error'}::The first page {'showed' if shown else 'never showed'}. Brightness: {', '.join(seen)}")
sys.exit(0 if shown else 1)
