import type { AdminCandidate, PersonRow } from "./admin-view";
import {
  CERTIFICATE_KINDS,
  activeCertificate,
  certificateWindow,
  certificatesAwaitingApproval,
  plannedCertificates,
} from "./certificates";
import { buildContract, formatAadhaar } from "./contract";
import { crmLoginUrl, wantsCrm } from "./crm.server";
import { lastDayOf, offboardingLinkAvailable, offboardingState } from "./offboarding";
import { maskAadhaar, offboardingCode } from "./security.server";
import { agreementReady, companiesOf, currentStage, endDateOf, retentionOf } from "./stage";
import { DEFAULT_TERM_MONTHS, aadhaarLast4Of, trackOf, type Candidate } from "./types";
import { lastDayOver, workspaceLoginUrl } from "./workspace.server";

/**
 * Turns a stored record into what the founders' console may see. SERVER ONLY.
 * Every console route answers through these two, so a sealed password can only
 * ever leave through its one-time reveal.
 */

/** A line for the People list. No identity numbers and no passwords. */
export function personRow(c: Candidate): PersonRow {
  return {
    id: c.id,
    token: c.token,
    invitedName: c.invitedName,
    invitedEmail: c.invitedEmail,
    fullName: c.details?.fullName ?? null,
    employeeId: c.workspace?.loginId ?? null,
    role: trackOf(c),
    startDate: c.startDate,
    endDate: endDateOf(c),
    termMonths: c.termMonths ?? DEFAULT_TERM_MONTHS,
    agreementKind: c.agreement?.kind ?? "standard",
    agreementReady: agreementReady(c),
    openSuggestions: (c.contractSuggestions ?? []).filter((s) => s.status === "open").length,
    companies: companiesOf(c),
    removal: c.removal ? { leftOn: c.removal.leftOn, reason: c.removal.reason ?? null } : null,
    existing: Boolean(c.existing),
    retention: retentionOf(c),
    createdAt: c.createdAt,
    stage: currentStage(c),
    signedAt: c.signature?.signedAt ?? null,
    contractVerifiedAt: c.contractVerifiedAt ?? null,
    emailRequestedAt: c.emailRequestedAt ?? null,
    mailbox: c.mailbox?.address ?? null,
    certificatesAwaiting: certificatesAwaitingApproval(c),
    certificatesIssued: CERTIFICATE_KINDS.filter((kind) => activeCertificate(c, kind)),
    certificatesPlanned: plannedCertificates(c).length,
    offboarding: offboardingState(c).status,
    offboardedAt: c.offboarding?.submittedAt ?? null,
  };
}

/** The full record, including the Aadhaar number on records old enough to hold one. */
export function adminRecord(candidate: Candidate): AdminCandidate {
  const { mailbox, workspace, crm, ...rest } = candidate;
  const offboarding = offboardingState(candidate);

  return {
    ...rest,
    certificateWindow: certificateWindow(candidate),
    offboardingState: offboarding,
    // Shown from two days before the last day, ready to send.
    offboardingLink: offboardingLinkAvailable(offboarding)
      ? `/hr/offboarding/${offboardingCode(candidate.id)}`
      : null,
    stage: currentStage(candidate),
    companies: companiesOf(candidate),
    retention: retentionOf(candidate),
    // In full only on records from before the portal stopped collecting it.
    aadhaarFormatted: candidate.details
      ? candidate.details.aadhaarNumber
        ? formatAadhaar(candidate.details.aadhaarNumber)
        : maskAadhaar(aadhaarLast4Of(candidate.details))
      : null,
    contract: buildContract(candidate),
    // The sealed password is never returned: it is the candidate's to view.
    mailbox: mailbox
      ? {
          address: mailbox.address,
          provisionedAt: mailbox.provisionedAt,
          viewedAt: mailbox.viewedAt ?? null,
          collected: !mailbox.sealedPassword,
        }
      : null,
    // Nor is the sealed Workspace password: it comes only from the one-time reveal.
    workspace: workspace
      ? {
          loginId: workspace.loginId,
          provisionedAt: workspace.provisionedAt,
          viewedAt: workspace.viewedAt ?? null,
          collected: !workspace.sealedPassword,
          offboarded: workspace.offboarded ?? null,
        }
      : null,
    // The Sales CRM, for sales people. Never the sealed password.
    crm: crm
      ? {
          loginId: crm.loginId,
          crmRole: crm.crmRole ?? null,
          provisionedAt: crm.provisionedAt,
          viewedAt: crm.viewedAt ?? null,
          collected: !crm.sealedPassword,
          offboarded: crm.offboarded ?? null,
        }
      : null,
    wantsCrm: wantsCrm(candidate),
    crmLoginUrl: crmLoginUrl(),
    // After this, the daily sweep makes them a former employee in the Workspace.
    lastDayOver: lastDayOver(candidate),
    lastDay: lastDayOf(candidate),
    // Null while the Workspace connection is switched off.
    workspaceLoginUrl: workspaceLoginUrl(),
  };
}
