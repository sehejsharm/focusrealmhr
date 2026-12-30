"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { adminFetch } from "@/components/onboarding/AdminGate";
import type { AdminCandidate, PersonRow } from "@/lib/onboarding/admin-view";

/**
 * The console's data, held once for every page. A page that has been seen
 * before shows straight away and refreshes quietly behind; an action's answer
 * carries the updated record, so nothing is loaded twice.
 *
 * It lives inside <AdminGate>, so locking the console throws all of it away.
 */

export type ActionResult = Record<string, unknown> & { record?: AdminCandidate; row?: PersonRow };

interface ConsoleData {
  /** Everyone, newest first. Null until the first load. */
  people: PersonRow[] | null;
  peopleError: string | null;
  refreshing: boolean;
  refreshPeople: () => Promise<void>;
  records: Record<string, AdminCandidate>;
  recordErrors: Record<string, string>;
  loadRecord: (id: string) => Promise<void>;
  /** Does something to one person. Null if it failed, having said why. */
  act: (id: string, payload: Record<string, unknown>, done?: string) => Promise<ActionResult | null>;
  addPerson: (row: PersonRow) => void;
}

const DataContext = createContext<ConsoleData | null>(null);

export function useConsole(): ConsoleData {
  const data = useContext(DataContext);
  if (!data) throw new Error("useConsole must be used inside <ConsoleData>.");
  return data;
}

const OFFLINE = "Could not reach the server. Check your connection and try again.";
/** Coming back to the tab after this long refreshes the list. */
const STALE_AFTER = 60_000;

export async function readJson(response: Response): Promise<Record<string, unknown>> {
  return ((await response.json().catch(() => null)) as Record<string, unknown> | null) ?? {};
}

export function ConsoleData({ children }: { children: ReactNode }) {
  const [people, setPeople] = useState<PersonRow[] | null>(null);
  const [peopleError, setPeopleError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [records, setRecords] = useState<Record<string, AdminCandidate>>({});
  const [recordErrors, setRecordErrors] = useState<Record<string, string>>({});

  // Answers can arrive out of order. Each request takes a number, and an
  // answer older than what is already showing for that person is dropped.
  const clock = useRef(0);
  const shown = useRef(new Map<string, number>());
  const loadedAt = useRef(0);
  /** Actions under way per person, and whether any of them overlapped. */
  const acting = useRef(new Map<string, { count: number; overlapped: boolean }>());

  const show = useCallback((asked: number, record: AdminCandidate, row: PersonRow) => {
    if ((shown.current.get(record.id) ?? 0) > asked) return;
    shown.current.set(record.id, asked);
    setRecords((all) => ({ ...all, [record.id]: record }));
    setPeople((all) => (all ? all.map((p) => (p.id === row.id ? row : p)) : all));
  }, []);

  const refreshPeople = useCallback(async () => {
    const asked = ++clock.current;
    setRefreshing(true);
    try {
      const response = await adminFetch("/api/onboarding/admin/candidates");
      // Signed out: the gate is back over the page.
      if (response.status === 401) return;
      if (!response.ok) throw new Error();
      const rows = (await response.json()) as PersonRow[];
      loadedAt.current = Date.now();
      setPeopleError(null);
      setPeople((before) => {
        const newer = new Map(
          (before ?? []).filter((p) => (shown.current.get(p.id) ?? 0) > asked).map((p) => [p.id, p]),
        );
        const added = [...newer.values()].filter((p) => !rows.some((r) => r.id === p.id));
        return [...added, ...rows.map((r) => newer.get(r.id) ?? r)];
      });
    } catch {
      setPeopleError(OFFLINE);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const loadRecord = useCallback(
    async (id: string) => {
      const asked = ++clock.current;
      const fail = (message: string) => setRecordErrors((all) => ({ ...all, [id]: message }));
      try {
        const response = await adminFetch(`/api/onboarding/admin/candidates/${id}`);
        if (response.status === 401) return;
        if (response.status === 404) return fail("There is no record at this address.");
        if (!response.ok) return fail("This record could not be loaded.");
        const { record, row } = (await response.json()) as { record: AdminCandidate; row: PersonRow };
        show(asked, record, row);
        setRecordErrors((all) => {
          if (!(id in all)) return all;
          const rest = { ...all };
          delete rest[id];
          return rest;
        });
      } catch {
        fail(OFFLINE);
      }
    },
    [show],
  );

  const act = useCallback(
    async (id: string, payload: Record<string, unknown>, done?: string) => {
      const now = acting.current.get(id) ?? { count: 0, overlapped: false };
      now.count += 1;
      now.overlapped ||= now.count > 1;
      acting.current.set(id, now);

      let response: Response;
      try {
        response = await adminFetch(`/api/onboarding/admin/candidates/${id}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        toast.error(OFFLINE);
        return null;
      } finally {
        now.count -= 1;
      }
      if (response.status === 401) return null;
      const data = (await readJson(response)) as ActionResult;
      if (!response.ok) {
        toast.error(typeof data.error === "string" ? data.error : "Could not complete that.");
        return null;
      }
      // Numbered now, not when asked: it is newer than any load still under way.
      if (data.record && data.row) show(++clock.current, data.record, data.row);
      // Two at once: neither answer is sure to hold both changes, so ask again.
      if (!data.record || (now.overlapped && now.count === 0)) {
        now.overlapped = false;
        void loadRecord(id);
      }
      if (done) toast.success(done);
      return data;
    },
    [loadRecord, show],
  );

  const addPerson = useCallback((row: PersonRow) => {
    shown.current.set(row.id, ++clock.current);
    setPeople((all) => [row, ...(all ?? []).filter((p) => p.id !== row.id)]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first load
    void refreshPeople();
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - loadedAt.current > STALE_AFTER) void refreshPeople();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refreshPeople]);

  const value = useMemo(
    () => ({ people, peopleError, refreshing, refreshPeople, records, recordErrors, loadRecord, act, addPerson }),
    [people, peopleError, refreshing, refreshPeople, records, recordErrors, loadRecord, act, addPerson],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
