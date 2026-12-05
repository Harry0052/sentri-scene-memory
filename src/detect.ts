export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  confidence?: number;
  id?: number;
  roi?: string;
}

export interface FrameBoxes {
  n: number;
  boxes: Box[];
}

export interface DetectionFile {
  video: string;
  algorithm: string;
  width: number;
  height: number;
  frames: FrameBoxes[];
}

export interface DetectionScore {
  video: string;
  algorithm: string;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  /** All-point interpolated average precision at IoU 0.5 (PASCAL VOC 2010). */
  ap50: number;
  groundTruthBoxes: number;
  detectionBoxes: number;
}

export function intersectionOverUnion(left: Box, right: Box): number {
  const x1 = Math.max(left.x, right.x);
  const y1 = Math.max(left.y, right.y);
  const x2 = Math.min(left.x + left.w, right.x + right.w);
  const y2 = Math.min(left.y + left.h, right.y + right.h);
  const width = Math.max(0, x2 - x1);
  const height = Math.max(0, y2 - y1);
  const intersection = width * height;
  const union = left.w * left.h + right.w * right.h - intersection;
  return union > 0 ? intersection / union : 0;
}

interface FrameSlot {
  groundTruth: Box[];
  detections: Box[];
}

function slots(groundTruth: DetectionFile, detections: DetectionFile): Map<number, FrameSlot> {
  const frames = new Map<number, FrameSlot>();
  const slot = (frame: number): FrameSlot => {
    let existing = frames.get(frame);
    if (!existing) {
      existing = { groundTruth: [], detections: [] };
      frames.set(frame, existing);
    }
    return existing;
  };
  for (const frame of groundTruth.frames) slot(frame.n).groundTruth = frame.boxes;
  for (const frame of detections.frames) slot(frame.n).detections = frame.boxes;
  return frames;
}

function matchFrame(groundTruth: Box[], detections: Box[], threshold: number): { tp: number; fp: number } {
  const order = detections.map((box, index) => ({ box, index }));
  order.sort((left, right) => {
    const byConfidence = (right.box.confidence ?? 0) - (left.box.confidence ?? 0);
    return byConfidence !== 0 ? byConfidence : left.index - right.index;
  });
  const used = new Set<number>();
  let truePositives = 0;
  let falsePositives = 0;
  for (const candidate of order) {
    let best = 0;
    let match = -1;
    for (let index = 0; index < groundTruth.length; index += 1) {
      if (used.has(index)) continue;
      const box = groundTruth[index];
      if (!box) continue;
      const overlap = intersectionOverUnion(candidate.box, box);
      if (overlap > best) {
        best = overlap;
        match = index;
      }
    }
    if (match >= 0 && best >= threshold) {
      used.add(match);
      truePositives += 1;
    } else {
      falsePositives += 1;
    }
  }
  return { tp: truePositives, fp: falsePositives };
}

/** Score the boxes stored in the archive. This does not run a detector. */
export function scoreDetections(groundTruth: DetectionFile, detections: DetectionFile, iou = 0.5): DetectionScore {
  if (groundTruth.video !== detections.video) {
    throw new Error(`Ground truth ${groundTruth.video} does not match ${detections.video}`);
  }
  const frames = slots(groundTruth, detections);
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  let groundTruthBoxes = 0;
  let detectionBoxes = 0;
  for (const frame of frames.values()) {
    groundTruthBoxes += frame.groundTruth.length;
    detectionBoxes += frame.detections.length;
    const matched = matchFrame(frame.groundTruth, frame.detections, iou);
    truePositives += matched.tp;
    falsePositives += matched.fp;
    falseNegatives += frame.groundTruth.length - matched.tp;
  }

  const ranked: Array<{ confidence: number; frame: number; index: number; box: Box }> = [];
  const frameNumbers = [...frames.keys()].sort((left, right) => left - right);
  for (const frameNumber of frameNumbers) {
    const frame = frames.get(frameNumber);
    if (!frame) continue;
    frame.detections.forEach((box, index) => {
      ranked.push({ confidence: box.confidence ?? 0, frame: frameNumber, index, box });
    });
  }
  ranked.sort((left, right) => right.confidence - left.confidence || left.frame - right.frame || left.index - right.index);

  const remaining = new Map<number, Set<number>>();
  for (const [frameNumber, frame] of frames) {
    remaining.set(frameNumber, new Set(frame.groundTruth.map((_, index) => index)));
  }
  let cumulativeTrue = 0;
  let cumulativeFalse = 0;
  const recall: number[] = [];
  const precision: number[] = [];
  for (const detection of ranked) {
    const frame = frames.get(detection.frame);
    const open = remaining.get(detection.frame);
    let best = 0;
    let match = -1;
    if (frame && open) {
      for (const index of open) {
        const box = frame.groundTruth[index];
        if (!box) continue;
        const overlap = intersectionOverUnion(detection.box, box);
        if (overlap > best) {
          best = overlap;
          match = index;
        }
      }
    }
    if (match >= 0 && best >= iou) {
      open?.delete(match);
      cumulativeTrue += 1;
    } else {
      cumulativeFalse += 1;
    }
    recall.push(groundTruthBoxes ? cumulativeTrue / groundTruthBoxes : 0);
    precision.push(cumulativeTrue / (cumulativeTrue + cumulativeFalse));
  }

  const envelopeRecall = [0, ...recall, 1];
  const envelopePrecision = [0, ...precision, 0];
  for (let index = envelopePrecision.length - 1; index > 0; index -= 1) {
    const current = envelopePrecision[index] ?? 0;
    const previous = envelopePrecision[index - 1] ?? 0;
    envelopePrecision[index - 1] = Math.max(previous, current);
  }
  let averagePrecision = 0;
  for (let index = 1; index < envelopeRecall.length; index += 1) {
    const recallPoint = envelopeRecall[index] ?? 0;
    const previousRecall = envelopeRecall[index - 1] ?? 0;
    if (recallPoint !== previousRecall) {
      averagePrecision += (recallPoint - previousRecall) * (envelopePrecision[index] ?? 0);
    }
  }

  return {
    video: groundTruth.video,
    algorithm: detections.algorithm,
    truePositives,
    falsePositives,
    falseNegatives,
    precision: truePositives + falsePositives ? truePositives / (truePositives + falsePositives) : 0,
    recall: truePositives + falseNegatives ? truePositives / (truePositives + falseNegatives) : 0,
    ap50: averagePrecision,
    groundTruthBoxes,
    detectionBoxes,
  };
}
