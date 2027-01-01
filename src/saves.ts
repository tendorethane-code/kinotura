/**
 * Every write of a script goes through here, so that none is lost from sight: also one of a script that is no longer
 * open. A write that fails keeps its record until a later try succeeds, and a success for one script never hides the
 * failure of another.
 */
export class SaveQueue<T extends { id: string }> {
  /** The newest state of each record that is not known to be stored. */
  private waiting = new Map<string, { rec: T }>();
  private running = new Map<string, Promise<void>>();
  private failed = new Set<string>();

  /** `write` stores one record; `told` hears how each try ended (`first`: it did not fail just before this). */
  constructor(
    private write: (rec: T) => Promise<void>,
    private told: (rec: T, error?: Error, first?: boolean) => void = () => {},
  ) {}

  /** Store this state. Resolves when the try is over; true when it is really stored. */
  async put(rec: T): Promise<boolean> {
    this.waiting.set(rec.id, { rec }); // a new object each time: the same record may be changed and handed over again
    await this.run(rec.id);
    return !this.waiting.has(rec.id);
  }

  /** The state not stored yet, if any: what storage holds is older. */
  peek(id: string): T | undefined {
    return this.waiting.get(id)?.rec;
  }

  /** Everything not stored yet. */
  all(): T[] {
    return [...this.waiting.values()].map((w) => w.rec);
  }

  get clean(): boolean {
    return !this.waiting.size;
  }
  get hasFailed(): boolean {
    return this.failed.size > 0;
  }

  /** Wait for everything that is under way and try again what failed. True when nothing is left. */
  async settle(): Promise<boolean> {
    await Promise.all([...this.waiting.keys()].map((id) => this.run(id)));
    return this.clean;
  }

  /** The record is being deleted: nothing of it may be written any more. */
  async forget(id: string): Promise<void> {
    this.waiting.delete(id);
    this.failed.delete(id);
    await this.running.get(id);
  }

  /** One write at a time per record; a state handed over meanwhile is written next. */
  private run(id: string): Promise<void> {
    const busy = this.running.get(id);
    if (busy) return busy;
    let over = false;
    const job = (async () => {
      for (let at = this.waiting.get(id); at; at = this.waiting.get(id)) {
        let error: Error | undefined;
        try {
          await this.write(at.rec);
        } catch (e) {
          error = e instanceof Error ? e : new Error(String(e));
        }
        if (!error && this.waiting.get(id) === at) this.waiting.delete(id);
        const first = !this.failed.has(id);
        if (!error || !this.waiting.has(id)) this.failed.delete(id);
        else this.failed.add(id);
        this.told(at.rec, error, first);
        if (error) break;
      }
      over = true;
      this.running.delete(id); // no await since the last look at `waiting`: nothing can slip in between
    })();
    if (!over) this.running.set(id, job); // a write can fail in the same instant
    return job;
  }
}
