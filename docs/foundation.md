# Foundation choices

- [FFmpeg](https://ffmpeg.org/) does actual local decoding and deterministic sample-rate conversion. The workflow requires no Python network dependencies or model downloads. A distro binary is external and not redistributed.
- [OpenCV](https://opencv.org/LICENSE/) could replace the Python pixel pass for larger batches, but adds a native dependency for these 131 small frames. The selected Python implementation does only bounded color and connected-component computation; it is not a replacement for OpenCV.
- [YOLOX](https://github.com/Megvii-BaseDetection/YOLOX) introduces model weights, broader detection scope and a larger build. Its class-based general detector is not needed for these preset two-zone clips. Embedding search, VLMs and 3D/XR were likewise not used: the evidence is a video offset, not a generated description or a reconstruction.
- The static browser reviewer uses native video and SVG, with a JSDoc event contract in executable JavaScript. No npm packages, online tracking or camera API.
