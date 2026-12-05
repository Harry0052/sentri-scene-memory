# Changelog

## 0.2.0

- Replaced the two short object clips with the WiseNET indoor recordings: 77 manual person tracks, 196 tracklets, and three full door and office excerpts.
- The scene memory is those room tracks. Set 2 person 1 is in two rooms for 2.00 seconds, and all 11 recordings share one clock.
- Table 1’s 87,495 frames for set 1 are checked against the detector logs (8,749) and against `ffprobe` on three files.
- Scored the archive’s HOG, SSD and YOLOv3 boxes against the manual boxes. No detector was re-run. On video1_1, HOG has 11 true positives and 285 false positives.
- The demo and the library are TypeScript. The site is built for GitHub Pages.

## 0.1.0

- First public demo: two short object clips and a colour-component baseline.
