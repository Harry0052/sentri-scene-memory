# Contributing

Questions and patches are welcome. Open an issue before a large change so the scope stays on the room memory and the checks against WiseNET.

## Local check

Node.js 22 or newer, and FFmpeg so `ffprobe` can confirm the three excerpts.

```bash
npm ci
npm test
npm run build
```

`npm test` rebuilds the report from `data/wisenet` and checks the frame totals, the single 2.00 s overlap, and the detector true-positive and false-positive counts. `npm run build` writes the static site in `site/`.

## Data

Do not add footage of people unless the licence allows redistribution and the consent position is as clear as WiseNET’s. Do not replace a measured count with a rounded one. If a log and a decoded file disagree, report both. Simulated detections are not accepted unless `docs/validation.md` shows error against a real annotation with the method written down.

The files under `data/wisenet/tracking` and `data/wisenet/logs` are upstream. Leave them byte-for-byte unless you are correcting a bad copy, and say so in the pull request.

## Licence

Code stays MIT. WiseNET material stays CC BY-NC-SA 4.0. Do not relicense the clips or the tracks by pasting them into an MIT-only file without the notice in `THIRD_PARTY_NOTICES.md`.
