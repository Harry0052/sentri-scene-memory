# Source media

Both clips are derived from original recordings shared by their creators on Wikimedia Commons. Redistribution terms apply to each media excerpt; the source software has a separate MIT license.

| Local file | Original & creator | Terms | Modifications |
|---|---|---|---|
| clock.webm | [Mechanical movement of pendulum clock](https://commons.wikimedia.org/wiki/File:Mechanical_movement_of_pendulum_clock.webm), Darklanlan | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | first 4.2 seconds; audio removed; original video packets retained |
| cup.webm | [Slow motion video of cup falling on floor](https://commons.wikimedia.org/wiki/File:Slow_motion_video_of_cup_falling_on_floor.webm), Pittigrilli | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | first 2.4 seconds; audio removed; original video packets retained |

Run `python scripts/fetch_data.py` to retrieve the exact originals (SHA-256 pinned), regenerate audio-free excerpts and then run `make report`. The ZIP includes excerpts, not the originals.

Bundled excerpts SHA-256:

- clock.webm: `a08860e8a40d87d9e44f2776b1225d2a31c9d11531a2957f1ee40d11844bd8a2`
- cup.webm: `c9c6e538b11bf4562dc62b7c03e3966d9a46cb7d0586adfeed7dc556eb13d89e`

Remuxing may change container-level metadata and therefore the excerpt byte hash without altering video pixels. The ingest script pins original downloads and the tests verify generated observations/events.
