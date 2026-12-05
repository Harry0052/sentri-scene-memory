import type { ClipSpec, MemorySet, Report } from "./build-report.js";
import { occupancyAt, type PersonTrack } from "./memory.js";

const SPACE_COLOR: Record<string, string> = {
  "space 1": "#b08968",
  "space 2": "#5f8d6a",
  "space 3": "#5d7c99",
  "space 4": "#c47b5a",
  "space 5": "#8a7399",
  "space 6": "#6f7f78",
};

interface ManualFile {
  frames: Array<{ n: number; boxes: Array<{ x: number; y: number; w: number; h: number; id?: number }> }>;
}

function required<T>(value: T | null, name: string): T {
  if (value === null) throw new Error(`Demo markup is missing ${name}`);
  return value;
}

const sets = required(document.querySelector<HTMLDivElement>("#sets"), "sets");
const note = required(document.querySelector<HTMLParagraphElement>("#note"), "note");
const stage = required(document.querySelector<HTMLDivElement>("#stage"), "stage");
const scrub = required(document.querySelector<HTMLInputElement>("#scrub"), "scrub");
const clock = required(document.querySelector<HTMLSpanElement>("#clock"), "clock");
const chart = required(document.querySelector<HTMLDivElement>("#chart"), "chart");
const legend = required(document.querySelector<HTMLDivElement>("#legend"), "legend");
const roster = required(document.querySelector<HTMLUListElement>("#roster"), "roster");
const showDoors = required(document.querySelector<HTMLInputElement>("#show-doors"), "show-doors");
const showBoxes = required(document.querySelector<HTMLInputElement>("#show-boxes"), "show-boxes");

let report: Report;
let current = 1;
let time = 0;
let ignoreVideo = false;
const boxCache = new Map<string, Map<number, ManualFile["frames"][number]["boxes"]>>();

function formatTime(seconds: number): string {
  const absolute = Math.max(0, seconds);
  const minutes = Math.floor(absolute / 60);
  const rest = absolute - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}

function color(space: string): string {
  return SPACE_COLOR[space] ?? "#8a8175";
}

function activeSet(): MemorySet {
  const found = report.sets.find((item) => item.id === current);
  if (!found) throw new Error(`Missing set ${current}`);
  return found;
}

function clipsFor(setId: number): ClipSpec[] {
  return report.clips.filter((clip) => clip.setId === setId);
}

function durationOf(set: MemorySet): number {
  const clipDuration = Math.max(0, ...clipsFor(set.id).map((clip) => clip.duration_s));
  return Math.max(set.track_end_s, clipDuration, 0.01);
}

function videos(): HTMLVideoElement[] {
  return [...stage.querySelectorAll("video")];
}

async function boxesFor(clip: ClipSpec): Promise<Map<number, ManualFile["frames"][number]["boxes"]>> {
  const cached = boxCache.get(clip.id);
  if (cached) return cached;
  const response = await fetch(clip.boxes);
  if (!response.ok) throw new Error(`Could not load boxes for ${clip.id}`);
  const file = (await response.json()) as ManualFile;
  const map = new Map(file.frames.map((frame) => [frame.n, frame.boxes]));
  boxCache.set(clip.id, map);
  return map;
}

function paintOverlays(): void {
  const set = activeSet();
  const frame = Math.max(0, Math.round(time * set.fps));
  for (const clip of stage.querySelectorAll<HTMLElement>(".clip")) {
    const svg = clip.querySelector("svg");
    const id = clip.dataset.clip;
    const spec = report.clips.find((item) => item.id === id);
    if (!svg || !spec) continue;
    svg.replaceChildren();
    if (showDoors.checked) {
      for (const door of spec.doors) {
        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("x", String(door.xywh[0]));
        rect.setAttribute("y", String(door.xywh[1]));
        rect.setAttribute("width", String(door.xywh[2]));
        rect.setAttribute("height", String(door.xywh[3]));
        rect.setAttribute("fill", "rgba(255,252,246,0.08)");
        rect.setAttribute("stroke", "#1c1915");
        rect.setAttribute("stroke-width", "6");
        svg.append(rect);
        const edge = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        edge.setAttribute("x", String(door.xywh[0]));
        edge.setAttribute("y", String(door.xywh[1]));
        edge.setAttribute("width", String(door.xywh[2]));
        edge.setAttribute("height", String(door.xywh[3]));
        edge.setAttribute("fill", "none");
        edge.setAttribute("stroke", "#f4efe4");
        edge.setAttribute("stroke-width", "2");
        svg.append(edge);
        const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
        label.setAttribute("x", String(door.xywh[0] + 6));
        label.setAttribute("y", String(door.xywh[1] + 22));
        label.setAttribute("fill", "#f4efe4");
        label.setAttribute("stroke", "#1c1915");
        label.setAttribute("stroke-width", "0.6");
        label.setAttribute("font-size", "22");
        label.textContent = door.id;
        svg.append(label);
      }
    }
    if (showBoxes.checked) {
      const boxes = boxCache.get(spec.id)?.get(frame) ?? [];
      for (const box of boxes) {
        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("x", String(box.x));
        rect.setAttribute("y", String(box.y));
        rect.setAttribute("width", String(box.w));
        rect.setAttribute("height", String(box.h));
        rect.setAttribute("fill", "rgba(141, 59, 34, 0.18)");
        rect.setAttribute("stroke", "#e7b19a");
        rect.setAttribute("stroke-width", "3");
        svg.append(rect);
        if (box.id !== undefined) {
          const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
          label.setAttribute("x", String(box.x + 4));
          label.setAttribute("y", String(Math.max(18, box.y - 6)));
          label.setAttribute("fill", "#e7b19a");
          label.setAttribute("font-size", "20");
          label.textContent = `person ${box.id}`;
          svg.append(label);
        }
      }
    }
  }
}

