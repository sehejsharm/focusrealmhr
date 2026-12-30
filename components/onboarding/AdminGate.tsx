"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import BrandMark from "../BrandMark";
import { Button, Field, Notice, ThemeToggle, inputClass } from "./ui";

/**
 * The founders' console asks for the passcode every time it is opened: a new
 * tab or window, a reload, a reopened or restored tab, or coming Back to it.
 *
 * Whether this tab is unlocked lives only in this page's JavaScript memory.
 * Moving between console pages with <Link> keeps it; anything that starts the
 * page afresh does not — nothing the browser saves or restores can carry it.
 *
 * The session itself is an httpOnly cookie, shared by every tab. So a tab
 * that has not been unlocked throws that cookie away before it shows the gate
 * — otherwise the gate would only hide data the API still hands out.
 */

/**
 * - locked: nothing behind the gate (a fresh page, or after Lock).
 * - open: the console is showing.
 * - expired: the session ended under an open page (two hours passed, or
 *   another tab started a fresh visit). The page stays mounted, hidden, so
 *   nothing typed into it is lost; the passcode brings it back.
 */
type GateStatus = "locked" | "open" | "expired";

const LOCK_CHANNEL = "fr-admin-lock";

let status: GateStatus = "locked";

/** Who opened the console. Known only when they came from the Workspace. */
export interface Founder {
  name: string | null;
  employeeCode: string | null;
}

interface SignIn {
  founder: Founder;
  /** The console sits behind the single Focus Realm website, next to the other apps. */
  hub: boolean;
}

let signIn: SignIn = { founder: { name: null, employeeCode: null }, hub: false };

/** Opens the console with what the server said about this sign-in. */
async function openWith(response: Response) {
  const data = (await response.json().catch(() => null)) as {
    name?: string;
    employeeCode?: string;
    hub?: boolean;
  } | null;
  const again = status === "expired";
  signIn = {
    // The passcode does not say who typed it, so a page being resumed keeps the name it had.
    founder: data?.name
      ? { name: data.name, employeeCode: data.employeeCode ?? null }
      : again
        ? signIn.founder
        : { name: null, employeeCode: null },
    hub: Boolean(data?.hub),
  };
  setStatus("open");
}
const listeners = new Set<() => void>();

function getStatus(): GateStatus {
  return status;
}

function setStatus(next: GateStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function endSession(): Promise<unknown> {
  return fetch("/api/onboarding/admin/session", { method: "DELETE" }).catch(() => {});
}

/** Ends the session, after any ending already under way — a sign-in waits for all of them. */
function endSessionAfter(pending: Promise<unknown>): Promise<unknown> {
  return Promise.all([pending, endSession()]);
}

/**
 * fetch for the console's own API. A 401 means the session is gone, so the
 * gate comes back over the page — whichever request found out first.
 */
export async function adminFetch(input: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.status === 401 && status === "open") setStatus("expired");
  return response;
}

interface AdminGateApi extends SignIn {
  /** Lock the console now, in every open tab: end the session, show the gate. */
  lock: () => void;
}

/** False while the passcode is being asked for. Dialogs step aside for it. */
export function useGateOpen(): boolean {
  return useSyncExternalStore(subscribe, getStatus, () => null) === "open";
}

const AdminGateContext = createContext<AdminGateApi | null>(null);

export function useAdminGate(): AdminGateApi {
  const api = useContext(AdminGateContext);
  if (!api) throw new Error("useAdminGate must be used inside <AdminGate>.");
  return api;
}

