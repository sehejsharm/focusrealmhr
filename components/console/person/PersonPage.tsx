"use client";

import { Activity, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowRight, CalendarDays, ChevronLeft, Link2, MoreHorizontal, RotateCcw, UserMinus } from "lucide-react";
import { Field, Notice, formatDate, formatDateTime, inputClass } from "@/components/onboarding/ui";
import { nameOf, tasksFor, waitingFor, type RecordTab } from "@/lib/console/people";
import type { AdminCandidate, PersonRow } from "@/lib/onboarding/admin-view";
import { trackOf } from "@/lib/onboarding/types";
import { useConsole, type ActionResult } from "../data";
import { LoadError } from "../shared";
import {
  Avatar,
  Badge,
  Button,
  Confirm,
  CopyButton,
  Menu,
  MenuItem,
  MenuSeparator,
  PanelHeader,
  Panel,
  Skeleton,
  buttonClass,
  cn,
} from "../ui";
import Accounts from "./Accounts";
import Agreement from "./Agreement";
import DatesDialog from "./DatesDialog";
import Documents from "./Documents";
import Overview from "./Overview";

/** Does something to this person, saying `done` when it worked. Null if it did not. */
export type Act = (payload: Record<string, unknown>, done?: string) => Promise<ActionResult | null>;

export interface TabProps {
  record: AdminCandidate;
  name: string;
  /** Removed: the record can be read, not changed, until they are restored. */
  frozen: boolean;
  act: Act;
}

const TAB_LABEL: Record<RecordTab, string> = {
  overview: "Overview",
  agreement: "Agreement",
  accounts: "Links & logins",
  documents: "Documents",
};

const today = () => new Date().toISOString().slice(0, 10);