function paintChart(set: MemorySet): void {
  const people = set.people;
  const duration = durationOf(set);
  const row = 28;
  const width = 1000;
  const height = Math.max(people.length, 1) * row;
  const names = people.map((person) => `<span>Person ${person.id}</span>`).join("");
  const segments: string[] = [];
  for (const [index, person] of people.entries()) {
    for (const tracklet of person.tracklets) {
      const x = (tracklet.start / duration) * width;
      const w = Math.max(1.5, ((tracklet.end - tracklet.start) / duration) * width);
      segments.push(
        `<rect class="segment" data-time="${tracklet.start}" x="${x.toFixed(2)}" y="${index * row + 4}" width="${w.toFixed(2)}" height="${row - 8}" rx="3" fill="${color(tracklet.space)}"><title>${tracklet.space}, ${formatTime(tracklet.start)}–${formatTime(tracklet.end)}</title></rect>`,
      );
    }
    for (const overlap of set.overlaps.filter((item) => item.personId === person.id)) {
      const x = (overlap.start / duration) * width;
      const w = Math.max(2, ((overlap.end - overlap.start) / duration) * width);
      segments.push(
        `<rect x="${x.toFixed(2)}" y="${index * row + 2}" width="${w.toFixed(2)}" height="${row - 4}" fill="none" stroke="#8d3b22" stroke-width="2"><title>In ${overlap.a} and ${overlap.b}</title></rect>`,
      );
    }
  }
  const cursor = (time / duration) * width;
  chart.innerHTML = `<div class="chart-wrap"><div class="names" style="grid-template-rows: repeat(${people.length}, ${row}px)">${names}</div><div class="chart-scroll"><svg viewBox="0 0 ${width} ${height}" style="height:${height}px" role="img" aria-label="Room timeline">${segments.join("")}<line x1="${cursor}" x2="${cursor}" y1="0" y2="${height}" stroke="#1c1915" stroke-width="1.5"/></svg></div></div>`;
  chart.querySelector("svg")?.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    const segment = target?.closest("rect.segment");
    const marked = segment?.getAttribute("data-time");
    if (marked) {
      seek(Number(marked));
      return;
    }
    const svg = chart.querySelector("svg");
    if (!svg) return;
    const bounds = svg.getBoundingClientRect();
    const ratio = (event.clientX - bounds.left) / bounds.width;
    seek(ratio * duration);
  });
}

function paintRoster(people: PersonTrack[]): void {
  const occupants = occupancyAt(people, time);
  roster.replaceChildren();
  if (!occupants.length) {
    const item = document.createElement("li");
    item.textContent = "No tracked person at this instant.";
    roster.append(item);
    return;
  }
  for (const occupant of occupants) {
    const item = document.createElement("li");
    const rooms = occupant.spaces.join(" and ");
    item.textContent = `Person ${occupant.id}`;
    const where = document.createElement("span");
    where.textContent = rooms;
    item.append(where);
    if (occupant.spaces.length > 1) {
      item.className = "conflict";
      where.textContent = `${rooms} — both tracklets claim this instant`;
    }
    roster.append(item);
  }
}

function paint(): void {
  const set = activeSet();
  const duration = durationOf(set);
  scrub.max = String(duration);
  scrub.value = String(time);
  scrub.setAttribute("aria-valuemax", String(duration));
  scrub.setAttribute("aria-valuenow", time.toFixed(2));
  scrub.setAttribute("aria-valuetext", formatTime(time));
  clock.textContent = formatTime(time);
  paintChart(set);
  paintRoster(set.people);
  paintOverlays();
}

