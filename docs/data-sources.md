# Data sources

No synthetic tracks, boxes or frame counts are used. Every figure on the demo is computed from the files below.

## WiseNET

| | |
|---|---|
| Dataset | WiseNET multi-camera dataset |
| Creators | Roberto Marroquin, Julien Dubois, Christophe Nicolle |
| DOI | [10.4121/uuid:c1fb5962-e939-4c51-bfd5-eac6f2935d44](https://doi.org/10.4121/uuid:c1fb5962-e939-4c51-bfd5-eac6f2935d44) |
| Paper | Marroquin, Dubois and Nicolle, *WiseNET: An indoor multi-camera multi-space dataset with contextual information and annotations for people detection and tracking*, Data in Brief, 2019. [PMC6838453](https://pmc.ncbi.nlm.nih.gov/articles/PMC6838453/) |
| Place | Institut Marey et Maison de la Métallurgie (I3M), Dijon. Six indoor cameras on one floor. |
| Consent | The paper says each person who appears signed informed written consent. |
| Archive | One zip, `data.zip`, 10,713,417,760 bytes, served by 4TU with `Accept-Ranges: bytes`. Catalogue MD5 `57c3035ce10b5d2c9bc7e41572318659` was **not** recomputed here, because the whole zip was not downloaded. Extracted members were checked against the zip central directory: decompressed size matched the directory for every file this project read. |
| Licence in the zip | CC BY-NC-SA 4.0, plus an attribution protocol. Verbatim text: [`data/wisenet/LICENSE.txt`](../data/wisenet/LICENSE.txt). |
| Catalogue tag | The 4TU landing page is tagged CC0. That tag disagrees with `LICENSE.txt`. This project follows the file in the archive, which is the stricter of the two. |
| Skipped datasets | MOTChallenge and UA-DETRAC were not used. Their terms do not allow redistribution. |

The upstream README inside the zip says the archive “include[s] 69 people tracks”. The manual `gt.json` files contain 77, which is also the paper’s Table 1 total.

### Rows used

| Files | What a row is | Count |
|---|---|---|
| `data/wisenet/tracking/set_*/gt.json` | person track | 77 |
| same | tracklet (one stay in one room) | 196 |
| `data/wisenet/logs/*/*/*_info.txt` | one detector’s log for one video | 186 (62 videos × YOLOv3, SSD, HOG) |
| YOLOv3 logs, summed | video frames | 121,771 |
| `video1_1`, `video1_4`, `video2_4` manual boxes | person box on one frame | 140 + 6,774 + 4,503 = 11,417 |
| same three, YOLOv3 boxes | detector box | 59 + 3,205 + 4,440 = 7,704 |
| `video1_1` and `video1_4` HOG boxes | detector box | 296 + 376 = 672 |
| `video1_1` SSD boxes | detector box | 89 |
| decoded source frames | frame | 1,750 + 1,746 + 3,553 = 7,049 |

Sets 5–11 are raw YUV AVI files of about 440–461 MB each. They were not downloaded. Their frame counts come only from the 186 logs. Set 9 is logged at 5,750 frames, not the table’s 6,000, because `video9_1` is logged at 750 frames. That file was not decoded, so the 750 is a log figure, not a frame count this repository verified by opening the video.

### Excerpts in the demo

The three excerpts are full recordings, scaled from 1280×720 to 960×540 and re-encoded as H.264. No frames were dropped: the packaged file’s frame count matches the YOLOv3 log and, for these three, `ffprobe` on the original AVI. There was no audio stream.

| File | Source | SHA-256 | Frames | Duration |
|---|---|---|---|---|
| `media/clips/set1-cam1.mp4` | `video_sets/set_1/video1_1.avi`, camera 1, space 1 | `18580a7e8fcd5ce58079305f2fb15ce7c2eb0fc818f40c7b19b4b867327412c1` | 1,750 | 58.333 s |
| `media/clips/set1-cam4.mp4` | `video_sets/set_1/video1_4.avi`, camera 4, space 2 | `ce2426544f4bdc80a22b243ac44b70deba7b4a4cfbc88aca7e9adf6e4cc1fdbc` | 1,746 | 58.200 s |
| `media/clips/set2-cam4.mp4` | `video_sets/set_2/video2_4.avi`, camera 4, space 2 | `c5404b420a61a9d5b15a0050a760619045d229a24ddfed23f8fe1dcfe763473b` | 3,553 | 118.433 s |

Door rectangles are the dataset’s `camera_calibration/1280_720/cam_*.json` regions, named with `element_IDs.txt` (`d1`–`d7`, `s1`–`s6`).

### What the clocks are

Every `setinfo.ini` has `initialTime=2017-04-24T12:15:00.001Z`, and every track starts from that instant. The paper says the eleven sets were recorded at different times. The timestamps in the tracking files do not record those different times. One value in set 1, person 5, is the invalid string `2017-04-24-T12:15:00.001Z` (an extra hyphen). It is read as the same clock origin, and the repair is counted.

### Attribution the archive asks for

`LICENSE.txt` asks users to cite Marroquin, Dubois and Nicolle, *Semantic Web* 9 (2018), 803–828, and to include the licence and attribution protocol in derivative work. The second BibTeX entry in that file is empty. The Data in Brief paper above is the one that contains Table 1. The protocol also says creators should be notified before derived data are published. That notice was not sent.
