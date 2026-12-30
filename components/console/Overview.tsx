"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCheck,
  DoorOpen,
  FileSignature,
  FileWarning,
  Hand,
  Mail,
  MessageSquareText,
  Plus,
  Route,
  UserPlus,
  Users2,
  type LucideIcon,
} from "lucide-react";
import { useAdminGate } from "@/components/onboarding/AdminGate";
import type { PersonRow } from "@/lib/onboarding/admin-view";
import { inDays, inView, nameOf, stagesDone, STAGE_SHORT, tasksFor, type Task } from "@/lib/console/people";
import { useConsole } from "./data";
import { LoadError, StageBar } from "./shared";
import { ADD_PERSON_EVENT } from "./Shell";
import type { AddMode } from "./NewPerson";
import { Avatar, Badge, Button, EmptyState, PageHeader, Panel, PanelHeader, Skeleton, buttonClass, cn } from "./ui";

const TASK_ICON: Record<Task["key"], LucideIcon> = {
  countersign: FileSignature,
  suggestions: MessageSquareText,
  agreement: FileWarning,
  mailbox: Mail,
  documents: Award,
};
/** The order founders should work through them. */
const ORDER = Object.keys(TASK_ICON);

function addPerson(mode: AddMode) {
  window.dispatchEvent(new CustomEvent(ADD_PERSON_EVENT, { detail: mode }));
}

