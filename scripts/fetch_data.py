"""Optional provenance refresh; the bundled excerpts make normal use offline."""
import hashlib
import subprocess
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

MEDIA = (
    ("Mechanical_movement_of_pendulum_clock.webm", "clock.webm", "4.2", "069d9a266f584f14f009a2bc7d2e7fbc20cc87bdffebb8be87573ca939d2eb8b"),
    ("Slow_motion_video_of_cup_falling_on_floor.webm", "cup.webm", "2.4", "ad512d2293238ce0cd394979d0e22b74f91be31041793bd6884e0ac32f0d1ae7"),
)

if __name__ == "__main__":
    demo = Path(__file__).resolve().parents[1] / "demo"
    with tempfile.TemporaryDirectory() as tmp:
        for name, excerpt, duration, expected in MEDIA:
            key = hashlib.md5(name.encode(), usedforsecurity=False).hexdigest()
            url = f"https://upload.wikimedia.org/wikipedia/commons/{key[0]}/{key[:2]}/{urllib.parse.quote(name)}"
            req = urllib.request.Request(url, headers={"User-Agent": "SentriSceneMemory/0.1 (rights-cleared media provenance; Wikimedia Commons)"})
            with urllib.request.urlopen(req, timeout=30) as response:
                data = response.read(5_000_000)
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError(f"Unexpected source content: {name}")
            path = Path(tmp) / name
            path.write_bytes(data)
            dest = Path(tmp) / excerpt
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-t", duration, "-an", "-c", "copy", "-y", str(dest)], check=True)
            (demo / excerpt).write_bytes(dest.read_bytes())
