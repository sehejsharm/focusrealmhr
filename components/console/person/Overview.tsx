"use client";

import type { ReactNode } from "react";
import { Check, ClipboardList, ExternalLink, GraduationCap, IdCard, ShieldCheck, UserCheck } from "lucide-react";
import { formatDate, formatDateTime } from "@/components/onboarding/ui";
import { STAGE_SHORT, inDays, stagesDone } from "@/lib/console/people";
import { COMPANIES, companyLabel } from "@/lib/onboarding/content";
import { DEFAULT_TERM_MONTHS, STAGE_ORDER, trackOf } from "@/lib/onboarding/types";
import { Badge, Button, EmptyState, Fact, Panel, PanelBody, PanelHeader, cn } from "../ui";
import { useConsole } from "../data";
import { OpenLink, type TabProps } from "./PersonPage";

export default function Overview({ record, frozen, onEditDates, children }: TabProps & { onEditDates: () => void; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        {children}
        {record.existing ? (
          <Existing record={record} />
        ) : (
          <>
            {record.stage !== "complete" && <Progress record={record} />}
            <Details record={record} />
            <Assessments record={record} />
          </>
        )}
      </div>
      <Glance record={record} onEditDates={frozen ? undefined : onEditDates} />
    </div>
  );
}

function Glance({ record, onEditDates }: { record: TabProps["record"]; onEditDates?: () => void }) {
  const months = record.termMonths ?? DEFAULT_TERM_MONTHS;
  return (
    <Panel className="xl:sticky xl:top-20">
      <PanelHeader
        title="At a glance"
        action={
          onEditDates && (
            <Button variant="ghost" size="sm" className="-my-1 -mr-2" onClick={onEditDates}>
              Change dates
            </Button>
          )
        }
      />
      <PanelBody>
        <dl className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2 xl:grid-cols-1">
          <Fact label="Last day">
            {formatDate(record.lastDay)}
            <span className="ml-1.5 font-normal text-fg-muted">{inDays(record.lastDay)}</span>
          </Fact>
          <Fact label="Term">
            {formatDate(record.startDate)}, {months} {months === 1 ? "month" : "months"}
          </Fact>
          <Fact label="Title">{trackOf(record).roleTitle}</Fact>
          <Fact label="Works with">{record.companies.map(companyLabel).join(" and ")}</Fact>
          <Fact label="Employee ID">{record.workspace?.loginId ?? "Not yet"}</Fact>
          <Fact label="Company email">{record.mailbox?.address ?? "Not yet"}</Fact>
          <Fact label="Personal email">{record.details?.personalEmail ?? record.invitedEmail}</Fact>
          <Fact label="Added">{formatDate(record.createdAt)}</Fact>
        </dl>
      </PanelBody>
    </Panel>
  );
}

/** The six steps, side by side. */
function Progress({ record }: { record: TabProps["record"] }) {
  const done = stagesDone(record.stage);
  return (
    <Panel>
      <PanelHeader title="Onboarding" description={`Step ${done + 1} of 6`} />
      <PanelBody>
        <ol className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-6">
          {STAGE_ORDER.slice(0, -1).map((stage, i) => (
            <li key={stage} aria-current={i === done ? "step" : undefined} className="flex flex-col items-center gap-2 text-center">
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full text-[13px] font-semibold tabular",
                  i < done
                    ? "bg-brand-solid text-brand-fg"
                    : i === done
                      ? "bg-brand-soft text-brand-soft-fg ring-2 ring-brand"
                      : "bg-surface-sunken text-fg-subtle ring-1 ring-line",
                )}
              >
                {i < done ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : i + 1}
              </span>
              <span className={cn("text-xs leading-tight", i <= done ? "font-medium text-fg" : "text-fg-subtle")}>
                {STAGE_SHORT[stage]}
                {i < done && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          ))}
        </ol>
      </PanelBody>
    </Panel>
  );
}

function Existing({ record }: { record: TabProps["record"] }) {
  return (
    <Panel>
      <PanelHeader
        icon={<UserCheck aria-hidden />}
        title="Added directly"
        description={`On ${formatDate(record.existing!.addedAt)}, as someone already here before this console existed. They skip onboarding, and their link opens the employee portal. No details, assessments or agreement were collected here; those live wherever you kept them.`}
      />
      {record.existing!.note ? (
        <PanelBody>
          <dl>
            <Fact label="Note">{record.existing!.note}</Fact>
          </dl>
        </PanelBody>
      ) : (
        <div className="h-5" />
      )}
    </Panel>
  );
}

