/**
 * Delayed writes that can never be lost. Notes, the title page and card fields are stored a moment after typing
 * stops; anything that leaves the script (another script, another note, the app going to the background, an export)
 * calls `flush()` first. Each key has its own timer, so typing in one field never cancels the write of another.
 */
export class PendingWrites {
  private jobs = new Map<string, { timer: ReturnType<typeof setTimeout>; write: () => void }>();

  constructor(private delay = 400) {}

  /** (Re)start the wait for `key`; the newest `write` wins. */
  schedule(key: string, write: () => void): void {
    const old = this.jobs.get(key);
    if (old) clearTimeout(old.timer);
    this.jobs.set(key, { write, timer: setTimeout(() => this.run(key), this.delay) });
  }

  /** Write everything that is waiting, now. */
  flush(): void {
    for (const key of [...this.jobs.keys()]) this.run(key);
  }

  /** Drop a waiting write (its target was deleted). */
  cancel(key: string): void {
    const job = this.jobs.get(key);
    if (job) clearTimeout(job.timer);
    this.jobs.delete(key);
  }

  private run(key: string): void {
    const job = this.jobs.get(key);
    if (!job) return;
    clearTimeout(job.timer);
    // Removed first: a write that triggers another flush must not run twice.
    this.jobs.delete(key);
    job.write();
  }
}
