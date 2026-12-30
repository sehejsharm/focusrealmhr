"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, RefreshCw, Search, UserSearch, Users2, X } from "lucide-react";
import { formatDate, inputClass } from "@/components/onboarding/ui";
import type { PersonRow } from "@/lib/onboarding/admin-view";
import { inDays, inView, matches, nameOf, STAGE_SHORT, tasksFor, type PeopleView } from "@/lib/console/people";
import { companyLabel } from "@/lib/onboarding/content";
import { useConsole } from "./data";
import { LoadError, StageBar } from "./shared";
import { Avatar, Badge, Button, EmptyState, PageHeader, Panel, Select, Skeleton, cn } from "./ui";

const VIEWS: Record<PeopleView, { title: string; description: string; tab: string; empty: string; emptyDetail?: string }> = {
  everyone: {
    title: "Everyone",
    tab: "Everyone",
    description: "Candidates, interns and employees.",
    empty: "Nobody here yet",
    emptyDetail: "Invite a candidate, or add someone who already works here.",
  },
  onboarding: {
    title: "Onboarding",
    tab: "Onboarding",
    description: "People still working through their steps.",
    empty: "Nobody is onboarding",
    emptyDetail: "New candidates appear here until they have their mailbox.",
  },
  leaving: {
    title: "Leaving soon",
    tab: "Leaving",
    description: "Last day within 30 days, or already past and not yet offboarded.",
    empty: "Nobody is leaving soon",
  },
  removed: {
    title: "Removed",
    tab: "Removed",
    description: "Their links and logins no longer work. Records are kept as the privacy notice promises, and anyone can be restored.",
    empty: "Nobody has been removed",
  },
};

const HREF: Record<PeopleView, string> = {
  everyone: "/hr/admin/people",
  onboarding: "/hr/admin/onboarding",
  leaving: "/hr/admin/leaving",
  removed: "/hr/admin/removed",
};

type Sort = "newest" | "name" | "ending";
const SORTS: Record<Sort, (a: PersonRow, b: PersonRow) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  name: (a, b) => nameOf(a).localeCompare(nameOf(b)),
  ending: (a, b) => a.endDate.localeCompare(b.endDate),
};

/** One set of columns for the heading and every row. */
const COLUMNS =
  "lg:grid lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.5fr)_1rem] lg:items-center lg:gap-5";

export default function PeopleList({ view }: { view: PeopleView }) {
  const { people, peopleError, refreshing, refreshPeople } = useConsole();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [sort, setSort] = useState<Sort>(view === "leaving" ? "ending" : "newest");

  const { title, description, empty, emptyDetail } = VIEWS[view];
  const all = people ? inView(people, view) : null;
  const roles = [...new Set((all ?? []).map((row) => row.role.label))].sort();
  const rows = (all ?? []).filter((row) => matches(row, query) && (!role || row.role.label === role)).sort(SORTS[sort]);
  const filtered = Boolean(query.trim() || role);

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button variant="secondary" loading={refreshing && people !== null} onClick={() => void refreshPeople()}>
            <RefreshCw aria-hidden /> Refresh
          </Button>
        }
      />

      {/* The sidebar holds these on wide screens. */}
      <nav aria-label="Views" className="no-scrollbar -mx-4 mb-4 flex gap-1 overflow-x-auto px-4 lg:hidden">
        {(Object.keys(VIEWS) as PeopleView[]).map((key) => (
          <Link
            key={key}
            href={HREF[key]}
            aria-current={key === view ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium",
              key === view ? "border-brand/30 bg-brand-soft text-brand-soft-fg" : "border-line bg-surface text-fg-muted",
            )}
          >
            {VIEWS[key].tab}
            {people && <span className="text-xs opacity-70 tabular">{inView(people, key).length}</span>}
          </Link>
        ))}
      </nav>

      {!people && peopleError ? (
        <LoadError message={peopleError} />
      ) : (
        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <label className="relative w-full sm:w-auto sm:min-w-[13rem] sm:flex-1">
              <span className="sr-only">Search {title.toLowerCase()}</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, email, role or employee ID"
                className={cn(inputClass, "h-9 py-0! pl-9! [&::-webkit-search-cancel-button]:hidden")}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md p-1.5 text-fg-subtle hover:text-fg"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              )}
            </label>
            {roles.length > 1 && (
              <Select compact aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="max-sm:flex-1 sm:max-w-[13rem]">
                <option value="">All roles</option>
                {roles.map((label) => (
                  <option key={label}>{label}</option>
                ))}
              </Select>
            )}
            <Select compact aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="max-sm:flex-1">
              <option value="newest">Newest first</option>
              <option value="name">Name</option>
              <option value="ending">Ending first</option>
            </Select>
          </div>

          {!all ? (
            <ListSkeleton />
          ) : rows.length === 0 ? (
            filtered ? (
              <EmptyState
                icon={<UserSearch aria-hidden />}
                title="No one matches"
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQuery("");
                      setRole("");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={<Users2 aria-hidden />} title={empty} description={emptyDetail} />
            )
          ) : (
            <>
              <div
                aria-hidden
                className={cn(
                  "hidden border-b border-line bg-surface-sunken/60 px-5 py-2 text-[11px] font-medium tracking-wider text-fg-subtle uppercase",
                  COLUMNS,
                )}
              >
                <span>Person</span>
                <span>Role</span>
                <span>{view === "removed" ? "Left" : "Term ends"}</span>
                <span>{view === "removed" ? "Record" : "Stage"}</span>
                <span>{view === "removed" ? "Reason" : "To do"}</span>
              </div>
              <ul className="divide-y divide-line">
                {rows.map((row) => (
                  <li key={row.id}>
                    <PersonLink row={row} view={view} />
                  </li>
                ))}
              </ul>
              {filtered && (
                <p className="border-t border-line px-5 py-2.5 text-xs text-fg-subtle">
                  {rows.length} of {all.length}
                </p>
              )}
            </>
          )}
        </Panel>
      )}
    </>
  );
}

