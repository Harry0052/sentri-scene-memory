import path from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root, whether this file is running from src/ or dist/src/. */
export const root = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "../..");

export const dataDir = path.join(root, "data", "wisenet");
export const clipDir = path.join(root, "media", "clips");
