export const maxDiagnosisSamples = 30_000;
export const maxCrossLoopCount = 16;
export const maxCrossLoopWork = 50_000_000;

export function assertCrossLoopWork(loopCount: number, samples: number, maxLag: number): void {
  const lagCount = Math.min(maxLag, Math.floor(samples / 4));
  const work = loopCount * (loopCount - 1) * samples * (2 * lagCount + 1);
  if (work > maxCrossLoopWork)
    throw Error("Cross-loop analysis exceeds the bounded compute budget; reduce loops, aligned samples, or maximum lag.");
}
