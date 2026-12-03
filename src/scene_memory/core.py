"""Deterministic color components and conservative temporal claims."""
from __future__ import annotations

import math
from collections import deque
from dataclasses import dataclass
from pathlib import Path

MAX_MEDIA_BYTES = 30_000_000
MAX_GAP = 0.18


@dataclass(frozen=True)
class Box:
    x: int
    y: int
    w: int
    h: int

    def contains(self, x, y):
        return self.x <= x < self.x + self.w and self.y <= y < self.y + self.h


@dataclass(frozen=True)
class Observation:
    t: float
    zone: str
    bbox: tuple[int, int, int, int] | None = None
    reason: str | None = None


def safe_media(directory: Path, name: str):
    if not name or Path(name).name != name or name in {".", ".."} or not name.endswith((".webm", ".mp4")):
        raise ValueError("Media must be a local .webm or .mp4 filename")
    base = directory.resolve()
    candidate = (base / name).resolve()
    if candidate.parent != base or not candidate.is_file():
        raise ValueError("Missing media or media escapes clip directory")
    if candidate.stat().st_size <= 0 or candidate.stat().st_size > MAX_MEDIA_BYTES:
        raise ValueError("Invalid or oversized media")
    return candidate


def checked_box(coords, frame_w, frame_h):
    if len(coords) != 4 or not all(type(i) is int for i in coords):
        raise ValueError("ROI requires four integer coordinates")
    box = Box(*coords)
    if not (0 <= box.x < frame_w and 0 <= box.y < frame_h and
            0 < box.w <= frame_w-box.x and 0 < box.h <= frame_h-box.y):
        raise ValueError("ROI outside frame")
    return box


def validate_zones(zones, width, height):
    boxes = {name: checked_box(value, width, height) for name, value in zones.items()}
    if len(boxes) != 2 or any(not name or name in {"unknown", "outside"} for name in boxes):
        raise ValueError("Exactly two named rectangle zones are required")
    a, b = boxes.values()
    if max(a.x,b.x) < min(a.x+a.w,b.x+b.w) and max(a.y,b.y) < min(a.y+a.h,b.y+b.h):
        raise ValueError("Zones overlap")
    return boxes


def components(frame, width, roi, predicate, merge=0):
    points = set()
    for y in range(roi.y, roi.y+roi.h):
        for x in range(roi.x, roi.x+roi.w):
            i = (y*width+x)*3
            if predicate(frame[i], frame[i+1], frame[i+2]):
                points.add((x,y))
    if merge:
        points = {(x+dx,y+dy) for x,y in points for dx in range(-merge,merge+1)
                  for dy in range(-merge,merge+1) if roi.contains(x+dx,y+dy)}
    out = []
    while points:
        first = points.pop()
        q = deque([first])
        coords = [first]
        while q:
            x, y = q.popleft()
            for dx, dy in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,1),(1,-1),(-1,-1)):
                neighbor=(x+dx,y+dy)
                if neighbor in points:
                    points.remove(neighbor)
                    coords.append(neighbor)
                    q.append(neighbor)
        x0=min(x for x,y in coords)
        y0=min(y for x,y in coords)
        w=max(x for x,y in coords)-x0+1
        h=max(y for x,y in coords)-y0+1
        out.append((len(coords), x0, y0, w, h))
    return sorted(out, reverse=True)


def detect(frame, width, time, roi, zones, settings):
    if settings["color"] == "brass":
        pred = lambda r,g,b: r >= 115 and r-g >= 12 and g-b >= 23
    else:
        pred = lambda r,g,b: min(r,g,b)>=settings["brightness"] and max(r,g,b)-min(r,g,b)<50
    raw = components(frame,width,roi,pred,settings.get("dilation",0))
    candidates = [c for c in raw if c[0]>=settings["area"][0] and c[0]<=settings["area"][1]
                  and c[3]>=settings["width"][0] and c[3]<=settings["width"][1]
                  and c[4]>=settings["height"][0] and c[4]<=settings["height"][1]]
    if len(candidates)!=1:
        reason = "Multiple plausible components" if len(candidates)>1 else "No unambiguous component"
        return Observation(time,"unknown",None,reason)
    _, x,y,w,h = candidates[0]
    cx,cy=x+w/2,y+h/2
    zone = next((name for name,box in zones.items() if box.contains(cx,cy)), "outside")
    return Observation(time,zone,(x,y,w,h))


def timeline(observations, duration, confirm=0.1):
    """No entry or exit is asserted across an unknown stretch. Evidence times are relative."""
    if not observations or not math.isfinite(duration) or duration <= observations[-1].t:
        raise ValueError("Missing samples or invalid clip duration")
    if any(not math.isfinite(s.t) or s.t<0 for s in observations) or any(
            b.t<=a.t for a,b in zip(observations,observations[1:])):
        raise ValueError("Timestamps must be strictly increasing")

    state = candidate = first = None
    outgoing = []
    unknown_at = None
    unknown_reasons = set()
    last = None

    def close_unknown(end):
        nonlocal unknown_at
        if unknown_at is not None and end>unknown_at:
            outgoing.append({"kind":"unknown","start":unknown_at,"end":end,
                             "quality":"Unresolved","reason":"; ".join(sorted(unknown_reasons))})
        unknown_at = None
        unknown_reasons.clear()

    for sample in observations:
        if last is not None and sample.t-last>MAX_GAP:
            if unknown_at is None:
                unknown_at=last
            unknown_reasons.add("Sample gap")
            state=candidate=first=None
        last=sample.t
        if sample.zone=="unknown":
            if unknown_at is None:
                unknown_at=sample.t
            unknown_reasons.add(sample.reason or "No reliable evidence")
            state=candidate=first=None
            continue
        if sample.zone != candidate:
            candidate,first=sample.zone,sample.t
            continue
        if sample.t-first+1e-8<confirm:
            continue
        prior=state
        close_unknown(first)
        state=(candidate, first)
        if prior is None or prior[0]==candidate:
            continue
        if prior[0]!="outside":
            outgoing.append({"kind":"leave","zone":prior[0],"start":first,"end":sample.t,
                             "quality":"Rule-confirmed","reason":"Sustained departure; onset bounded by samples."})
        if candidate!="outside":
            outgoing.append({"kind":"enter","zone":candidate,"start":first,"end":sample.t,
                             "quality":"Rule-confirmed","reason":"Sustained occupancy confirmed by later samples."})
    close_unknown(duration)
    return sorted(outgoing,key=lambda e:(e["start"],e["kind"]))
