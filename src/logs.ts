export interface VideoLog {
  detector: string;
  setId: number;
  video: string;
  frames: number;
  framesWithDetections: number;
  detections: number;
}

export function parseLog(text: string, detector: string, setId: number): VideoLog {
  const fields: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const split = line.indexOf(":");
    if (split < 0) continue;
    fields[line.slice(0, split).trim()] = line.slice(split + 1).trim();
  }
  const video = fields["Video file"];
  const frames = fields["Number of frames"];
  const withDetections = fields["Number of frames with detections"];
  const detections = fields["Number of detections"];
  if (!video || frames === undefined || withDetections === undefined || detections === undefined) {
    throw new Error(`Incomplete detector log for ${detector} set ${setId}`);
  }
  return {
    detector,
    setId,
    video,
    frames: Number(frames),
    framesWithDetections: Number(withDetections),
    detections: Number(detections),
  };
}

export function sumFrames(logs: VideoLog[], detector: string, setId?: number): number {
  return logs
    .filter((log) => log.detector === detector && (setId === undefined || log.setId === setId))
    .reduce((sum, log) => sum + log.frames, 0);
}

export function sumDetections(logs: VideoLog[], detector: string): number {
  return logs.filter((log) => log.detector === detector).reduce((sum, log) => sum + log.detections, 0);
}