function PersonLink({ row, view }: { row: PersonRow; view: PeopleView }) {
  const name = nameOf(row);
  return (
    <Link
      href={`/hr/admin/${row.id}${view === "leaving" ? "?tab=documents" : ""}`}
      className={cn("group block px-4 py-3.5 transition-colors hover:bg-surface-hover sm:px-5", COLUMNS)}
    >
      <span className="flex min-w-0 items-center gap-3">
        <Avatar name={name} dimmed={Boolean(row.removal)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium text-fg">{name}</span>
          <span className="block truncate text-[12.5px] text-fg-muted">
            <span className="lg:hidden">{row.role.label} · </span>
            {row.employeeId ? `${row.employeeId} · ` : ""}
            {row.invitedEmail}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-fg-subtle lg:hidden" aria-hidden />
      </span>

      <span className="hidden min-w-0 lg:block">
        <span className="block truncate text-[13.5px] text-fg">{row.role.label}</span>
        <span className="block truncate text-xs text-fg-subtle">{row.companies.map(companyLabel).join(" + ")}</span>
      </span>

      {row.removal ? (
        <>
          <span className="mt-2 block pl-12 text-[13px] text-fg-muted lg:mt-0 lg:pl-0">
            <span className="lg:hidden">Left </span>
            {formatDate(row.removal.leftOn)}
          </span>
          <span className="block pl-12 text-[13px] text-fg-muted lg:pl-0">
            {row.retention && `${row.retention.kind === "keep" ? "Keep until" : "Erase by"} ${formatDate(row.retention.until)}`}
          </span>
          <span className="block min-w-0 truncate pl-12 text-[13px] text-fg-muted lg:pl-0">{row.removal.reason}</span>
        </>
      ) : (
        <>
          <span className="hidden min-w-0 lg:block">
            <span className="block text-[13.5px] text-fg tabular">{formatDate(row.endDate)}</span>
            <span className="block text-xs text-fg-subtle">{inDays(row.endDate)}</span>
          </span>
          <span className="mt-3 flex items-center gap-2.5 pl-12 text-[13px] lg:mt-0 lg:block lg:pl-0">
            {row.stage === "complete" ? (
              <span className="text-fg-muted">
                {row.existing ? "Added directly" : "Onboarded"}
                <span className="lg:hidden"> · ends {inDays(row.endDate)}</span>
              </span>
            ) : (
              <>
                <span className="text-fg-muted lg:mb-1.5 lg:block">{STAGE_SHORT[row.stage]}</span>
                <StageBar stage={row.stage} />
              </>
            )}
          </span>
          <span className="mt-2 flex flex-wrap gap-1.5 pl-12 empty:hidden lg:mt-0 lg:pl-0 lg:empty:block">
            <Flags row={row} />
          </span>
        </>
      )}
      <ChevronRight className="hidden size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5 lg:block" aria-hidden />
    </Link>
  );
}

/** What a founder should notice about someone, in a few words. */
function Flags({ row }: { row: PersonRow }) {
  return (
    <>
      {tasksFor(row).map((task) => (
        <Badge key={task.key} tone="warning">
          {task.title}
        </Badge>
      ))}
      {row.offboarding === "link-ready" && <Badge tone="warning">Send offboarding link</Badge>}
      {row.offboarding === "open" && <Badge tone="brand">Offboarding open</Badge>}
      {row.offboarding === "done" && <Badge tone="success">Offboarded</Badge>}
      {row.certificatesIssued.length > 0 && (
        <Badge tone="success">
          {row.certificatesIssued.length >= row.certificatesPlanned
            ? "Documents issued"
            : `${row.certificatesIssued.length} of ${row.certificatesPlanned} issued`}
        </Badge>
      )}
    </>
  );
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-4">
          <Skeleton className="size-9 shrink-0 rounded-full!" />
          <div className="w-56 space-y-2">
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <Skeleton className="ml-auto hidden h-3 w-28 lg:block" />
          <Skeleton className="ml-10 hidden h-3 w-24 lg:block" />
          <Skeleton className="ml-10 hidden h-3 w-32 lg:block" />
        </div>
      ))}
    </div>
  );
}
