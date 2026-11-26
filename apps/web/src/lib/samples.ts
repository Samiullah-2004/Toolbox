// Sample results for tools whose server isn't built yet (Week 5). The screens are real, so people
// can try every step; at the end they get one of these example files, clearly marked as a sample.

/** Waits like a real job would, with progress, and stops when cancelled */
export async function simulateWork(signal: AbortSignal, onProgress: (fraction: number) => void, ms = 2400) {
  const steps = 24
  for (let i = 1; i <= steps; i++) {
    signal.throwIfAborted()
    await new Promise((resolve) => setTimeout(resolve, ms / steps))
    onProgress(i / steps)
  }
  signal.throwIfAborted()
}

export const sampleName = (original: string, label: string, extension: string) =>
  `Sample - ${original.replace(/\.[^.]+$/, "") || "file"} (${label}).${extension}`
