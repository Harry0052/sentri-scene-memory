/**
 * Figures printed in Table 1 of Marroquin, Dubois and Nicolle,
 * "WiseNET: An indoor multi-camera multi-space dataset…", Data in Brief (2019),
 * https://pmc.ncbi.nlm.nih.gov/articles/PMC6838453/
 *
 * These are the paper's claims, not measurements. The measurements live in the archive logs.
 */
export const PAPER_SET_FRAMES = [87495, 17767, 17758, 35747, 6000, 6000, 6000, 6000, 6000, 6000, 6000];
export const PAPER_TOTAL_FRAMES = 122021;
export const PAPER_SET_PEOPLE = [5, 2, 2, 3, 14, 6, 7, 6, 8, 9, 15];
export const PAPER_PEOPLE = 77;
export const UPSTREAM_README_PEOPLE = 69;

export function paperColumnSum(frames: readonly number[]): number {
  return frames.reduce((sum, value) => sum + value, 0);
}
