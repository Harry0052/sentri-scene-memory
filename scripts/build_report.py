"""Probe fixed frame coordinates on the two rights-cleared source recordings."""
import json
import subprocess
from pathlib import Path

from scene_memory.core import checked_box, detect, safe_media, validate_zones

BASE=Path(__file__).resolve().parents[1]/"demo"
CLOCK = {
    "id":"clock", "source":"clock.webm", "x":320, "y":240,
    "duration": 4.2, "roi":[121,226,48,14],
    "zones":{"Left swing":[121,226,25,14],"Right swing":[146,226,23,14]},
    "settings":{"color":"brass","area":[22,250],"width":[6,29],"height":[5,14]},
}
CUP = {
    "id":"cup", "source":"cup.webm", "x":320, "y":206,
    "duration": 2.4, "confirm": 0.05, "roi":[95,0,147,145],
    "zones":{"Upper fall":[95,0,147,45],"Lower fall":[95,45,147,100]},
    "settings":{"color":"light","brightness":92,"dilation":2,"area":[700,4000],"width":[30,80],"height":[8,68]},
}


def observe(preset):
    f=safe_media(BASE,preset["source"])
    w,h=preset["x"],preset["y"]
    roi=checked_box(preset["roi"],w,h)
    zones=validate_zones(preset["zones"],w,h)
    stream=subprocess.run(["ffmpeg","-v","error","-threads","1","-i",str(f),"-t",str(preset["duration"]),
        "-an","-vf",f"fps=20,scale={w}:{h}","-pix_fmt","rgb24","-threads","1",
        "-f","rawvideo","-"],check=True,capture_output=True).stdout
    size=w*h*3
    if len(stream)%size: raise ValueError("Truncated decoded frame")
    return [detect(stream[i:i+size],w,round(i/size/20,3),roi,zones,preset["settings"])
            for i in range(0,len(stream),size)]


META = {
    "clock": {"title": "Brass pendulum", "object": "Brass loop", "credit": "Darklanlan", "license": "CC0 1.0", "license_url":"https://creativecommons.org/publicdomain/zero/1.0/", "source_url":"https://commons.wikimedia.org/wiki/File:Mechanical_movement_of_pendulum_clock.webm"},
    "cup": {"title": "Falling glass cup", "object": "Glass cup", "credit": "Pittigrilli", "license": "CC BY-SA 4.0", "license_url":"https://creativecommons.org/licenses/by-sa/4.0/", "source_url":"https://commons.wikimedia.org/wiki/File:Slow_motion_video_of_cup_falling_on_floor.webm"},
}
def report():
    from scene_memory.core import timeline
    from dataclasses import asdict
    rows=[]
    for preset in (CLOCK,CUP):
        obs=observe(preset)
        rows.append({**META[preset["id"]],**{k:preset[k] for k in ("id","duration","zones","source","x","y")},
                     "observations":[asdict(s) for s in obs],
                     "events":timeline(obs,preset["duration"],preset.get("confirm",0.1))})
    return {"schema_version":1,"sample_hz":20,"clips":rows}

if __name__=="__main__":
    (BASE/"report.json").write_text(json.dumps(report(),indent=2)+"\n")
