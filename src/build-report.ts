import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { scoreDetections, type DetectionFile, type DetectionScore } from "./detect.js";
import { parseLog, sumFrames, type VideoLog } from "./logs.js";
import {
  countTracklets,
  countTransitions,
  loadTracks,
  parseIni,
  repairedTimestamps,
  roomOverlaps,
  trackEnd,
  type PersonTrack,
  type RoomOverlap,
} from "./memory.js";
import { PAPER_PEOPLE, PAPER_SET_FRAMES, PAPER_SET_PEOPLE, PAPER_TOTAL_FRAMES, paperColumnSum } from "./paper.js";
import { clipDir, dataDir, root } from "./paths.js";

export interface DoorRegion {
  id: string;
  xywh: [number, number, number, number];
}

export interface ClipSpec {
  id: string;
  file: string;
  boxes: string;
  setId: number;
  camera: number;
  source: string;
  label: string;
  duration_s: number;
  frames: number;
  coord_width: number;
  coord_height: number;
  space: string;
  doors: DoorRegion[];
}

export interface MemorySet {
  id: number;
  fps: number;
  width: number;
  height: number;
  clock: string;
  track_end_s: number;
  people: PersonTrack[];
  overlaps: RoomOverlap[];
  transitions: number;
  repaired_timestamps: number;
}

export interface Report {
  schema_version: 2;
  source: {
    dataset: string;
    doi: string;
    creators: string;
    licence: string;
    licence_url: string;
    catalogue_tag: string;
    paper: string;
    paper_url: string;
    location: string;
    consent: string;
  };
  finding: {
    paper_set1_frames: number;
    logged_set1_frames: number;
    paper_total_frames: number;
    logged_total_frames: number;
    paper_column_sum_as_printed: number;
    paper_column_sum_with_logged_set1: number;
    set9_paper_frames: number;
    set9_logged_frames: number;
    video9_1_logged_frames: number;
    people: number;
    paper_people: number;
    readme_people: number;
    tracklets: number;
    transitions: number;
    overlaps: number;
    overlap_seconds: number;
    shared_clock: string;
    sets_sharing_clock: number;
    repaired_timestamps: number;
    decoded_frames: Array<{ video: string; frames: number }>;
  };
  detectors: DetectionScore[];
  sets: MemorySet[];
  clips: ClipSpec[];
}

const DETECTORS = ["YOLOv3_608", "SSD_512", "HOG_SVM"] as const;

const CLIP_INPUTS = [
  {
    id: "set1-cam1",
    file: "clips/set1-cam1.mp4",
    boxes: "boxes/video1_1.manual.json",
    setId: 1,
    camera: 1,
    source: "video1_1.avi",
    label: "Set 1 · camera 1 · space 1, looking at doors d1 and d2",
  },
  {
    id: "set1-cam4",
    file: "clips/set1-cam4.mp4",
    boxes: "boxes/video1_4.manual.json",
    setId: 1,
    camera: 4,
    source: "video1_4.avi",
    label: "Set 1 · camera 4 · space 2, the office, looking at doors d2, d5 and d6",
  },
  {
    id: "set2-cam4",
    file: "clips/set2-cam4.mp4",
    boxes: "boxes/video2_4.manual.json",
    setId: 2,
    camera: 4,
    source: "video2_4.avi",
    label: "Set 2 · camera 4 · space 2, including the 2.00 s double booking",
  },
] as const;

const SCORES: Array<{ video: string; manual: string; algorithm: string; file: string }> = [
  { video: "video1_1.avi", manual: "video1_1.manual.json", algorithm: "YOLOv3_608", file: "video1_1.YOLOv3_608.json" },
  { video: "video1_1.avi", manual: "video1_1.manual.json", algorithm: "SSD_512", file: "video1_1.SSD_512.json" },
  { video: "video1_1.avi", manual: "video1_1.manual.json", algorithm: "HOG_SVM", file: "video1_1.HOG_SVM.json" },
  { video: "video1_4.avi", manual: "video1_4.manual.json", algorithm: "YOLOv3_608", file: "video1_4.YOLOv3_608.json" },
  { video: "video1_4.avi", manual: "video1_4.manual.json", algorithm: "HOG_SVM", file: "video1_4.HOG_SVM.json" },
  { video: "video2_4.avi", manual: "video2_4.manual.json", algorithm: "YOLOv3_608", file: "video2_4.YOLOv3_608.json" },
];

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

