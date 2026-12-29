import type { Contract } from "./contract";
import type { OffboardingState } from "./offboarding";
import type {
  AgreementPlan,
  Candidate,
  CertificateKind,
  CertificateWindow,
  Company,
  Stage,
  TrackDefinition,
} from "./types";

/**
 * What the founders' console receives about a person. Types only, so both the
 * API (admin-view.server.ts) and the browser can use them.
 */

/** One line of the People list. Never an identity number, never a password. */
export interface PersonRow {
  id: string;
  token: string;
  invitedName: string;
  invitedEmail: string;
  fullName: string | null;
  /** Their Workspace employee ID, e.g. FR-0042. */
  employeeId: string | null;
  role: TrackDefinition;
  startDate: string;
  endDate: string;
  termMonths: number;
  agreementKind: AgreementPlan["kind"];
  agreementReady: boolean;
  /** Changes to the agreement the intern asked for and nobody has answered. */
  openSuggestions: number;
  companies: Company[];
  removal: { leftOn: string; reason: string | null } | null;
  /** Added directly as an existing employee rather than invited. */
  existing: boolean;
  retention: { kind: "keep" | "erase"; until: string } | null;
  createdAt: string;
  stage: Stage;
  signedAt: string | null;
  contractVerifiedAt: string | null;
  emailRequestedAt: string | null;
  mailbox: string | null;
  /** Certificate and letters drafted and awaiting approval. */
  certificatesAwaiting: CertificateKind[];
  certificatesIssued: CertificateKind[];
  /** How many documents this person is to receive: all three, unless a founder declined one. */
  certificatesPlanned: number;
  /** Where they are in leaving (lib/onboarding/offboarding.ts). */
  offboarding: OffboardingState["status"];
  offboardedAt: string | null;
}

/** One person's full record. Sealed passwords never leave the server. */
export interface AdminCandidate extends Omit<Candidate, "mailbox" | "companies" | "workspace" | "crm"> {
  /** Their Sales CRM login: sales people only. */
  crm: {
    loginId: string;
    crmRole: string | null;
    provisionedAt: string;
    viewedAt: string | null;
    collected: boolean;
    offboarded: { at: string; cause: "term-ended" | "removed" | "left-sales" } | null;
  } | null;
  /** In sales (or given access by a founder), so they should have a CRM login. */
  wantsCrm: boolean;
  /** Where people sign in to the CRM. Null while the connection is off. */
  crmLoginUrl: string | null;
  stage: Stage;
  /** Resolved by the API: records predating the choice come back as both. */
  companies: Company[];
  aadhaarFormatted: string | null;
  contract: Contract | null;
  mailbox: {
    address: string;
    provisionedAt: string;
    viewedAt: string | null;
    collected: boolean;
  } | null;
  retention: { kind: "keep" | "erase"; until: string } | null;
  certificateWindow: CertificateWindow;
  offboardingState: OffboardingState;
  /** Path of the offboarding link, once it can be sent. */
  offboardingLink: string | null;
  /** Their Focus Realm Workspace login. */
  workspace: {
    loginId: string;
    provisionedAt: string;
    viewedAt: string | null;
    /** False while a temporary password is waiting to be collected. */
    collected: boolean;
    /** Set once the Workspace made them a former employee. */
    offboarded: { at: string; cause: "term-ended" | "removed" } | null;
  } | null;
  /** Their last day, and whether it is over (in Indian time). */
  lastDay: string;
  lastDayOver: boolean;
  /** Where people sign in to the Workspace. Null while the connection is off. */
  workspaceLoginUrl: string | null;
}
