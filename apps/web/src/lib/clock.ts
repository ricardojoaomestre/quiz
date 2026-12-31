export class ClockSync {
  offset = 0;
  private samples: number[] = [];

  addSample(t0: number, serverNow: number, t3: number): void {
    const rtt = t3 - t0;
    if (rtt >= 250) return;
    const sample = serverNow - t0 - rtt / 2;
    this.samples.push(sample);
    if (this.samples.length > 5) this.samples.shift();
    const sorted = this.samples.slice().sort(function (a, b) {
      return a - b;
    });
    this.offset = sorted[Math.floor(sorted.length / 2)] || 0;
  }

  serverNow(): number {
    return Date.now() + this.offset;
  }
}