export function loadLogs(): VideoLog[] {
  const logs: VideoLog[] = [];
  for (const detector of DETECTORS) {
    const detectorDir = path.join(dataDir, "logs", detector);
    for (const setName of readdirSync(detectorDir)) {
      const setId = Number(setName.replace("set_", ""));
      const setDir = path.join(detectorDir, setName);
      for (const fileName of readdirSync(setDir)) {
        if (!fileName.endsWith("_info.txt")) continue;
        logs.push(parseLog(readFileSync(path.join(setDir, fileName), "utf8"), detector, setId));
      }
    }
  }
  return logs;
}

export function loadElementNames(): Map<string, string> {
  const names = new Map<string, string>();
  const text = readFileSync(path.join(dataDir, "element_IDs.txt"), "utf8");
  for (const line of text.split(/\r?\n/)) {
    const [identifier, abbreviation] = line.split(";").map((part) => part.trim());
    if (identifier && abbreviation && identifier.startsWith("Ifc")) names.set(identifier, abbreviation);
  }
  return names;
}

interface CalibrationFile {
  deviceID: string;
  isHostedBy: string;
  regionsOfInterest: Array<{ xywh: number[]; represents: string }>;
}

export function doorsFor(camera: number, elements: Map<string, string>): { space: string; doors: DoorRegion[] } {
  const calibration = readJson<CalibrationFile>(
    path.join(dataDir, "calibration", "1280_720", `cam_${camera}.json`),
  );
  const space = elements.get(calibration.isHostedBy) ?? calibration.isHostedBy;
  const doors = calibration.regionsOfInterest.map((region) => ({
    id: elements.get(region.represents) ?? region.represents,
    xywh: region.xywh.slice(0, 4) as [number, number, number, number],
  }));
  return { space: space.replace(/^s(\d+)$/, "space $1"), doors };
}

function probeClip(file: string): { duration: number; frames: number; width: number; height: number } {
  const output = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height,nb_frames,duration",
      "-of",
      "json",
      file,
    ],
    { encoding: "utf8" },
  );
  const parsed = JSON.parse(output) as { streams?: Array<{ width?: number; height?: number; nb_frames?: string; duration?: string }> };
  const stream = parsed.streams?.[0];
  if (!stream?.width || !stream.height || !stream.nb_frames || !stream.duration) {
    throw new Error(`ffprobe could not read ${file}`);
  }
  return {
    duration: Number(stream.duration),
    frames: Number(stream.nb_frames),
    width: stream.width,
    height: stream.height,
  };
}

