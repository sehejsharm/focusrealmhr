"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Database, HardDrive, KeyRound } from "lucide-react";
import { adminFetch } from "@/components/onboarding/AdminGate";
import { Notice } from "@/components/onboarding/ui";
import { readJson, useConsole } from "./data";
import { Button, Confirm, PageHeader, Panel, PanelBody, PanelHeader } from "./ui";

const OFFLINE = "Could not reach the server. Try again.";

/** POSTs, and answers with the data or a sentence saying what went wrong. */
async function run<T>(path: string, failure: string): Promise<{ data: T } | { error: string }> {
  try {
    const response = await adminFetch(path, { method: "POST" });
    const data = await readJson(response);
    if (response.ok) return { data: data as T };
    return { error: typeof data.error === "string" ? data.error : failure };
  } catch {
    return { error: OFFLINE };
  }
}

export default function Settings() {
  return (
    <>
      <PageHeader title="Logins & storage" description="Catch-up jobs. All of them are safe to run again." />
      <div className="max-w-3xl space-y-5">
        <WorkspaceSync />
        <CopyRecordsToD1 />
        <CopyFilesToR2 />
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Focus Realm Workspace                                                      */
/* -------------------------------------------------------------------------- */

interface SyncResult {
  synced: number;
  alreadyLinked: number;
  /** Removed people and anyone past their last day, never given a login. */
  skipped: number;
  /** Left (last day over, or removed) and just made former employees there. */
  offboarded: number;
  /** The Sales CRM pass, or null while it is not connected. */
  crm: { synced: number; alreadyLinked: number; offboarded: number } | null;
  failed: { id: string; name: string; email: string; error: string; system: "Workspace" | "Sales CRM" }[];
}

/**
 * Everyone added here gets a Workspace login the moment they are created.
 * This catches up everyone else: people added before the two apps were
 * connected, or whose login could not be created at the time.
 */
function WorkspaceSync() {
  const { refreshPeople } = useConsole();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [connected, setConnected] = useState<{ workspace: boolean; crm: boolean } | null>(null);

  useEffect(() => {
    adminFetch("/api/onboarding/admin/workspace/sync")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setConnected(data))
      .catch(() => {});
  }, []);

  async function sync() {
    setBusy(true);
    setMessage(null);
    setResult(null);
    const answer = await run<SyncResult>("/api/onboarding/admin/workspace/sync", "Could not sync with the Workspace.");
    setBusy(false);
    if ("error" in answer) return setMessage(answer.error);
    setResult(answer.data);
    void refreshPeople();
  }

  const summary = result && [
    `${result.synced} new login${result.synced === 1 ? "" : "s"}`,
    `${result.alreadyLinked} already linked`,
    `${result.failed.length} failed`,
    result.offboarded > 0 && `${result.offboarded} who left made former employee${result.offboarded === 1 ? "" : "s"}`,
    result.skipped > 0 && `${result.skipped} who left without a login not given one`,
    result.crm &&
      `Sales CRM: ${result.crm.synced} new, ${result.crm.alreadyLinked} already linked${
        result.crm.offboarded > 0 ? `, ${result.crm.offboarded} switched off` : ""
      }`,
  ];

  return (
    <Panel>
      <PanelHeader
        icon={<KeyRound aria-hidden />}
        title="Workspace and CRM logins"
        description="Gives a login to every active person who does not have one, and retries any that failed. People in sales also get a Sales CRM login with the same employee ID. Anyone whose last day is over is signed out everywhere. That also happens by itself every night."
      />
      <PanelBody className="space-y-4">
        <Button loading={busy} onClick={sync}>
          <KeyRound aria-hidden />
          {connected?.crm ? "Sync everyone (Workspace & CRM)" : "Sync everyone to the Workspace"}
        </Button>
        {message && <Notice tone="bad">{message}</Notice>}
        {result && summary && (
          <>
            <Notice tone={result.failed.length > 0 ? "warn" : "good"}>
              {summary.filter(Boolean).join(" · ")}.
              {result.synced > 0 &&
                " Open a person's record to reveal their temporary password, or let them collect it on their own page."}
            </Notice>
            {result.failed.length > 0 && (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {result.failed.map((failure) => (
                  <li key={`${failure.system}-${failure.id}`} className="px-4 py-3 text-[13.5px]">
                    <Link href={`/hr/admin/${failure.id}?tab=accounts`} className="font-medium hover:underline">
                      {failure.name}
                    </Link>
                    <span className="text-xs text-fg-subtle">
                      {" "}
                      {failure.system} · {failure.email}
                    </span>
                    <span className="mt-0.5 block text-xs text-danger">{failure.error}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </PanelBody>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Records to Cloudflare D1                                                   */
/* -------------------------------------------------------------------------- */

interface RecordCopyReport {
  total: number;
  copied: number;
  alreadyThere: number;
  onlyOnD1: number;
  verified: boolean;
  mismatched: { id: string; name: string; problem: string }[];
  usingD1: boolean;
}

/** Copies every record to D1 and checks each one. Deletes nothing. */
function CopyRecordsToD1() {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<RecordCopyReport | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function copy() {
    setBusy(true);
    setMessage(null);
    const answer = await run<RecordCopyReport>("/api/onboarding/admin/storage/copy-records-to-d1", "Could not copy the records.");
    setBusy(false);
    if ("error" in answer) setMessage(answer.error);
    else setReport(answer.data);
  }

  return (
    <Panel>
      <PanelHeader
        icon={<Database aria-hidden />}
        title="Copy records to Cloudflare D1"
        description="Copies every record from Supabase to Cloudflare D1, then reads each one back and compares it. Deletes nothing."
      />
      <PanelBody className="space-y-4">
        <Button variant="secondary" loading={busy} onClick={copy}>
          Copy and verify
        </Button>
        {report && (
          <Notice tone={report.verified ? "good" : "bad"}>
            {report.verified ? "Verified: all " : "NOT verified, so do not switch yet. "}
            {report.total} records · {report.copied} copied this run · {report.alreadyThere} already identical
            {report.onlyOnD1 > 0 ? ` · ${report.onlyOnD1} only on D1` : ""} · the console is reading from{" "}
            {report.usingD1 ? "D1" : "Supabase"}.
          </Notice>
        )}
        {report && report.mismatched.length > 0 && (
          <Problems items={report.mismatched.map((m) => ({ key: m.id, text: `${m.name}: ${m.problem}` }))} />
        )}
        {message && <Notice tone="bad">{message}</Notice>}
      </PanelBody>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Older files to Cloudflare R2                                               */
/* -------------------------------------------------------------------------- */

interface CopyBatch {
  copied: number;
  alreadyThere: number;
  remaining: number;
  total: number;
  failed: { name: string; error: string }[];
}
interface FreeBatch {
  deleted: number;
  keptNotInR2: number;
  remaining: number;
  failed: { name: string; error: string }[];
}

/**
 * Copies the uploaded files from before the move (Aadhaar copies, agreements)
 * from Supabase to R2, a batch per request, until none remain. The second step
 * deletes the Supabase copies, only of files R2 holds at exactly the same size.
 */
function CopyFilesToR2() {
  const [busy, setBusy] = useState<"copy" | "free" | null>(null);
  const [asking, setAsking] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [failures, setFailures] = useState<{ name: string; error: string }[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  function begin(step: "copy" | "free") {
    setBusy(step);
    setMessage(null);
    setFailures([]);
  }

  async function copy() {
    begin("copy");
    let copied = 0;
    for (;;) {
      const answer = await run<CopyBatch>("/api/onboarding/admin/storage/copy-to-r2", "Could not copy the files.");
      if ("error" in answer) {
        setMessage(answer.error);
        break;
      }
      const { data } = answer;
      copied += data.copied;
      setFailures(data.failed);
      setProgress(
        `${copied} copied this run · ${data.alreadyThere} already in R2 · ${data.remaining} left · ${data.failed.length} failed, of ${data.total} files`,
      );
      // Done, or a batch that moved nothing forward (only failures): stop.
      if (data.remaining === 0 || data.copied === 0) break;
    }
    setBusy(null);
  }

  async function freeSpace() {
    begin("free");
    let deleted = 0;
    for (;;) {
      const answer = await run<FreeBatch>("/api/onboarding/admin/storage/free-supabase", "Could not free the space.");
      if ("error" in answer) {
        setMessage(answer.error);
        break;
      }
      const { data } = answer;
      deleted += data.deleted;
      setFailures(data.failed);
      setProgress(
        `${deleted} removed from Supabase · ${data.keptNotInR2} kept (not in R2 yet, so copy them first) · ${data.remaining} still on Supabase`,
      );
      if (data.deleted === 0) break;
    }
    setBusy(null);
  }

  return (
    <Panel>
      <PanelHeader
        icon={<HardDrive aria-hidden />}
        title="Move older files to Cloudflare R2"
        description="New uploads already go to R2. Step 1 copies the older ones from Supabase and checks each. Step 2 deletes the Supabase copies, only of files R2 holds at exactly the same size."
      />
      <PanelBody className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={busy === "copy"} disabled={busy !== null} onClick={copy}>
            1. Copy older files
          </Button>
          <Button variant="secondary" loading={busy === "free"} disabled={busy !== null} onClick={() => setAsking(true)}>
            2. Free up Supabase space
          </Button>
        </div>
        {progress && <Notice tone={failures.length > 0 ? "warn" : "good"}>{progress}</Notice>}
        {message && <Notice tone="bad">{message}</Notice>}
        {failures.length > 0 && <Problems items={failures.map((f) => ({ key: f.name, text: `${f.name}: ${f.error}` }))} />}
      </PanelBody>
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title="Delete the Supabase copies?"
        confirm="Delete the copies"
        danger
        onConfirm={async () => {
          void freeSpace();
          return true;
        }}
      >
        <p>Only files already safely in Cloudflare R2 are deleted from Supabase. Files not yet in R2 are kept.</p>
      </Confirm>
    </Panel>
  );
}

function Problems({ items }: { items: { key: string; text: string }[] }) {
  return (
    <ul className="space-y-1 text-xs text-danger">
      {items.map((item) => (
        <li key={item.key}>{item.text}</li>
      ))}
    </ul>
  );
}