/** Renders its children only once this tab has been unlocked with the passcode. */
export default function AdminGate({
  onHub = false,
  children,
}: {
  /** Built for the single website, where founders can sign in from the Workspace. */
  onHub?: boolean;
  children: ReactNode;
}) {
  // null while rendering on the server, before this tab can be asked.
  const current = useSyncExternalStore(subscribe, getStatus, () => null);
  // Whether a locked page has finished throwing away any session it found.
  const [sessionCleared, setSessionCleared] = useState(false);
  // A passcode entered while the old session is still being ended must not be
  // undone by that request landing after it.
  const ending = useRef<Promise<unknown>>(Promise.resolve());
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (current !== "locked" || sessionCleared) return;
    let live = true;
    // Opened from the Workspace's app switcher: a one-off launch ticket in the
    // address stands in for the passcode. Taken out of the address at once,
    // so it is never bookmarked, shared or reused by Back.
    const url = new URL(window.location.href);
    const ticket = url.searchParams.get("launch");
    if (ticket) {
      url.searchParams.delete("launch");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    async function begin() {
      if (ticket) {
        // A good ticket replaces whatever session was left behind, so there is
        // nothing to end first: one request instead of two.
        await ending.current;
        const response = await fetch("/api/onboarding/admin/sso", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ticket }),
        }).catch(() => null);
        if (response?.ok) {
          if (live) await openWith(response);
          return;
        }
      }
      ending.current = endSessionAfter(ending.current);
      await ending.current;
      if (live) setSessionCleared(true);
    }
    void begin();
    return () => {
      live = false;
    };
  }, [current, sessionCleared]);

  useEffect(() => {
    // Lock pressed in another tab locks this one too.
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel(LOCK_CHANNEL);
      channel.current.onmessage = (event) => {
        if (event.data === "lock") setStatus("locked");
      };
    }
    // Coming Back to the console from the browser's page cache counts as
    // opening it again.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && status !== "locked") {
        ending.current = endSessionAfter(ending.current);
        setStatus("locked");
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      channel.current?.close();
      channel.current = null;
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  const lock = useCallback(() => {
    ending.current = endSessionAfter(ending.current);
    setStatus("locked");
    channel.current?.postMessage("lock");
  }, []);

  // signIn only changes as the gate opens, which changes `current` too.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const api = useMemo(() => ({ lock, ...signIn }), [lock, current]);

  const showGate = current === "expired" || (current === "locked" && sessionCleared);
  const keepPage = current !== "locked";

  if (current === null || (current === "locked" && !sessionCleared)) return <Opening />;

  // The page keeps the same place in the tree whether or not the gate covers
  // it, so React holds on to its state while the passcode is asked again.
  return (
    <>
      {showGate && (
        <PasscodeGate
          resuming={current === "expired"}
          sessionEnded={() => ending.current}
          onHub={onHub}
        />
      )}
      {keepPage && (
        <div hidden={current !== "open"}>
          <AdminGateContext.Provider value={api}>{children}</AdminGateContext.Provider>
        </div>
      )}
    </>
  );
}

/** Shown for the moment it takes to check who is there, instead of a blank page. */
function Opening() {
  return (
    <div role="status" className="relative grid min-h-dvh place-items-center overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[image:var(--glow)]" />
      <div className="flex flex-col items-center gap-5">
        <span className="relative flex">
          <span aria-hidden className="absolute inset-0 animate-pulse-ring rounded-[28%] bg-brand/25" />
          <BrandMark size={56} variant="tile" className="relative" />
        </span>
        <p className="text-sm text-fg-muted">Opening the HR console</p>
      </div>
    </div>
  );
}

function PasscodeGate({
  resuming,
  sessionEnded,
  onHub,
}: {
  resuming: boolean;
  sessionEnded: () => Promise<unknown>;
  onHub: boolean;
}) {
  const [passcode, setPasscode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // On the single website, founders open the console from the Workspace instead.
  // Built for it, so the button is there at once; the server then confirms.
  const [hub, setHub] = useState(onHub);

  useEffect(() => {
    fetch("/api/onboarding/admin/sso")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setHub(Boolean(data.hub)))
      .catch(() => {});
  }, []);

  async function submit() {
    setBusy(true);
    setMessage(null);

    await sessionEnded();
    const response = await fetch("/api/onboarding/admin/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode }),
    }).catch(() => null);

    if (!response?.ok) {
      setBusy(false);
      setMessage(response ? "Incorrect passcode." : "Could not reach the server. Try again.");
      return;
    }
    await openWith(response);
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-16">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(60%_60%_at_50%_40%,black,transparent)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[image:var(--glow)]" />
      <ThemeToggle look="quiet" className="absolute top-4 right-4" />

      <div className="relative w-full max-w-[400px] animate-rise">
        <div className="mb-7 flex flex-col items-center text-center">
          <BrandMark size={52} variant="tile" />
          <h1 className="mt-5 text-[26px] leading-tight font-semibold tracking-[-0.025em] text-fg">
            {resuming ? "Session ended" : "HR console"}
          </h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-pretty text-fg-muted">
            {resuming
              ? "Two hours passed, or the console was opened in another tab. Enter the passcode to carry on where you left off. Nothing on this page is lost."
              : "Founders only. It holds identity documents, so it asks every time it is opened."}
          </p>
        </div>

        <form
          className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-md sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (passcode && !busy) void submit();
          }}
        >
          {hub && !resuming && (
            <>
              <a
                href="/launch/hr"
                className="flex h-11 w-full items-center justify-center rounded-xl bg-brand-solid px-5 text-[15px] font-medium text-brand-fg shadow-press transition hover:bg-brand-solid-hover hover:shadow-brand"
              >
                Continue with your Workspace login
              </a>
              <div className="flex items-center gap-3 text-xs text-fg-subtle">
                <span className="h-px flex-1 bg-line" />
                or the shared passcode
                <span className="h-px flex-1 bg-line" />
              </div>
            </>
          )}
          <Field label="Passcode">
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className={inputClass}
              autoComplete="off"
              autoFocus
            />
          </Field>
          {message && <Notice tone="bad">{message}</Notice>}
          <Button type="submit" variant={hub && !resuming ? "ghost" : "primary"} disabled={busy || !passcode} className="w-full">
            {busy ? "Checking…" : resuming ? "Carry on" : "Open the console"}
          </Button>
        </form>
      </div>
    </div>
  );
}
