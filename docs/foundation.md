# Why these pieces

The memory is the manual room tracks in the WiseNET archive. They already say which labelled person was in which room. Scoring a new detector would not make that memory more true, and this project does not download model weights.

The published HOG, SSD and YOLOv3 boxes are kept as a measured comparison against the manual boxes, at the threshold the archive already applied. OpenCV, Ultralytics and Darknet are not dependencies.

FFmpeg is an external tool used once to scale three MPEG-4 excerpts to H.264. It is not bundled. The browser uses a native `<video>` element and an SVG overlay. There is no camera API, upload, account or third-party script.

MOTChallenge and UA-DETRAC were rejected because their terms do not allow the clips to be redistributed with the demo.
