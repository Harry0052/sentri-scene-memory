import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { buildReport } from "../src/build-report.js";
import { occupancyAt } from "../src/memory.js";
import { PAPER_SET_FRAMES, PAPER_TOTAL_FRAMES, paperColumnSum } from "../src/paper.js";
import { root } from "../src/paths.js";

const report = buildReport();

test("set 1 frame cell does not add up to the paper's own total", () => {
  const finding = report.finding;
  assert.equal(finding.paper_set1_frames, 87495);
  assert.equal(finding.logged_set1_frames, 8749);
  assert.equal(finding.logged_total_frames, 121771);
  assert.equal(finding.paper_total_frames, PAPER_TOTAL_FRAMES);
  assert.notEqual(paperColumnSum(PAPER_SET_FRAMES), PAPER_TOTAL_FRAMES);
  assert.equal(finding.paper_column_sum_with_logged_set1, PAPER_TOTAL_FRAMES);
  assert.equal(finding.set9_logged_frames, 5750);
  assert.equal(finding.video9_1_logged_frames, 750);
  assert.deepEqual(
    finding.decoded_frames.map((item) => item.frames),
    [1750, 1746, 3553],
  );
});

test("the manual tracks are a scene memory of 77 people", () => {
  const finding = report.finding;
  assert.equal(finding.people, 77);
  assert.equal(finding.paper_people, 77);
  assert.equal(finding.readme_people, 69);
  assert.equal(finding.tracklets, 196);
  assert.equal(finding.transitions, 119);
  assert.equal(finding.sets_sharing_clock, 11);
  assert.equal(finding.shared_clock, "2017-04-24T12:15:00.001Z");
  assert.equal(finding.repaired_timestamps, 1);
  assert.equal(finding.overlaps, 1);
  assert.ok(Math.abs(finding.overlap_seconds - 2) < 1e-9);
});

test("set 2 person 1 is in two rooms for those two seconds", () => {
  const set = report.sets.find((item) => item.id === 2);
  assert.ok(set);
  const overlap = set.overlaps[0];
  assert.ok(overlap);
  assert.equal(overlap.personId, 1);
  assert.equal(overlap.a, "space 1");
  assert.equal(overlap.b, "space 2");
  const midpoint = (overlap.start + overlap.end) / 2;
  const occupants = occupancyAt(set.people, midpoint);
  const person = occupants.find((item) => item.id === 1);
  assert.deepEqual(person?.spaces, ["space 1", "space 2"]);
  const before = occupancyAt(set.people, overlap.start - 0.05).find((item) => item.id === 1);
  assert.deepEqual(before?.spaces, ["space 1"]);
  const after = occupancyAt(set.people, overlap.end).find((item) => item.id === 1);
  assert.deepEqual(after?.spaces, ["space 2"]);
});

test("published detector boxes, scored at IoU 0.5, are not re-run models", () => {
  const byKey = (video: string, algorithm: string) => {
    const score = report.detectors.find((item) => item.video === video && item.algorithm === algorithm);
    assert.ok(score, `${algorithm} ${video}`);
    return score;
  };
  const hog = byKey("video1_1.avi", "HOG_SVM");
  assert.equal(hog.truePositives, 11);
  assert.equal(hog.falsePositives, 285);
  assert.equal(hog.falseNegatives, 129);
  assert.equal(hog.groundTruthBoxes, 140);
  assert.ok(hog.ap50 > 0.04 && hog.ap50 < 0.06);

  const yoloHall = byKey("video1_1.avi", "YOLOv3_608");
  assert.equal(yoloHall.truePositives, 57);
  assert.equal(yoloHall.falsePositives, 2);
  assert.equal(yoloHall.falseNegatives, 83);

  const ssd = byKey("video1_1.avi", "SSD_512");
  assert.equal(ssd.truePositives, 68);
  assert.equal(ssd.falsePositives, 21);
  assert.equal(ssd.falseNegatives, 72);

  const yoloOffice = byKey("video1_4.avi", "YOLOv3_608");
  assert.equal(yoloOffice.truePositives, 2592);
  assert.equal(yoloOffice.falsePositives, 613);
  assert.equal(yoloOffice.falseNegatives, 4182);
  assert.equal(yoloOffice.groundTruthBoxes, 6774);

  const hogOffice = byKey("video1_4.avi", "HOG_SVM");
  assert.equal(hogOffice.truePositives, 213);
  assert.equal(hogOffice.falsePositives, 163);
  assert.equal(hogOffice.falseNegatives, 6561);

  const yoloSet2 = byKey("video2_4.avi", "YOLOv3_608");
  assert.equal(yoloSet2.truePositives, 4382);
  assert.equal(yoloSet2.falsePositives, 58);
  assert.equal(yoloSet2.falseNegatives, 121);
  assert.equal(yoloSet2.groundTruthBoxes, 4503);
  assert.ok(yoloSet2.ap50 > 0.96);
});

test("docs keep the measured frame counts", () => {
  const readme = readFileSync(path.join(root, "README.md"), "utf8");
  const validation = readFileSync(path.join(root, "docs", "validation.md"), "utf8");
  for (const text of [readme, validation]) {
    assert.match(text, /87,495/);
    assert.match(text, /8,749/);
    assert.match(text, /121,771/);
  }
  assert.match(validation, /285 false positives/);
  assert.match(validation, /11 true positives/);
  assert.match(readme, /TypeScript/);
});
