import json
import tempfile
import unittest
from pathlib import Path

from scene_memory.core import Observation, checked_box, safe_media, timeline, validate_zones
from build_report import BASE, report


class ReplayTests(unittest.TestCase):
    def test_rebuild_and_curated_evidence(self):
        result = report()
        self.assertEqual(json.loads(json.dumps(result)), json.loads((BASE / "report.json").read_text()))
        clock, cup = result["clips"]
        entries = [e for e in clock["events"] if e["kind"] == "enter"]
        self.assertEqual(len(clock["observations"]), 83)
        self.assertEqual(len(cup["observations"]), 48)
        self.assertEqual(len(entries), 4)
        for event, annotation in zip(entries, (0.70, 1.70, 2.70, 3.70)):
            self.assertEqual(event["zone"], "Right swing")
            self.assertLessEqual(abs(event["start"]-annotation), .5)
        obscured = [e for e in cup["events"] if e["kind"] == "unknown" and e["start"] <= 1.15]
        self.assertTrue(any(e["end"] >= 2.35 for e in obscured))
        self.assertFalse(any(e["kind"] != "unknown" and e["start"] >= 1.15 for e in cup["events"]))

    def test_noise_and_variable_intervals(self):
        records = [Observation(t, z) for t, z in [
            (9.01, "A"), (9.07, "A"), (9.13, "A"), (9.17, "B"), (9.21, "A"),
            (9.25, "A"), (9.32, "A"), (9.39, "B"), (9.44, "B"), (9.50, "B")
        ]]
        result=timeline(records,9.6)
        self.assertEqual([(e["kind"],e["zone"],e["start"]) for e in result],
                         [("enter","B",9.39),("leave","A",9.39)])

    def test_duplicate_candidates_are_not_identity_guesses(self):
        # The color geometry is data from the licensed clock clip, sampled at 0.85 s.
        clock=report()["clips"][0]
        obs=next(s for s in clock["observations"] if s["t"]==.85)
        self.assertEqual(obs["zone"],"unknown")
        self.assertIn("Multiple plausible",obs["reason"])
        self.assertIsNone(obs["bbox"])

    def test_unobserved_gap_blocks_transition(self):
        records=[Observation(t,z) for t,z in [(1,"A"),(1.11,"A"),(2,"B"),(2.11,"B")]]
        self.assertEqual([e["kind"] for e in timeline(records,2.3)],["unknown"])

    def test_invalid_inputs(self):
        for bad in ([0,0,-1,2],[1,1,3,2],[False,0,1,1],[0,0,4]):
            with self.assertRaises(ValueError):
                checked_box(bad,3,3)
        with self.assertRaises(ValueError):
            validate_zones({"A":[0,0,2,2],"B":[1,1,1,1]},3,3)
        with self.assertRaises(ValueError):
            timeline([Observation(2,"A"),Observation(1,"A")],3)
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            for name in ("../clock.webm","missing.webm","file://clock.webm","clip.mkv"):
                with self.assertRaises(ValueError):
                    safe_media(d,name)
            large=d/"large.webm"
            with large.open("wb") as f:
                f.truncate(30_000_001)
            with self.assertRaises(ValueError):
                safe_media(d,large.name)