export function buildReport(): Report {
  const elements = loadElementNames();
  const logs = loadLogs();
  const yolo = logs.filter((log) => log.detector === "YOLOv3_608");
  for (const detector of DETECTORS) {
    if (sumFrames(logs, detector) !== sumFrames(logs, "YOLOv3_608")) {
      throw new Error(`${detector} frame total disagrees with YOLOv3_608`);
    }
  }

  const sets: MemorySet[] = [];
  for (let setId = 1; setId <= 11; setId += 1) {
    const directory = path.join(dataDir, "tracking", `set_${setId}`);
    const ini = parseIni(readFileSync(path.join(directory, "setinfo.ini"), "utf8"));
    const raw = readJson<{ set: number; tracks: Array<{ id: number; tracklets: Array<{ location: string; start: string; end: string }> }> }>(
      path.join(directory, "gt.json"),
    );
    if (raw.set !== setId) throw new Error(`Set file ${setId} declares set ${raw.set}`);
    const clock = ini.initialTime;
    if (!clock) throw new Error(`Set ${setId} has no clock`);
    const people = loadTracks(raw, clock);
    sets.push({
      id: setId,
      fps: Number(ini.frameRate),
      width: Number(ini.imWidth),
      height: Number(ini.imHeight),
      clock,
      track_end_s: trackEnd(people),
      people,
      overlaps: roomOverlaps(people),
      transitions: countTransitions(people),
      repaired_timestamps: repairedTimestamps(people),
    });
  }

  const people = sets.reduce((sum, set) => sum + set.people.length, 0);
  const tracklets = sets.reduce((sum, set) => sum + countTracklets(set.people), 0);
  const transitions = sets.reduce((sum, set) => sum + set.transitions, 0);
  const overlaps = sets.flatMap((set) => set.overlaps.map((overlap) => ({ setId: set.id, ...overlap })));
  if (overlaps.length !== 1) throw new Error(`Expected one room overlap, found ${overlaps.length}`);
  const overlap = overlaps[0];
  if (!overlap) throw new Error("Missing overlap");
  const clocks = new Set(sets.map((set) => set.clock));
  if (clocks.size !== 1) throw new Error("Recordings no longer share one clock");
  const sharedClock = sets[0]?.clock;
  if (!sharedClock) throw new Error("No recordings");

  const loggedSet1 = sumFrames(logs, "YOLOv3_608", 1);
  const loggedTotal = sumFrames(logs, "YOLOv3_608");
  const loggedSet9 = sumFrames(logs, "YOLOv3_608", 9);
  const video91 = yolo.find((log) => log.setId === 9 && log.video === "video9_1.avi");
  if (!video91) throw new Error("Missing video9_1 log");

  const readme = readFileSync(path.join(dataDir, "UPSTREAM_README.md"), "utf8");
  const readmeMatch = readme.match(/include (\d+) people tracks/);
  if (!readmeMatch) throw new Error("Upstream README no longer states a people-track count");
  const readmePeople = Number(readmeMatch[1]);

  const clips: ClipSpec[] = CLIP_INPUTS.map((clip) => {
    const probed = probeClip(path.join(clipDir, path.basename(clip.file)));
    const logged = yolo.find((log) => log.setId === clip.setId && log.video === clip.source);
    if (!logged) throw new Error(`No log for ${clip.source}`);
    if (probed.frames !== logged.frames) {
      throw new Error(`${clip.source} decodes to ${probed.frames} frames; the log says ${logged.frames}`);
    }
    const geometry = doorsFor(clip.camera, elements);
    return {
      ...clip,
      duration_s: probed.duration,
      frames: probed.frames,
      coord_width: 1280,
      coord_height: 720,
      space: geometry.space,
      doors: geometry.doors,
    };
  });

  const detectors = SCORES.map((score) => {
    const groundTruth = readJson<DetectionFile>(path.join(dataDir, "detections", score.manual));
    const detections = readJson<DetectionFile>(path.join(dataDir, "detections", score.file));
    return scoreDetections(groundTruth, detections);
  });

  for (let index = 0; index < sets.length; index += 1) {
    const set = sets[index];
    const expected = PAPER_SET_PEOPLE[index];
    if (!set || set.people.length !== expected) {
      throw new Error(`Set ${index + 1} people ${set?.people.length} != paper ${expected}`);
    }
  }
  if (people !== PAPER_PEOPLE) throw new Error(`People ${people} != paper ${PAPER_PEOPLE}`);

  const printedSum = paperColumnSum(PAPER_SET_FRAMES);
  const correctedSum = printedSum - (PAPER_SET_FRAMES[0] ?? 0) + loggedSet1;

  return {
    schema_version: 2,
    source: {
      dataset: "WiseNET multi-camera dataset",
      doi: "10.4121/uuid:c1fb5962-e939-4c51-bfd5-eac6f2935d44",
      creators: "Roberto Marroquin, Julien Dubois and Christophe Nicolle",
      licence: "CC BY-NC-SA 4.0",
      licence_url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
      catalogue_tag: "The 4TU catalogue page is tagged CC0. The LICENSE.txt inside the archive says CC BY-NC-SA 4.0. This project follows the file in the archive.",
      paper: "Marroquin, Dubois and Nicolle, WiseNET: An indoor multi-camera multi-space dataset with contextual information and annotations for people detection and tracking, Data in Brief, 2019.",
      paper_url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6838453/",
      location: "Institut Marey et Maison de la Métallurgie (I3M), Dijon, France",
      consent: "The paper states that each person who appears signed informed written consent.",
    },
    finding: {
      paper_set1_frames: PAPER_SET_FRAMES[0] ?? 0,
      logged_set1_frames: loggedSet1,
      paper_total_frames: PAPER_TOTAL_FRAMES,
      logged_total_frames: loggedTotal,
      paper_column_sum_as_printed: printedSum,
      paper_column_sum_with_logged_set1: correctedSum,
      set9_paper_frames: PAPER_SET_FRAMES[8] ?? 0,
      set9_logged_frames: loggedSet9,
      video9_1_logged_frames: video91.frames,
      people,
      paper_people: PAPER_PEOPLE,
      readme_people: readmePeople,
      tracklets,
      transitions,
      overlaps: overlaps.length,
      overlap_seconds: overlap.end - overlap.start,
      shared_clock: sharedClock,
      sets_sharing_clock: sets.length,
      repaired_timestamps: sets.reduce((sum, set) => sum + set.repaired_timestamps, 0),
      decoded_frames: clips.map((clip) => ({ video: clip.source, frames: clip.frames })),
    },
    detectors,
    sets,
    clips,
  };
}

function main(): void {
  const report = buildReport();
  const destination = path.join(root, "build");
  mkdirSync(destination, { recursive: true });
  writeFileSync(path.join(destination, "report.json"), JSON.stringify(report, null, 2) + "\n");
}

const entry = process.argv[1];
if (entry && path.resolve(entry) === path.resolve(new URL(import.meta.url).pathname)) {
  main();
}