function seek(next: number, source?: HTMLVideoElement): void {
  const duration = durationOf(activeSet());
  time = Math.min(duration, Math.max(0, next));
  ignoreVideo = true;
  for (const video of videos()) {
    if (video === source) continue;
    const limit = Number.isFinite(video.duration) ? video.duration : time;
    const target = Math.min(time, limit);
    if (Math.abs(video.currentTime - target) > 0.08) video.currentTime = target;
  }
  paint();
  window.setTimeout(() => {
    ignoreVideo = false;
  }, 200);
}

function renderStage(): void {
  const set = activeSet();
  const clips = clipsFor(set.id);
  stage.replaceChildren();
  const overlap = set.overlaps[0];
  const repaired = set.repaired_timestamps
    ? " One source timestamp had an extra hyphen and was read as the set clock."
    : "";
  if (!clips.length) {
    note.textContent = `Set ${set.id} has ${set.people.length} ${set.people.length === 1 ? "person" : "people"} and no video excerpt in this demo. The chart is the manual room memory.${repaired}`;
    const empty = document.createElement("p");
    empty.className = "empty-stage";
    empty.textContent = "Video excerpts are the two set-1 cameras and the set-2 office camera. The other eight recordings are tracks only.";
    stage.append(empty);
  } else {
    const clipEnd = Math.max(...clips.map((clip) => clip.duration_s));
    const tail = clipEnd - set.track_end_s;
    note.textContent = `Tracks for set ${set.id} end at ${formatTime(set.track_end_s)}.${tail > 0.2 ? ` The video continues for ${tail.toFixed(1)} s after the last track.` : ""}${repaired}`;
    const wrap = document.createElement("div");
    wrap.className = clips.length === 1 ? "videos single" : "videos";
    for (const clip of clips) {
      const figure = document.createElement("figure");
      figure.className = "clip";
      figure.dataset.clip = clip.id;
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.src = clip.file;
      video.setAttribute("aria-label", clip.label);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", `0 0 ${clip.coord_width} ${clip.coord_height}`);
      const frame = document.createElement("div");
      frame.className = "stage";
      frame.append(video, svg);
      const caption = document.createElement("p");
      caption.textContent = `${clip.label}. ${clip.frames.toLocaleString("en-US")} source frames.`;
      figure.append(frame, caption);
      wrap.append(figure);
      video.addEventListener("timeupdate", () => {
        if (ignoreVideo || video.paused) return;
        seek(video.currentTime, video);
      });
      void boxesFor(clip).then(() => {
        if (current === set.id) paintOverlays();
      }).catch(() => {
        caption.textContent += " Manual boxes did not load.";
      });
    }
    stage.append(wrap);
  }
  const spaces = [...new Set(set.people.flatMap((person) => person.tracklets.map((tracklet) => tracklet.space)))];
  legend.replaceChildren();
  for (const space of spaces) {
    const item = document.createElement("span");
    const swatch = document.createElement("i");
    swatch.className = "swatch";
    swatch.style.background = color(space);
    item.append(swatch, document.createTextNode(space));
    legend.append(item);
  }
  if (overlap) {
    const item = document.createElement("span");
    item.textContent = "Outlined bar: both rooms at once";
    legend.append(item);
  }
  time = overlap ? (overlap.start + overlap.end) / 2 : 0;
  seek(time);
}

function selectSet(setId: number): void {
  current = setId;
  for (const button of sets.querySelectorAll("button")) {
    button.setAttribute("aria-selected", String(button.dataset.set === String(setId)));
  }
  for (const video of videos()) video.pause();
  renderStage();
}

function mount(loaded: Report): void {
  report = loaded;
  sets.replaceChildren();
  for (const set of report.sets) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.set = String(set.id);
    button.setAttribute("role", "tab");
    button.textContent = `Set ${set.id}`;
    if (clipsFor(set.id).length) button.classList.add("has-clip");
    button.addEventListener("click", () => selectSet(set.id));
    sets.append(button);
  }
  scrub.addEventListener("input", () => seek(Number(scrub.value)));
  showDoors.addEventListener("change", paintOverlays);
  showBoxes.addEventListener("change", paintOverlays);
  selectSet(2);
}

const response = await fetch("report.json");
if (!response.ok) {
  note.textContent = "The memory file did not load. The figures above are still the measured ones.";
} else {
  mount((await response.json()) as Report);
}
