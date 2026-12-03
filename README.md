# Sentri Scene Memory

[![Live evidence demo](https://img.shields.io/badge/Open-live_evidence_demo-127957)](https://sentri-scene-memory.harrymalhi.chatgpt.site/)

Review movement in two short, openly licensed recordings. Search the event list, choose Enter, Leave or Unknown, and activate a timestamp to seek the corresponding video evidence. The demo works after loading its bundled files; it has no camera integration, upload, account, person detection, or third-party inference.

## Run locally

Run `make demo` and open <http://localhost:8000>. The packaged report and clips are included. To reproduce the report, install Python 3.11+ and FFmpeg, then run `make report`. Test with `make test` (also requires Node to parse the frontend).

```mermaid
flowchart LR
  A[Licensed video excerpts] --> B[FFmpeg RGB frames]
  B --> C[Bounded color components]
  C --> D[Two calibrated zones and temporal confirmation]
  D --> E[Versioned report JSON]
  A --> F[Browser video and timeline]
  E --> F
```

The demo examines 131 frames across two real clips. The brass pendulum supports four rightward transitions. The cup report marks the fragmented, no-longer-trackable cup as unresolved rather than guessing individual fragment identity. See [validation](docs/validation.md) and [media credits](docs/data-sources.md).

## Scope and roadmap

This is a small, calibrated baseline, not a surveillance system or general object tracker. Particular camera angles, lighting and colors are baked into the two reproducible cases. The report makes no claim across evidence gaps, and absence of a confirmed event is not evidence that movement did not happen. There is no 3D, WebXR or vision-language component. Follow-up work could include more independently labeled object-only footage and coverage for longer gaps, without expanding into identity or behavior inference.

Contribute by proposing a rights-cleared, object-only, fixed-camera fixture with annotations and a checksum. Keep the standard-library core and document any new dependency or dataset. Code is MIT; media are separately licensed.
