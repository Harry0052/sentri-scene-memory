# Validation

These figures were computed in this repository from `data/wisenet`. They are not copied in from the paper’s plots. `npm test` rebuilds them.

## The frame count

Table 1 prints these frame totals: 87,495, 17,767, 17,758, 35,747, and 6,000 for each of sets 5–11. Their sum is 200,767. The same table’s total cell is 122,021.

The YOLOv3, SSD and HOG logs agree with each other on every video’s frame count. Set 1 sums to **8,749** (1,750 + 1,750 + 1,754 + 1,746 + 1,749). Replacing 87,495 with 8,749 makes the column sum **122,021**, the printed total. All 62 logs sum to **121,771**. The gap of 250 frames is set 9: the table says 6,000 and the logs say 5,750, because `video9_1` is logged at 750 frames rather than 1,000.

`ffprobe` on the three original AVI files used for the demo matches the logs:

| File | Log frames | Decoded frames | Duration |
|---|---:|---:|---:|
| video1_1.avi | 1,750 | 1,750 | 58.333 s |
| video1_4.avi | 1,746 | 1,746 | 58.200 s |
| video2_4.avi | 3,553 | 3,553 | 118.433 s |

The printed “about one minute” for set 1 matches a 58-second file. The printed frame count does not. Sets 5–11 were not opened. Saying video9_1 has 750 frames is a statement about its log.

## The room memory

| Check | Result |
|---|---|
| Person tracks | 77, and each set matches Table 1’s people column (5, 2, 2, 3, 14, 6, 7, 6, 8, 9, 15) |
| Tracklets | 196 |
| Room changes between consecutive tracklets | 119 |
| Tracklets that overlap in time for one person | 1 |
| That overlap | set 2, person 1, space 1 and space 2, **2.00 s** |
| Clocks | 11 / 11 are `2017-04-24T12:15:00.001Z` |
| Timestamps that are not valid ISO-8601 | 1, repaired by removing the extra hyphen |
| Upstream README people count | 69, which the tracks do not support |

At the midpoint of the overlap, occupancy is both rooms. Fifty milliseconds earlier it is only space 1. At the end instant it is only space 2, because the end of an interval is exclusive.

The tracks are the annotators’ room labels. They are not a new tracker, and a missing box is not filled in.

## Detector boxes, scored and not re-run

Matching is greedy, one-to-one, intersection-over-union at least 0.5, highest stored confidence first inside a frame. Average precision is the all-point interpolation used by PASCAL VOC 2010, over the confidences stored in the JSON. The operating point is “every box the archive kept”.

| Video | Boxes | Manual boxes | True positives | False positives | False negatives | AP50 |
|---|---|---:|---:|---:|---:|---:|
| video1_1 HOG | 296 | 140 | 11 | 285 | 129 | 0.047 |
| video1_1 SSD | 89 | 140 | 68 | 21 | 72 | 0.442 |
| video1_1 YOLOv3 | 59 | 140 | 57 | 2 | 83 | 0.406 |
| video1_4 HOG | 376 | 6,774 | 213 | 163 | 6,561 | 0.023 |
| video1_4 YOLOv3 | 3,205 | 6,774 | 2,592 | 613 | 4,182 | 0.335 |
| video2_4 YOLOv3 | 4,440 | 4,503 | 4,382 | 58 | 121 | 0.962 |

On the hallway camera the HOG file has **285 false positives** and **11 true positives**. On the set 2 office camera the YOLOv3 file is precise and nearly complete. Both statements are about the saved boxes. They are not a claim that those models were executed here, and they are not a leaderboard over the whole archive: only these files were scored. SSD was scored on video1_1 only. HOG was not scored on video2_4.

video1_1’s manual boxes cover frames 280–419 only (person 5). The room track keeps that person in space 1 until 29.4 s. Camera 2 also watches space 1 and is not in the demo, so the short box track is not treated as a missing annotation.

## What was not validated

- The raw videos in sets 5–11, including the 750-frame log for video9_1.
- Average precision for the videos whose detection JSON was not extracted.
- Any identity across recordings. The shared clock makes that join meaningless, and it was not attempted.
- The authors were not notified, which their attribution protocol requests before derived data are published.
