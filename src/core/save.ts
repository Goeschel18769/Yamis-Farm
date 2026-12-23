import type { Game } from './game';
import { newState, parseState, type State } from './state';

/** The test farm has its own save, so trying things out never touches the real one. */
export type Account = 'farm' | 'test';
const KEYS: Record<Account, string> = { farm: 'yamis-farm.save', test: 'yamis-farm.test-save' };
const BACKUP_KEY = 'yamis-farm.unreadable-save';

export interface Loaded {
  state: State;
  returning: boolean;
  /** Set when an existing save could not be read. */
  problem?: string;
}

export const freshState = (now: number, account: Account): State => (account === 'test' ? { ...newState(now), coins: 100_000 } : newState(now));

export function load(now: number, account: Account = 'farm', storage: Storage | null = browserStorage()): Loaded {
  const text = storage?.getItem(KEYS[account]);
  if (!text) return { state: freshState(now, account), returning: false };
  try {
    return { state: parseState(JSON.parse(text), now), returning: true };
  } catch (e) {
    // Keep the unreadable save instead of overwriting the only copy.
    try { storage?.setItem(BACKUP_KEY, text); } catch { /* storage full: nothing more we can do */ }
    return { state: freshState(now, account), returning: false, problem: e instanceof Error ? e.message : String(e) };
  }
}

export const toText = (state: State): string => JSON.stringify(state);

export function fromText(text: string, now: number): State {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This is not a Yami\'s Farm save.');
  }
  return parseState(raw, now);
}

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Saves shortly after every change, every 15 seconds, and when the page is left. */
export class AutoSave {
  account: Account = 'farm';
  private timer: number | undefined;
  private stopped = false;
  private storage = browserStorage();

  constructor(
    private game: Game,
    private onError: () => void,
    /** The game was opened in another tab, which now owns the save. */
    private onTakenOver: () => void,
  ) {
    game.on(() => {
      this.timer ??= window.setTimeout(() => this.save(), 400);
    });
    window.setInterval(() => this.save(), 15_000);
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.save();
    });
    window.addEventListener('storage', (e) => {
      if (e.key !== KEYS[this.account] || e.newValue === null || this.stopped) return;
      this.stopped = true;
      this.onTakenOver();
    });
    this.save();
  }

  /** Saves this farm and continues with the other one. */
  switchTo(account: Account): void {
    this.save();
    this.account = account;
    this.game.replace(load(this.game.now(), account).state);
    this.save();
  }

  save(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.stopped) return;
    this.game.state.savedAt = this.game.now();
    try {
      if (!this.storage) throw new Error('No storage');
      this.storage.setItem(KEYS[this.account], toText(this.game.state));
    } catch {
      this.onError();
    }
  }
}
