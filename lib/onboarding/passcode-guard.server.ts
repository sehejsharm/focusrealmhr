/**
 * Slows down guessing the founders' passcode, which opens identity documents.
 * SERVER ONLY. Counted per address, and across all addresses in case the
 * guesses are spread out. Kept in memory: a restart clears it, and founders can
 * always come in from the Workspace, which never asks for the passcode.
 */
const WINDOW_MS = 15 * 60_000;
const PER_ADDRESS = 8;
const EVERYONE = 60;
const ALL = "everyone";

const failures = new Map<string, { count: number; until: number }>();

function count(key: string, now: number): number {
  const entry = failures.get(key);
  return entry && entry.until > now ? entry.count : 0;
}

/** Whether another guess from this address may be checked at all. */
export function mayTryPasscode(address: string | null, now = Date.now()): boolean {
  return count(address ?? "unknown", now) < PER_ADDRESS && count(ALL, now) < EVERYONE;
}

export function passcodeFailed(address: string | null, now = Date.now()): void {
  for (const [key, entry] of failures) if (entry.until <= now) failures.delete(key);
  for (const key of [address ?? "unknown", ALL]) {
    const entry = failures.get(key);
    if (entry) entry.count++;
    else failures.set(key, { count: 1, until: now + WINDOW_MS });
  }
}

export function passcodeWorked(address: string | null): void {
  failures.delete(address ?? "unknown");
}