/** One person: who they are, what is next, and the decisions only a founder can make. */
function intoView(tab: HTMLElement | null) {
  tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const { records, recordErrors, loadRecord, people, act: actOn } = useConsole();
  const record = records[id] as AdminCandidate | undefined;
  const row = people?.find((p) => p.id === id);
  const failure = recordErrors[id];

  useEffect(() => {
    void loadRecord(id);
    // Back from another tab: they may have signed, or answered, in the meantime.
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadRecord(id);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [id, loadRecord]);

  const act: Act = (payload, done) => actOn(id, payload, done);

  return (
    <>
      <Link
        href="/hr/admin/people"
        className="-ml-1.5 mb-4 inline-flex h-8 items-center gap-1 rounded-lg pr-2.5 pl-1 text-[13px] font-medium text-fg-muted transition hover:bg-surface-hover hover:text-fg"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Everyone
      </Link>

      {record ? (
        // Keyed, so nothing typed for one person can ever show on another.
        <Loaded key={id} record={record} row={row} act={act} />
      ) : failure ? (
        <LoadError message={failure} retry={() => loadRecord(id)} />
      ) : (
        <Loading row={row} />
      )}
    </>
  );
}

function Loaded({ record, row, act }: { record: AdminCandidate; row: PersonRow | undefined; act: Act }) {
  const params = useSearchParams();
  const [dates, setDates] = useState(0);
  const [datesOpen, setDatesOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const name = record.details?.fullName ?? record.invitedName;
  const frozen = Boolean(record.removal);
  const tasks = row ? tasksFor(row) : [];
  // Someone added directly never had an agreement here.
  const tabs: RecordTab[] = record.existing
    ? ["overview", "accounts", "documents"]
    : ["overview", "agreement", "accounts", "documents"];
  const asked = params.get("tab") as RecordTab | null;
  const tab = asked && tabs.includes(asked) ? asked : "overview";

  function show(next: RecordTab) {
    const url = new URL(window.location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  const editDates = () => {
    setDates((n) => n + 1);
    setDatesOpen(true);
  };
  const link = `${window.location.origin}/hr/${record.token}`;
  const props: TabProps = { record, name, frozen, act };

  return (
    <>
      <PersonHeader
        name={name}
        dimmed={frozen}
        meta={
          <>
            {trackOf(record).label}
            {record.workspace && <> · {record.workspace.loginId}</>} · {formatDate(record.startDate)} to{" "}
            {formatDate(record.lastDay)}
          </>
        }
        badges={
          <>
            {record.removal ? (
              <Badge tone="danger">Removed</Badge>
            ) : record.stage === "complete" ? (
              <Badge tone="success" dot>
                {record.existing ? "Existing employee" : "Onboarded"}
              </Badge>
            ) : (
              <Badge tone="brand" dot>
                Onboarding
              </Badge>
            )}
            {!frozen && record.offboardingState.status === "done" && <Badge>Offboarded</Badge>}
          </>
        }
        actions={
          frozen ? (
            <Button variant="secondary" onClick={() => setRestoring(true)}>
              <RotateCcw aria-hidden /> Restore to the team
            </Button>
          ) : (
            <>
              <CopyButton value={link} label={record.existing ? "Copy portal link" : "Copy their link"} />
              <Menu
                className="w-56"
                trigger={
                  <Button variant="secondary" size="icon" aria-label="More actions">
                    <MoreHorizontal aria-hidden />
                  </Button>
                }
              >
                <MenuItem onSelect={editDates}>
                  <CalendarDays aria-hidden /> Change dates
                </MenuItem>
                <MenuItem onSelect={() => show("accounts")}>
                  <Link2 aria-hidden /> Links & logins
                </MenuItem>
                <MenuSeparator />
                <MenuItem tone="danger" onSelect={() => setRemoving(true)}>
                  <UserMinus aria-hidden /> Remove from the team
                </MenuItem>
              </Menu>
            </>
          )
        }
      />

      {record.removal && <RemovedPanel record={record} />}

      <div
        role="tablist"
        aria-label={`${name}'s record`}
        className="no-scrollbar -mx-4 mb-5 flex gap-6 overflow-x-auto px-4 shadow-[inset_0_-1px_0_var(--line)] sm:mx-0 sm:px-0"
        onKeyDown={(event) => {
          const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
          show(next);
          document.getElementById(`tab-${next}`)?.focus();
        }}
      >
        {tabs.map((key) => {
          const waiting = tasks.filter((task) => task.tab === key).reduce((sum, task) => sum + task.count, 0);
          return (
            <button
              key={key}
              id={`tab-${key}`}
              type="button"
              role="tab"
              aria-selected={key === tab}
              aria-controls={`panel-${key}`}
              tabIndex={key === tab ? 0 : -1}
              onClick={() => show(key)}
              // On a phone the row scrolls: keep the open tab in sight.
              ref={key === tab ? intoView : undefined}
              className={cn(
                "relative flex h-11 shrink-0 items-center gap-2 border-b-2 text-[14px] font-medium transition-colors",
                key === tab ? "border-brand text-fg" : "border-transparent text-fg-muted hover:text-fg",
              )}
            >
              {TAB_LABEL[key]}
              {waiting > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-warning-soft px-1.5 text-[11px] font-semibold text-warning-soft-fg tabular">
                  {waiting}
                  <span className="sr-only"> to do</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Hidden rather than removed, so changing tab never loses what was typed. */}
      {tabs.map((key) => (
        <Activity key={key} mode={key === tab ? "visible" : "hidden"}>
          <div id={`panel-${key}`} role="tabpanel" aria-labelledby={`tab-${key}`} className="animate-rise">
            {key === "overview" && (
              <Overview {...props} onEditDates={editDates}>
                {!frozen && row && <NextStep row={row} onOpen={show} />}
              </Overview>
            )}
            {key === "agreement" && <Agreement {...props} onEditDates={editDates} />}
            {key === "accounts" && <Accounts {...props} />}
            {key === "documents" && <Documents {...props} />}
          </div>
        </Activity>
      ))}

      <DatesDialog key={dates} open={datesOpen} onOpenChange={setDatesOpen} {...props} />
      <RemoveDialog open={removing} onOpenChange={setRemoving} {...props} />
      <Confirm
        open={restoring}
        onOpenChange={setRestoring}
        title={`Restore ${name}?`}
        confirm="Restore to the team"
        onConfirm={async () => Boolean(await act({ action: "restore" }, `${name} is back on the team.`))}
      >
        <p>Their link works again and they return to the list of everyone.</p>
        {record.workspace && (
          <p>
            {record.lastDayOver
              ? "Their last day is over, so they stay a former employee in the Workspace."
              : "They can sign in to the Workspace again too."}
          </p>
        )}
      </Confirm>
    </>
  );
}

function PersonHeader({
  name,
  dimmed,
  meta,
  badges,
  actions,
}: {
  name: string;
  dimmed?: boolean;
  meta: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Avatar name={name} size="xl" dimmed={dimmed} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.025em] text-fg wrap-anywhere sm:text-[28px]">{name}</h1>
            {badges}
          </div>
          <p className="mt-1 text-[13.5px] leading-relaxed text-fg-muted">{meta}</p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

/** What a founder has to do for them now, or what they are waiting for. */
function NextStep({ row, onOpen }: { row: PersonRow; onOpen: (tab: RecordTab) => void }) {
  const tasks = tasksFor(row);
  if (tasks.length === 0) {
    if (row.stage === "complete") return null;
    return (
      <Panel>
        <PanelHeader icon={<ArrowRight aria-hidden />} title="Nothing for you to do" description={waitingFor(row)} />
        <div className="h-5" />
      </Panel>
    );
  }
  return (
    <Panel className="overflow-hidden border-brand/30">
      <ul className="divide-y divide-line">
        {tasks.map((task) => (
          <li key={task.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-semibold text-fg">{task.title}</p>
              <p className="mt-0.5 text-[13px] text-fg-muted">{task.detail}</p>
            </div>
            <Button onClick={() => onOpen(task.tab)} className="self-start sm:self-auto">
              {task.action} <ArrowRight aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function RemovedPanel({ record }: { record: AdminCandidate }) {
  const { removal, retention, workspace, mailbox } = record;
  if (!removal) return null;
  return (
    <div className="mb-6">
      <Notice tone="warn">
        <span className="block font-semibold">Removed. They left on {formatDate(removal.leftOn)}.</span>
        {removal.reason && <span className="mt-1 block">Reason: {removal.reason}</span>}
        <span className="mt-1 block">
          Any onboarding link no longer works, and nothing on this record can be changed. The record itself is kept:{" "}
          {retention?.kind === "keep"
            ? `their internship went ahead, so the privacy notice commits to keeping it until ${formatDate(retention.until)} (three years after they left), then erasing it.`
            : retention
              ? `their internship never began, so the privacy notice commits to erasing it by ${formatDate(retention.until)} (within 90 days).`
              : "see the privacy notice for how long."}
        </span>
        {workspace && (
          <span className="mt-1 block">
            {workspace.offboarded
              ? `Former employee in the Workspace (${workspace.loginId}) since ${formatDateTime(workspace.offboarded.at)}: signed out everywhere, login stopped.`
              : `The Workspace has not confirmed ${workspace.loginId} is a former employee yet. It is retried every night, and whenever you sync everyone in Logins & storage.`}
          </span>
        )}
        {mailbox && (
          <span className="mt-1 block font-semibold">
            Disable {mailbox.address} in SpaceMail. This console cannot do that for you.
          </span>
        )}
      </Notice>
    </div>
  );
}

/** Ends an engagement early. Records are kept: this is not a delete. */
function RemoveDialog({ open, onOpenChange, record, name, act }: TabProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [leftOn, setLeftOn] = useState(today);
  const [reason, setReason] = useState("");
  const workspace = record.workspace?.loginId;
  const crm = record.crm && !record.crm.offboarded ? record.crm.loginId : null;

  return (
    <Confirm
      open={open}
      onOpenChange={onOpenChange}
      title={`Remove ${name} from the team?`}
      confirm="Remove from the team"
      danger
      onConfirm={async () => {
        const done = await act({ action: "remove", leftOn, reason: reason.trim() }, `${name} has been removed.`);
        if (done) setReason("");
        return Boolean(done);
      }}
    >
      <p>
        For someone who leaves, or a candidate who stops before starting. Their link stops working. Nothing is deleted,
        and you can restore them.
      </p>
      <div className="grid gap-4 py-1 sm:grid-cols-2">
        <Field label="Date they left">
          <input type="date" value={leftOn} max={today()} onChange={(e) => setLeftOn(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Reason (optional)">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="Only founders see this"
            className={inputClass}
          />
        </Field>
      </div>
      {workspace && (
        <Notice tone="warn">
          {name} ({workspace}) becomes a former employee in the Workspace straight away: signed out on every device, and
          their login stops working. Their history there is kept.
        </Notice>
      )}
      {crm && (
        <Notice tone="warn">
          Their Sales CRM login ({crm}) is switched off and they are signed out of the CRM everywhere. Their open
          prospects are flagged to the founders for reassignment.
        </Notice>
      )}
      {record.mailbox && (
        <Notice tone="warn">
          They have a company mailbox, {record.mailbox.address}. Removing them here does not touch SpaceMail. Disable it
          there too.
        </Notice>
      )}
    </Confirm>
  );
}

/** What the list already knows shows at once; the rest follows. */
function Loading({ row }: { row: PersonRow | undefined }) {
  return (
    <div role="status" aria-label="Loading">
      {row ? (
        <PersonHeader
          name={nameOf(row)}
          dimmed={Boolean(row.removal)}
          meta={
            <>
              {row.role.label}
              {row.employeeId && <> · {row.employeeId}</>} · {formatDate(row.startDate)} to {formatDate(row.endDate)}
            </>
          }
        />
      ) : (
        <div className="mb-6 flex items-center gap-4">
          <Skeleton className="size-14 rounded-full! sm:size-16" />
          <div className="space-y-2.5">
            <Skeleton className="h-6 w-52" />
            <Skeleton className="h-3.5 w-72 max-w-full" />
          </div>
        </div>
      )}
      <Skeleton className="mb-5 h-11 w-full max-w-md" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-72 rounded-2xl!" />
        <Skeleton className="h-72 rounded-2xl!" />
      </div>
    </div>
  );
}

/** A link that looks like a button and opens beside the console. */
export function OpenLink({ href, children, download }: { href: string; children: ReactNode; download?: boolean }) {
  return (
    <a
      href={href}
      {...(download ? {} : { target: "_blank", rel: "noreferrer" })}
      className={buttonClass({ variant: "secondary" }, "max-w-full min-w-0")}
    >
      {children}
    </a>
  );
}
