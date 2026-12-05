import * as esbuild from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "site");
const report = JSON.parse(readFileSync(path.join(root, "build", "report.json"), "utf8"));
const finding = report.finding;

const commas = (value) => Number(value).toLocaleString("en-US");
const hog = report.detectors.find((item) => item.video === "video1_1.avi" && item.algorithm === "HOG_SVM");
const yolo = report.detectors.find((item) => item.video === "video2_4.avi" && item.algorithm === "YOLOv3_608");
if (!hog || !yolo) throw new Error("Report is missing the headline detector scores");

const decoded = finding.decoded_frames
  .map((item) => `${item.video.replace(".avi", "")} ${commas(item.frames)}`)
  .join(", ");
const detectorSentence =
  `On the hallway camera, video1_1, the archive’s HOG boxes score average precision ${hog.ap50.toFixed(3)} ` +
  `at IoU 0.5: ${commas(hog.truePositives)} true positives and ${commas(hog.falsePositives)} false positives. ` +
  `On the set 2 office camera, YOLOv3 scores ${yolo.ap50.toFixed(3)}: ${commas(yolo.truePositives)} true positives and ${commas(yolo.falsePositives)} false positives.`;

const replacements = {
  "{{paper_set1}}": commas(finding.paper_set1_frames),
  "{{logged_set1}}": commas(finding.logged_set1_frames),
  "{{paper_total}}": commas(finding.paper_total_frames),
  "{{logged_total}}": commas(finding.logged_total_frames),
  "{{printed_sum}}": commas(finding.paper_column_sum_as_printed),
  "{{decoded}}": decoded,
  "{{detector_sentence}}": detectorSentence,
  "{{people}}": commas(finding.people),
  "{{readme_people}}": commas(finding.readme_people),
  "{{tracklets}}": commas(finding.tracklets),
  "{{transitions}}": commas(finding.transitions),
  "{{clock}}": finding.shared_clock,
  "{{overlap}}": finding.overlap_seconds.toFixed(2),
};

rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
let html = readFileSync(path.join(root, "web", "index.html"), "utf8");
for (const [token, value] of Object.entries(replacements)) html = html.replaceAll(token, value);
if (html.includes("{{")) throw new Error("Unreplaced template token in index.html");
writeFileSync(path.join(site, "index.html"), html);
cpSync(path.join(root, "web", "style.css"), path.join(site, "style.css"));
cpSync(path.join(root, "web", "favicon.svg"), path.join(site, "favicon.svg"));
cpSync(path.join(root, "build", "report.json"), path.join(site, "report.json"));
cpSync(path.join(root, "media", "clips"), path.join(site, "clips"), { recursive: true });
mkdirSync(path.join(site, "boxes"), { recursive: true });
for (const name of ["video1_1.manual.json", "video1_4.manual.json", "video2_4.manual.json"]) {
  cpSync(path.join(root, "data", "wisenet", "detections", name), path.join(site, "boxes", name));
}
await esbuild.build({
  entryPoints: [path.join(root, "src", "demo.ts")],
  bundle: true,
  format: "esm",
  outfile: path.join(site, "app.js"),
  target: "es2022",
  logLevel: "warning",
});
