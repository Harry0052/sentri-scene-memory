# Sentri Scene Memory

**Live demo:** [https://harry0052.github.io/sentri-scene-memory/](https://harry0052.github.io/sentri-scene-memory/)

Earlier mirror, kept as a secondary link: [sentri-scene-memory.harrymalhi.chatgpt.site](https://sentri-scene-memory.harrymalhi.chatgpt.site/)

[![CI](https://github.com/Harry0052/sentri-scene-memory/actions/workflows/ci.yml/badge.svg)](https://github.com/Harry0052/sentri-scene-memory/actions/workflows/ci.yml)
[![Code licence: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)

**Language: TypeScript.** The room memory, the detector scoring and the browser demo are TypeScript. FFmpeg is only the tool that scaled three excerpts; it is not part of the library.

**87,495 frames in the paper. 8,749 in the files.** Table 1 of the WiseNET paper prints 87,495 frames for indoor video set 1. The YOLOv3, SSD and HOG logs in the same archive each sum to 8,749, and three of those files decode to 1,750, 1,746 and 3,553 frames. The paper’s printed total of 122,021 matches the column only when set 1 is 8,749. The logs for all 62 videos sum to 121,771. See [validation](docs/validation.md).

![The demo, with the frame-count finding and the set 2 room memory](docs/demo.png)

The page is a memory of the manual room tracks: which labelled person was in which room, and when they changed rooms. It is not a face register. All 11 recordings are stamped `2017-04-24T12:15:00.001Z`, so the memory keeps them apart. One track, set 2 person 1, occupies two rooms for 2.00 seconds. The tracks contain 77 people and 196 tracklets. The README shipped inside the WiseNET zip says 69.

## Architecture

```mermaid
flowchart LR
  A["WiseNET archive<br/>CC BY-NC-SA 4.0"] --> B["11 manual room tracks"]
  A --> C["186 detector logs<br/>and scored boxes"]
  A --> D["3 door and office excerpts"]
  B --> E["TypeScript scene memory"]
  C --> F["IoU precision, recall, AP50"]
  E --> G["Static site"]
  F --> G
  D --> G
  G --> H["GitHub Pages"]
```

## Run it

Requires Node.js 22+ and, for the frame check, FFmpeg.

```bash
npm ci
npm test
npm run build
make demo
```

Open http://localhost:8000. `make demo` builds the site and serves `site/`. The Pages artifact is that same directory.

## What the memory will and will not say

A person is in a room from the start of a manual tracklet until its end. A room change is two consecutive tracklets in different rooms. If the intervals overlap, both rooms are reported. Absence of a track is not evidence that the room was empty: the annotators followed their own visibility rules, and this project does not invent boxes.

Detector numbers are scores of the boxes stored in the archive. No HOG, SSD or YOLO model is downloaded or run. Sets 5–11 were not decoded; those frame counts are the logs only.

## Licence

Code is [MIT](LICENSE). The WiseNET excerpts, tracks, logs and detection files are CC BY-NC-SA 4.0. The 4TU catalogue page is tagged CC0; `LICENSE.txt` inside the archive says CC BY-NC-SA 4.0, and that is the licence followed here. Attribution and the list of what was not done are in [data sources](docs/data-sources.md), [third-party notices](THIRD_PARTY_NOTICES.md) and [validation](docs/validation.md).