function Details({ record }: { record: TabProps["record"] }) {
  const { loadRecord } = useConsole();
  const { details } = record;
  if (!details) {
    return (
      <Panel>
        <PanelHeader icon={<IdCard aria-hidden />} title="Their details" />
        <EmptyState compact title="Nothing submitted yet" description="Name, address and contact details appear here once they fill in the first step." />
      </Panel>
    );
  }
  const { consent, aadhaarFile } = details;
  const opened = record.aadhaarAccess ?? [];
  return (
    <Panel>
      <PanelHeader icon={<IdCard aria-hidden />} title="Their details" description={`Received ${formatDateTime(details.submittedAt)}`} />
      <PanelBody className="space-y-5">
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Fact label="Full name">{details.fullName}</Fact>
          <Fact label="Son / daughter of">{details.parentName}</Fact>
          <Fact label="Phone">{details.phone}</Fact>
          <Fact label="Email">{details.personalEmail}</Fact>
          <Fact label="Aadhaar number">{record.aadhaarFormatted ?? "None"}</Fact>
          <Fact label="Address" wide>
            {details.address}
          </Fact>
        </dl>

        {aadhaarFile && (
          <div className="rounded-xl border border-line bg-surface-sunken p-4">
            <p className="text-[13px] leading-relaxed text-fg-muted">
              Opening this identity document is recorded with the time and your IP address. Open it only to verify
              identity or to prepare the agreement. Never download, forward or store a copy elsewhere.
              {opened.length > 0 && (
                <>
                  {" "}
                  Opened {opened.length} time{opened.length === 1 ? "" : "s"} so far, most recently{" "}
                  {formatDateTime(opened[opened.length - 1].at)}.
                </>
              )}
            </p>
            {/* Opening it is noted on the record, so bring the count up to date. */}
            <div className="mt-3" onClick={() => setTimeout(() => void loadRecord(record.id), 2500)}>
              <OpenLink href={`/api/onboarding/admin/candidates/${record.id}/aadhaar`}>
                <ExternalLink aria-hidden />
                <span className="truncate">Open Aadhaar copy ({aadhaarFile.originalName})</span>
              </OpenLink>
            </div>
          </div>
        )}

        {consent && (
          <details className="group rounded-xl border border-line px-4 py-3">
            <summary className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-fg">
              <ShieldCheck className="size-4 text-success" aria-hidden /> Consent on record
            </summary>
            <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">
              Notice version {consent.noticeVersion}, accepted {formatDateTime(consent.at)}
              {consent.ip ? ` from ${consent.ip}` : ""}.
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {consent.acceptedItems.map((item) => (
                <li key={item} className="rounded-md bg-surface-sunken px-2 py-0.5 font-mono text-[11px] text-fg-muted">
                  {item}
                </li>
              ))}
            </ul>
          </details>
        )}
      </PanelBody>
    </Panel>
  );
}

function Assessments({ record }: { record: TabProps["record"] }) {
  return (
    <Panel>
      <PanelHeader
        icon={<GraduationCap aria-hidden />}
        title="Assessments"
        description="The pass mark is 75% on each, judged separately."
      />
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {COMPANIES.filter((c) => record.companies.includes(c.id)).map((company) => {
          const attempts = record.tests[company.testId] ?? [];
          const best = attempts.length ? Math.max(...attempts.map((a) => a.score)) : null;
          const passed = attempts.some((a) => a.passed);
          return (
            <li key={company.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3.5 text-[13.5px]">
              <ClipboardList className="size-4 text-fg-subtle" aria-hidden />
              <span className="flex-1 font-medium text-fg">{company.label}</span>
              {attempts.length > 0 && (
                <span className="text-fg-muted">
                  Best {best}% in {attempts.length} {attempts.length === 1 ? "attempt" : "attempts"}
                </span>
              )}
              <Badge tone={passed ? "success" : "neutral"}>
                {passed ? "Passed" : attempts.length ? "Not passed yet" : "Not started"}
              </Badge>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
