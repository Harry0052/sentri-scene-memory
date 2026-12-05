import { parseWiseNetTime } from "./time.js";

export interface Tracklet {
  space: string;
  /** Seconds after the recording's clock origin. */
  start: number;
  end: number;
  rawStart: string;
  rawEnd: string;
  repairedStart: boolean;
  repairedEnd: boolean;
}

export interface PersonTrack {
  id: number;
  tracklets: Tracklet[];
}

export interface RoomOverlap {
  personId: number;
  a: string;
  b: string;
  start: number;
  end: number;
}

export interface Occupant {
  id: number;
  spaces: string[];
}

interface RawTracklet {
  location: string;
  start: string;
  end: string;
}

interface RawTrackFile {
  set: number;
  tracks: Array<{ id: number; tracklets: RawTracklet[] }>;
}

export function parseIni(text: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("[") || trimmed.startsWith("#") || trimmed.startsWith(";")) {
      continue;
    }
    const split = trimmed.indexOf("=");
    if (split < 0) continue;
    fields[trimmed.slice(0, split).trim()] = trimmed.slice(split + 1).trim();
  }
  return fields;
}

export function loadTracks(file: RawTrackFile, clock: string): PersonTrack[] {
  const origin = parseWiseNetTime(clock).ms;
  return file.tracks.map((track) => ({
    id: track.id,
    tracklets: track.tracklets.map((tracklet) => {
      const start = parseWiseNetTime(tracklet.start);
      const end = parseWiseNetTime(tracklet.end);
      return {
        space: tracklet.location.trim(),
        start: (start.ms - origin) / 1000,
        end: (end.ms - origin) / 1000,
        rawStart: tracklet.start,
        rawEnd: tracklet.end,
        repairedStart: start.repaired,
        repairedEnd: end.repaired,
      };
    }),
  }));
}

export function trackEnd(people: PersonTrack[]): number {
  let end = 0;
  for (const person of people) {
    for (const tracklet of person.tracklets) end = Math.max(end, tracklet.end);
  }
  return end;
}

export function countTracklets(people: PersonTrack[]): number {
  return people.reduce((sum, person) => sum + person.tracklets.length, 0);
}

/** A transition is a consecutive pair of tracklets whose rooms differ. */
export function countTransitions(people: PersonTrack[]): number {
  let count = 0;
  for (const person of people) {
    for (let index = 1; index < person.tracklets.length; index += 1) {
      const previous = person.tracklets[index - 1];
      const current = person.tracklets[index];
      if (previous && current && previous.space !== current.space) count += 1;
    }
  }
  return count;
}

export function repairedTimestamps(people: PersonTrack[]): number {
  let count = 0;
  for (const person of people) {
    for (const tracklet of person.tracklets) {
      if (tracklet.repairedStart) count += 1;
      if (tracklet.repairedEnd) count += 1;
    }
  }
  return count;
}

/**
 * Two tracklets that both claim the person for the same instant.
 * The end of an interval is exclusive, matching occupancyAt.
 */
export function roomOverlaps(people: PersonTrack[]): RoomOverlap[] {
  const overlaps: RoomOverlap[] = [];
  for (const person of people) {
    for (let i = 0; i < person.tracklets.length; i += 1) {
      for (let j = i + 1; j < person.tracklets.length; j += 1) {
        const left = person.tracklets[i];
        const right = person.tracklets[j];
        if (!left || !right) continue;
        const start = Math.max(left.start, right.start);
        const end = Math.min(left.end, right.end);
        if (end - start > 1e-9) {
          overlaps.push({ personId: person.id, a: left.space, b: right.space, start, end });
        }
      }
    }
  }
  return overlaps;
}

/** Rooms a person occupies at t. A boundary belongs to the tracklet that starts there. */
export function occupancyAt(people: PersonTrack[], time: number): Occupant[] {
  const occupants: Occupant[] = [];
  for (const person of people) {
    const spaces: string[] = [];
    for (const tracklet of person.tracklets) {
      if (time >= tracklet.start && time < tracklet.end) spaces.push(tracklet.space);
    }
    if (spaces.length) occupants.push({ id: person.id, spaces });
  }
  return occupants;
}
