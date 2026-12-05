# Third-party notices

## Code

The TypeScript in this repository is MIT, as in [LICENSE](LICENSE).

TypeScript (Apache-2.0) and esbuild (MIT) are development tools and are not shipped in the Pages site. The browser bundle is produced from this repository’s sources and has no runtime npm dependencies.

FFmpeg and x264 were used to transcode three excerpts. Neither binary is distributed. FFmpeg’s build on a typical Debian system is GPL or LGPL depending on configuration; the encoded pictures remain WiseNET material under the licence below.

## WiseNET

Creators: Roberto Marroquin, Julien Dubois and Christophe Nicolle.

The tracks, detector logs, calibration files, detection boxes and video excerpts under `data/wisenet/` and `media/clips/` are from the WiseNET multi-camera dataset, DOI [10.4121/uuid:c1fb5962-e939-4c51-bfd5-eac6f2935d44](https://doi.org/10.4121/uuid:c1fb5962-e939-4c51-bfd5-eac6f2935d44).

The verbatim licence and attribution protocol shipped in the archive are [data/wisenet/LICENSE.txt](data/wisenet/LICENSE.txt), and a copy sits beside the clips at [media/clips/LICENSE.txt](media/clips/LICENSE.txt). In short, that file says:

- the dataset is CC BY-NC-SA 4.0 (https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.txt)
- share and adapt it with attribution, non-commercially, under the same licence, with no extra legal restrictions
- cite Marroquin, Dubois and Nicolle, *Semantic Web* 9 (2018), 803–828
- include the licence and attribution protocol in derivative works
- notify the creators before publishing derived data

The second BibTeX entry in that file is empty. Table 1, which this project checks, is in the Data in Brief paper: https://pmc.ncbi.nlm.nih.gov/articles/PMC6838453/

The 4TU catalogue page is tagged CC0. This project does not treat that tag as a public-domain dedication, because it contradicts the licence file in the zip.

Modifications to the three videos: scaled from 1280×720 to 960×540, re-encoded as H.264, no frames dropped, no audio present. The JSON detection files omit the original histogram descriptors and keep the boxes, identities, confidences and door labels. The `gt.json` tracks and the log files are unmodified.

The creators were not notified. The protocol asks for that notice before derived data are published.
