import type { PersonRow } from "@/lib/onboarding/admin-view";
import { STAGE_ORDER, type Stage } from "@/lib/onboarding/types";

/**
 * How the founders' console reads the People list: who is waiting on a
 * founder, for what, and who belongs in which view. Browser-safe.
 */

export const nameOf = (row: Pick<PersonRow, "fullName" | "invitedName">): string => row.fullName ?? row.invitedName;

const DAY = 86_400_000;
const IST_OFFSET = 330 * 60_000;

/** Calendar days from today to the date in `iso`, both in Indian time. Negative once it has passed. */
export function daysUntil(iso: string, now = Date.now()): number {
  const day = (ms: number) => Math.floor((ms + IST_OFFSET) / DAY);
  return day(new Date(iso).getTime()) - day(now);
}

/** "in 12 days", "tomorrow", "today", "3 days ago" */
export function inDays(iso: string): string {
  const days = daysUntil(iso);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/* -------------------------------------------------------------------------- */
/* What is waiting on a founder                                               */
/* -------------------------------------------------------------------------- */

export type RecordTab = "overview" | "agreement" | "accounts" | "documents";

export interface Task {
  key: "countersign" | "suggestions" | "agreement" | "mailbox" | "documents";
  title: string;
  /** One line on why it matters. */
  detail: string;
  /** The button that takes a founder there. */
  action: string;
  tab: RecordTab;
  /** How many things it covers, e.g. three documents. */
  count: number;
}

/** Everything a founder has to do for one person, most pressing first. */
export function tasksFor(row: PersonRow): Task[] {
  if (row.removal) return [];
  const tasks: Task[] = [];

  if (row.signedAt && !row.contractVerifiedAt) {
    tasks.push({
      key: "countersign",
      title: "Countersign the agreement",
      detail: "They have signed. Onboarding waits for Focus Realm's signature.",
      action: "Review and sign",
      tab: "agreement",
      count: 1,
    });
  }
  if (row.openSuggestions > 0) {
    tasks.push({
      key: "suggestions",
      title: row.openSuggestions === 1 ? "Answer a change they asked for" : `Answer ${row.openSuggestions} changes they asked for`,
      detail: "They would like the agreement changed before they sign.",
      action: "Answer",
      tab: "agreement",
      count: row.openSuggestions,
    });
  }
  if (!row.agreementReady) {
    tasks.push({
      key: "agreement",
      title: "Upload their agreement",
      detail: "This role has its own agreement. They cannot sign until it is uploaded.",
      action: "Upload",
      tab: "agreement",
      count: 1,
    });
  }
  if (row.emailRequestedAt && !row.mailbox) {
    tasks.push({
      key: "mailbox",
      title: "Create their mailbox",
      detail: "They have asked for their company email.",
      action: "Create",
      tab: "accounts",
      count: 1,
    });
  }
  if (row.certificatesAwaiting.length > 0) {
    const [only] = row.certificatesAwaiting;
    tasks.push({
      key: "documents",
      title:
        row.certificatesAwaiting.length > 1
          ? `Approve ${row.certificatesAwaiting.length} documents`
          : only === "completion"
            ? "Approve their certificate"
            : "Approve their letter",
      detail:
        daysUntil(row.endDate) < 0
          ? `Their term ended ${inDays(row.endDate)}.`
          : `Drafted and ready. Their term ends ${inDays(row.endDate)}.`,
      action: "Review",
      tab: "documents",
      count: row.certificatesAwaiting.length,
    });
  }
  return tasks;
}

/* -------------------------------------------------------------------------- */
/* Views                                                                      */
/* -------------------------------------------------------------------------- */

export type PeopleView = "everyone" | "onboarding" | "leaving" | "removed";

/** Still to offboard, and either near the end of the term or past it. */
export function isLeaving(row: PersonRow): boolean {
  if (row.removal || row.offboarding === "done" || row.offboarding === "not-eligible") return false;
  return daysUntil(row.endDate) <= 30;
}

const IN_VIEW: Record<PeopleView, (row: PersonRow) => boolean> = {
  everyone: (row) => !row.removal,
  onboarding: (row) => !row.removal && row.stage !== "complete",
  leaving: isLeaving,
  removed: (row) => Boolean(row.removal),
};

export function inView(rows: PersonRow[], view: PeopleView): PersonRow[] {
  return rows.filter(IN_VIEW[view]);
}

/** Matches name, email, role, mailbox or employee ID. Every word must be found. */
export function matches(row: PersonRow, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = [nameOf(row), row.invitedName, row.invitedEmail, row.role.label, row.mailbox, row.employeeId]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

/* -------------------------------------------------------------------------- */
/* Onboarding stages, in a founder's words                                    */
/* -------------------------------------------------------------------------- */

export const STAGE_SHORT: Record<Stage, string> = {
  details: "Details",
  learning: "Handbooks",
  tests: "Assessments",
  contract: "Agreement",
  verification: "Countersign",
  email: "Mailbox",
  complete: "Onboarded",
};

/** What happens next, and who it is waiting on. */
export function waitingFor(row: PersonRow): string {
  switch (row.stage) {
    case "details":
      return "Waiting for them to open their link and send their details.";
    case "learning":
      return "Working through the handbooks and videos.";
    case "tests":
      return "Taking the assessments.";
    case "contract":
      return "Reading the agreement. It comes to you once they sign.";
    case "verification":
      return "Waiting for you to countersign their agreement.";
    case "email":
      return row.emailRequestedAt ? "Waiting for you to create their mailbox." : "About to ask for their company email.";
    case "complete":
      return "Onboarded.";
  }
}

/** Steps finished, out of six. */
export function stagesDone(stage: Stage): number {
  return STAGE_ORDER.indexOf(stage);
}

/** Everyone else using this person's invite address or mailbox. Allowed: shown so nobody is surprised. */
export function sharingEmail(id: string, emails: (string | null | undefined)[], rows: PersonRow[]): PersonRow[] {
  const wanted = new Set(emails.filter(Boolean).map((e) => e!.trim().toLowerCase()));
  return rows.filter(
    (row) => row.id !== id && [row.invitedEmail, row.mailbox].some((e) => e && wanted.has(e.trim().toLowerCase())),
  );
}