export default function Overview() {
  const { people, peopleError } = useConsole();
  const { founder } = useAdminGate();

  const everyone = people ? inView(people, "everyone") : null;
  const onboarding = people ? inView(people, "onboarding") : [];
  const leaving = people
    ? inView(people, "leaving").sort((a, b) => a.endDate.localeCompare(b.endDate))
    : [];
  const queue = (everyone ?? [])
    .flatMap((row) => tasksFor(row).map((task) => ({ row, task })))
    .sort((a, b) => ORDER.indexOf(a.task.key) - ORDER.indexOf(b.task.key));
  const first = founder.name?.split(/\s+/)[0];

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" })}
        title={first ? `Hello, ${first}` : "Overview"}
        description={
          !everyone
            ? "Loading the team…"
            : queue.length === 0
              ? "Nothing is waiting on you."
              : `${queue.length} ${queue.length === 1 ? "thing is" : "things are"} waiting on you.`
        }
      />

      {!people && peopleError ? (
        <LoadError message={peopleError} />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Stat href="/hr/admin/people" label="People" value={everyone?.length} Icon={Users2} />
            <Stat href="/hr/admin/onboarding" label="Onboarding" value={everyone && onboarding.length} Icon={Route} />
            <Stat href="#waiting" label="Waiting on you" value={everyone && queue.length} Icon={Hand} strong />
            <Stat href="/hr/admin/leaving" label="Leaving soon" value={everyone && leaving.length} Icon={DoorOpen} />
          </div>

          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
            <Panel id="waiting" className="scroll-mt-20">
              <PanelHeader icon={<Hand aria-hidden />} title="Waiting on you" description="Each one opens at the right place on their record." />
              {!everyone ? (
                <Rows />
              ) : queue.length > 0 ? (
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {queue.map(({ row, task }) => (
                    <TaskRow key={`${row.id}-${task.key}`} row={row} task={task} />
                  ))}
                </ul>
              ) : everyone.length > 0 ? (
                <EmptyState icon={<CheckCheck aria-hidden />} title="All caught up" description="New signatures, mailbox requests and documents to approve appear here." />
              ) : (
                <EmptyState
                  icon={<Users2 aria-hidden />}
                  title="Nobody here yet"
                  description="Invite a candidate, or add someone who already works here."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button onClick={() => addPerson("invite")}>
                        <Plus aria-hidden /> New candidate
                      </Button>
                      <Button variant="secondary" onClick={() => addPerson("existing")}>
                        <UserPlus aria-hidden /> Existing employee
                      </Button>
                    </div>
                  }
                />
              )}
            </Panel>

            <div className="space-y-5">
              <Panel>
                <PanelHeader
                  icon={<Route aria-hidden />}
                  title="Onboarding now"
                  action={onboarding.length > 0 && <More href="/hr/admin/onboarding" />}
                />
                {!everyone ? (
                  <Rows />
                ) : onboarding.length === 0 ? (
                  <EmptyState compact title="Nobody is onboarding" />
                ) : (
                  <ul className="mt-2 pb-2">
                    {onboarding.slice(0, 5).map((row) => (
                      <PersonLine key={row.id} row={row} detail={`${STAGE_SHORT[row.stage]} · step ${stagesDone(row.stage) + 1} of 6`}>
                        <StageBar stage={row.stage} />
                      </PersonLine>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel>
                <PanelHeader
                  icon={<DoorOpen aria-hidden />}
                  title="Leaving soon"
                  action={leaving.length > 0 && <More href="/hr/admin/leaving" />}
                />
                {!everyone ? (
                  <Rows />
                ) : leaving.length === 0 ? (
                  <EmptyState compact title="Nobody leaves in the next 30 days" />
                ) : (
                  <ul className="mt-2 pb-2">
                    {leaving.slice(0, 5).map((row) => (
                      <PersonLine key={row.id} row={row} tab="documents" detail={`Last day ${inDays(row.endDate)}`}>
                        {row.offboarding === "link-ready" && <Badge tone="warning">Send link</Badge>}
                        {row.offboarding === "open" && <Badge tone="brand">Offboarding open</Badge>}
                      </PersonLine>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Stat({
  href,
  label,
  value,
  Icon,
  strong,
}: {
  href: string;
  label: string;
  value: number | null | undefined;
  Icon: LucideIcon;
  strong?: boolean;
}) {
  const lit = strong && Boolean(value);
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-line bg-surface p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md sm:p-5"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-fg-muted">{label}</span>
        <Icon className={cn("size-[17px] shrink-0", lit ? "text-brand" : "text-fg-subtle")} aria-hidden />
      </span>
      {typeof value === "number" ? (
        <span className={cn("mt-2 block text-[28px] leading-none font-semibold tracking-[-0.03em] tabular", lit ? "text-brand" : "text-fg")}>
          {value}
        </span>
      ) : (
        <Skeleton className="mt-2 h-7 w-10" />
      )}
    </Link>
  );
}

function TaskRow({ row, task }: { row: PersonRow; task: Task }) {
  const Icon = TASK_ICON[task.key];
  return (
    <li>
      <Link
        href={`/hr/admin/${row.id}?tab=${task.tab}`}
        className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-surface-hover"
      >
        <span className="relative shrink-0">
          <Avatar name={nameOf(row)} />
          <span className="absolute -right-1 -bottom-1 flex size-[18px] items-center justify-center rounded-full bg-surface text-brand ring-1 ring-line">
            <Icon className="size-2.5" strokeWidth={2.5} aria-hidden />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] leading-snug font-medium text-fg">{task.title}</span>
          <span className="mt-0.5 block text-[12.5px] leading-snug text-fg-muted">
            {nameOf(row)}, {row.role.label}
            <span className="hidden sm:inline">. {task.detail}</span>
          </span>
        </span>
        <span className={buttonClass({ variant: "secondary", size: "sm" }, "group-hover:border-line-strong max-sm:hidden")}>{task.action}</span>
        <ArrowRight className="size-4 shrink-0 text-fg-subtle sm:hidden" aria-hidden />
      </Link>
    </li>
  );
}

function PersonLine({ row, tab, detail, children }: { row: PersonRow; tab?: string; detail: string; children?: React.ReactNode }) {
  return (
    <li>
      <Link
        href={`/hr/admin/${row.id}${tab ? `?tab=${tab}` : ""}`}
        className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-surface-hover"
      >
        <Avatar name={nameOf(row)} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-medium text-fg">{nameOf(row)}</span>
          <span className="block truncate text-xs text-fg-muted">{detail}</span>
        </span>
        {children}
      </Link>
    </li>
  );
}

function More({ href }: { href: string }) {
  return (
    <Link href={href} className={buttonClass({ variant: "ghost", size: "sm" }, "-mr-2")}>
      See all
    </Link>
  );
}

function Rows() {
  return (
    <div className="space-y-4 px-5 pt-5 pb-5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-full!" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
