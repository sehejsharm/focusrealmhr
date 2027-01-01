import { clientIp, error, isAdmin, json } from "@/lib/onboarding/api.server";
import { getCandidate, updateCandidate } from "@/lib/onboarding/store.server";
import { adminRecord, personRow } from "@/lib/onboarding/admin-view.server";
import { currentStage, retentionOf } from "@/lib/onboarding/stage";
import { formatLongDate } from "@/lib/onboarding/contract";
import { generatePassword, seal } from "@/lib/onboarding/security.server";
import { DEFAULT_TERM_MONTHS, MAX_TERM_MONTHS, MIN_TERM_MONTHS, type Candidate, type CertificateKind } from "@/lib/onboarding/types";
import {
  CERTIFICATE_LABEL,
  activeCertificate,
  certificateWindow,
  draftCertificate,
  isCertificateKind,
  isDeclined,
} from "@/lib/onboarding/certificates";
import { resetWorkspacePassword } from "@/lib/onboarding/workspace-sync.server";
import { resetCrmPassword } from "@/lib/onboarding/crm-sync.server";
import {
  claimCrmPassword,
  crmConfigured,
  crmLoginUrl,
  describeCrmFailure,
  offboardFromCrm,
  recordCrmLogin,
  refreshCrmAccount,
  restoreInCrm,
} from "@/lib/onboarding/crm.server";
import {
  claimWorkspacePassword,
  describeWorkspaceFailure,
  lastDayOver,
  offboardFromWorkspace,
  recordWorkspaceLogin,
  restoreInWorkspace,
  refreshWorkspaceAccount,
  workspaceConfigured,
  workspaceLoginUrl,
} from "@/lib/onboarding/workspace.server";
import { randomBytes } from "node:crypto";
import { applyAgreementChange } from "@/lib/onboarding/agreement-change";


/** `FR-IC-2026-7K3QX9` — completion; `FR-LR-…` — recommendation letter. */
const SERIAL_PREFIX: Record<CertificateKind, string> = {
  completion: "IC",
  "completion-letter": "CL",
  "offer-letter": "OL",
  recommendation: "LR",
};

function newSerial(kind: CertificateKind): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const code = Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
  return `FR-${SERIAL_PREFIX[kind]}-${new Date().getUTCFullYear()}-${code}`;
}

/** Full record, including the Aadhaar number. Admin session required. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) return error("Not authorised.", 401);

  const { id } = await params;
  const candidate = await getCandidate(id);
  if (!candidate) return error("Not found.", 404);

  return json({ record: adminRecord(candidate), row: personRow(candidate) });
}

/**
 * Everything a founder can do to one record. The answer to an action that
 * worked carries the record as it now stands, so the console shows the result
 * without asking for it again.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const response = await act(request, context);
  if (!response.ok) return response;

  const data = (await response.json()) as Record<string, unknown>;
  const { id } = await context.params;
  // The action is done and saved; failing to read it back must not say otherwise.
  const fresh = await getCandidate(id).catch(() => null);
  return json(fresh ? { ...data, record: adminRecord(fresh), row: personRow(fresh) } : data);
}

async function act(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!(await isAdmin())) return error("Not authorised.", 401);

  const { id } = await params;
  const candidate = await getCandidate(id);
  if (!candidate) return error("Not found.", 404);

  const body = (await request.json().catch(() => null)) as {
    action?: string;
    note?: string;
    address?: string;
    password?: string;
    typedName?: string;
    designation?: string;
    leftOn?: string;
    reason?: string;
    kind?: string;
    highlights?: string;
    contactEmail?: string;
    contactPhone?: string;
    clauses?: { heading?: unknown; body?: unknown }[];
    recitals?: unknown[];
    startDate?: string;
    termMonths?: number;
    endDate?: string | null;
    suggestionId?: string;
    status?: string;
    reply?: string;
  } | null;

  // A removed intern's record is frozen: restore them before acting on it.
  // The offer letter is the exception: people ask for one after they have left.
  const offerLetter =
    body?.kind === "offer-letter" &&
    ["issue-certificate", "withdraw-certificate", "decline-certificate", "undo-decline"].includes(body.action ?? "");
  if (candidate.removal && body?.action !== "restore" && !offerLetter) {
    return error("This person has been removed. Restore them before making changes.", 409);
  }

  switch (body?.action) {
    /*
     * Removal ends the engagement without deleting anything. The record, the
     * signed agreement and the Aadhaar copy are all kept, because the privacy
     * notice commits to holding them for the term plus three years (or to
     * erasing them within 90 days if the internship never began) — deleting
     * here would break that. What changes is that the onboarding link stops
     * working and the intern leaves the active list.
     */
    case "remove": {
      const leftOn = body.leftOn;
      if (!leftOn || Number.isNaN(Date.parse(leftOn))) {
        return error("Enter the date they left.");
      }
      if (new Date(leftOn).getTime() > Date.now() + 24 * 3600_000) {
        return error("The date they left cannot be in the future.");
      }
      const reason = body.reason?.trim() || undefined;
      if (reason && reason.length > 500) return error("Keep the reason under 500 characters.");

      const now = new Date().toISOString();
      const updated = await updateCandidate(id, (c) => ({
        ...c,
        removal: { at: now, leftOn: new Date(leftOn).toISOString(), reason, ip: clientIp(request) },
        // The store keys token lookups off this, which is what shuts the link.
        archivedAt: now,
      }));
      // Locks them out of the Workspace too, and signs them out everywhere. If
      // the Workspace is down, the daily sweep keeps trying until it is done.
      if (updated) await offboardFromWorkspace(updated, "removed", reason).catch(console.error);
      // And out of the Sales CRM, if they have a login there.
      if (updated) await offboardFromCrm(updated, "removed", reason).catch(console.error);
      return json({ ok: true, retention: updated ? retentionOf(updated) : null });
    }

    case "restore": {
      if (!candidate.removal) return error("This person is not removed.", 409);

      const restored = await updateCandidate(id, (c) => ({ ...c, removal: undefined, archivedAt: undefined }));
      // Someone whose last day is already over stays a former employee there.
      if (restored && !lastDayOver(restored)) {
        await restoreInWorkspace(restored).catch(console.error);
        await restoreInCrm(restored).catch(console.error);
      }
      return json({ ok: true });
    }

    // Focus Realm's side of the agreement. Countersigning is also what marks it
    // verified — a countersigned agreement is what "verified" means. Records
    // verified before countersigning existed can still be signed here, which
    // fills in their company block without disturbing their stage.
    case "countersign": {
      if (!candidate.signature) return error("The intern has not signed yet.", 409);
      if (candidate.companySignature) return error("This is already countersigned.", 409);

      const typedName = body.typedName?.trim();
      const designation = body.designation?.trim() || "Authorized Signatory";
      if (!typedName) return error("Type the signatory's full name.");

      // Only onto the signature the founder was looking at: it may have been
      // voided a moment ago by an edit, or countersigned by another founder.
      const signedAt = candidate.signature.signedAt;
      const now = new Date().toISOString();
      const updated = await updateCandidate(id, (c) =>
        c.companySignature || c.signature?.signedAt !== signedAt
          ? c
          : {
              ...c,
              companySignature: { typedName, designation, signedAt: now, ip: clientIp(request) },
              contractVerifiedAt: c.contractVerifiedAt ?? now,
              contractRejection: undefined,
            },
      );
      if (updated && updated.companySignature?.signedAt !== now) {
        return error("This agreement changed a moment ago. Refresh to see it before countersigning.", 409);
      }
      return json({ ok: true, stage: updated ? currentStage(updated) : null });
    }

    /*
     * A founder's own wording for this intern's agreement. Allowed before and
     * after signing. A signature only ever covers the text that was signed, so
     * changing a signed agreement voids that signature (kept, with the text it
     * covered, in supersededSignatures) and the intern signs the new version.
     */
    case "edit-contract":
    case "reset-contract": {
      const plan = candidate.agreement ?? { kind: "standard" as const };
      if (plan.kind === "bespoke") {
        return error("This intern signs an uploaded document. Upload a new version instead of editing the text.", 409);
      }

      let edits: Candidate["contractEdits"];
      if (body.action === "edit-contract") {
        const clauses = Array.isArray(body.clauses) ? body.clauses : null;
        const recitals = Array.isArray(body.recitals) ? body.recitals : null;
        if (!clauses || !recitals) return error("Send the clauses and recitals to save.");
        const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
        const cleanClauses = clauses
          .map((c: { heading?: unknown; body?: unknown }) => ({ heading: clean(c?.heading, 200), body: clean(c?.body, 8000) }))
          .filter((c: { heading: string; body: string }) => c.heading && c.body);
        const cleanRecitals = recitals.map((r: unknown) => clean(r, 4000)).filter(Boolean);
        if (cleanClauses.length === 0) return error("An agreement needs at least one clause.");
        if (cleanClauses.length > 60 || cleanRecitals.length > 20) return error("That agreement is too long.");
        edits = { clauses: cleanClauses, recitals: cleanRecitals, editedAt: new Date().toISOString() };
      }

      const reason = body.reason?.trim().slice(0, 500) || "The founders updated the agreement.";
      const updated = await updateCandidate(id, (c) => applyAgreementChange({ ...c, contractEdits: edits }, reason));
      return json({ ok: true, resigned: Boolean(candidate.signature), stage: updated ? currentStage(updated) : null });
    }

    /*
     * The start date and term. Both are written into the agreement, so on a
     * signed agreement this voids the signature and the intern signs again.
     */
    case "edit-dates": {
      const startDate = body.startDate;
      if (!startDate || Number.isNaN(Date.parse(startDate))) return error("Enter a valid start date.");
      const termMonths = body.termMonths ?? candidate.termMonths ?? DEFAULT_TERM_MONTHS;
      if (!Number.isInteger(termMonths) || termMonths < MIN_TERM_MONTHS || termMonths > MAX_TERM_MONTHS) {
        return error(`The term has to be a whole number of months between ${MIN_TERM_MONTHS} and ${MAX_TERM_MONTHS}.`);
      }
      // An exact end date, if given, overrides start + term; empty clears it.
      let endDate: string | undefined;
      if (body.endDate) {
        if (Number.isNaN(Date.parse(body.endDate))) return error("Enter a valid end date.");
        if (Date.parse(body.endDate) <= Date.parse(startDate)) return error("The end date has to be after the start date.");
        endDate = new Date(body.endDate).toISOString();
      }
      const reason = body.reason?.trim().slice(0, 500) || "The dates of the internship changed.";
      const updated = await updateCandidate(id, (c) =>
        applyAgreementChange({ ...c, startDate: new Date(startDate).toISOString(), termMonths, endDate }, reason),
      );
      // The Workspace and CRM carry the start date too.
      if (updated) {
        await refreshWorkspaceAccount(updated).catch(console.error);
        await refreshCrmAccount(updated).catch(console.error);
      }
      return json({ ok: true, resigned: Boolean(candidate.signature), stage: updated ? currentStage(updated) : null });
    }

    // The founders' answer to a change the intern asked for.
    case "resolve-suggestion": {
      const suggestionId = body.suggestionId;
      const status = body.status;
      if (status !== "accepted" && status !== "declined" && status !== "open") return error("Unknown answer.");
      if (!candidate.contractSuggestions?.some((x) => x.id === suggestionId)) return error("Suggestion not found.", 404);
      const reply = body.reply?.trim().slice(0, 2000) || undefined;
      await updateCandidate(id, (c) => ({
        ...c,
        contractSuggestions: (c.contractSuggestions ?? []).map((x) =>
          x.id === suggestionId
            ? { ...x, status, reply, resolvedAt: status === "open" ? undefined : new Date().toISOString() }
            : x,
        ),
      }));
      return json({ ok: true });
    }

    case "reject": {
      const note = body.note?.trim();
      if (!note) return error("Say what needs correcting.");
      if (!candidate.signature) return error("Nothing has been signed yet.", 409);
      if (candidate.companySignature) {
        return error("This agreement is countersigned and cannot be sent back.", 409);
      }

      const updated = await updateCandidate(id, (c) =>
        c.companySignature
          ? c
          : {
              ...c,
              signature: undefined,
              contractVerifiedAt: undefined,
              contractRejection: { note, at: new Date().toISOString() },
            },
      );
      if (updated?.companySignature) return error("Another founder countersigned this a moment ago.", 409);
      return json({ ok: true, stage: updated ? currentStage(updated) : null });
    }

    case "provision": {
      const address = body.address?.trim();
      if (!address) return error("Enter the mailbox address you created.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) return error("That is not a valid address.");
      if (!candidate.contractVerifiedAt) return error("Verify the agreement first.", 409);
      if (candidate.mailbox) return error("A mailbox is already recorded.", 409);

      // Either mirror the password set in SpaceMail, or hand back a generated
      // one for the operator to set there.
      const password = body.password?.trim() || generatePassword();

      const updated = await updateCandidate(id, (c) => ({
        ...c,
        mailbox: {
          address,
          provisionedAt: new Date().toISOString(),
          sealedPassword: seal(password),
        },
      }));

      // Their Workspace sign-in email becomes the new company mailbox.
      if (updated) await refreshWorkspaceAccount(updated).catch(console.error);
      if (updated) await refreshCrmAccount(updated).catch(console.error);

      return json({
        ok: true,
        address,
        // Shown once in the console so the operator can set it in SpaceMail.
        password,
        stage: updated ? currentStage(updated) : null,
      });
    }

    /*
     * Approves one end-of-internship document for this intern. Each document
     * is approved on its own, and only inside the last days of the term. The
     * founder's typed name is the signature; the full text is frozen here, so
     * the PDF can never drift from what was approved.
     */
    case "issue-certificate": {
      const kind = body.kind;
      if (!isCertificateKind(kind)) return error("Choose which document to approve.");

      // The offer letter is issued on request at any time, for any intern;
      // the end-of-internship documents wait for the last days of the term.
      const timing = kind === "offer-letter" ? ({ status: "open" } as const) : certificateWindow(candidate);
      if (timing.status === "not-eligible") return error(timing.reason, 409);
      if (timing.status === "not-yet") {
        return error(
          `This can be prepared from ${formatLongDate(new Date(timing.opensOn))}, in the last ten days of the term.`,
          409,
        );
      }
      if (activeCertificate(candidate, kind)) {
        return error(`The ${CERTIFICATE_LABEL[kind].toLowerCase()} is already issued. Withdraw it first to reissue.`, 409);
      }
      if (isDeclined(candidate, kind)) {
        return error(`This intern is marked as not receiving a ${CERTIFICATE_LABEL[kind].toLowerCase()}. Undo that first.`, 409);
      }

      const typedName = body.typedName?.trim();
      const designation = body.designation?.trim();
      if (!typedName) return error("Type the approving founder's full name.");
      if (!designation) return error("Enter the approving founder's designation.");
      if (typedName.length > 120 || designation.length > 120) return error("That name or designation is too long.");

      const highlights = kind === "recommendation" ? body.highlights?.trim() || undefined : undefined;
      if (highlights && highlights.length > 1200) {
        return error("Keep the founder's note under 1,200 characters.");
      }
      // Both letters print how to reach the signatory; the framed certificate does not.
      const isLetter = kind !== "completion";
      const contactEmail = isLetter ? body.contactEmail?.trim() || undefined : undefined;
      if (contactEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contactEmail)) {
        return error("That contact email is not valid.");
      }
      const contactPhone = isLetter ? body.contactPhone?.trim() || undefined : undefined;
      if (contactPhone && !/^\+?[0-9][0-9 ()-]{6,22}$/.test(contactPhone)) {
        return error("That contact phone number is not valid.");
      }

      const issuedAt = new Date().toISOString();
      const serial = newSerial(kind);

      const updated = await updateCandidate(id, (c) => {
        // Re-checked against fresh state, so two founders approving at once
        // cannot issue the same document twice.
        if (activeCertificate(c, kind)) return c;
        const text = draftCertificate(c, kind, {
          signatory: { name: typedName, designation, contactEmail, contactPhone },
          highlights,
          issuedOn: issuedAt,
          serial,
        });
        return {
          ...c,
          certificates: [
            ...(c.certificates ?? []),
            {
              kind,
              serial,
              issuedAt,
              approvedBy: { typedName, designation, ip: clientIp(request) },
              highlights,
              text,
            },
          ],
        };
      });

      const issued = updated ? activeCertificate(updated, kind) : null;
      if (!issued || issued.serial !== serial) {
        return error("Someone else issued this document a moment ago. Refresh to see it.", 409);
      }
      return json({ ok: true, serial });
    }

    // Takes an issued document back — a mistake in it, say. It stays on the
    // record as withdrawn and can be reissued; the intern can no longer download it.
    case "withdraw-certificate": {
      const kind = body.kind;
      if (!isCertificateKind(kind)) return error("Choose which document to withdraw.");
      const current = activeCertificate(candidate, kind);
      if (!current) return error("There is nothing issued to withdraw.", 409);

      const reason = body.reason?.trim();
      if (!reason) return error("Say why it is being withdrawn.");
      if (reason.length > 500) return error("Keep the reason under 500 characters.");

      await updateCandidate(id, (c) => ({
        ...c,
        certificates: (c.certificates ?? []).map((cert) =>
          cert.serial === current.serial && !cert.withdrawn
            ? { ...cert, withdrawn: { at: new Date().toISOString(), reason, ip: clientIp(request) } }
            : cert,
        ),
      }));
      return json({ ok: true });
    }

    // A founder's decision that this intern will not receive this document.
    // It then never appears on their offboarding page.
    case "decline-certificate": {
      const kind = body.kind;
      if (!isCertificateKind(kind)) return error("Choose which document.");
      if (activeCertificate(candidate, kind)) {
        return error("This document is already issued. Withdraw it first.", 409);
      }
      await updateCandidate(id, (c) => ({
        ...c,
        declinedCertificates: [...new Set([...(c.declinedCertificates ?? []), kind])],
      }));
      return json({ ok: true });
    }

    case "undo-decline": {
      const kind = body.kind;
      if (!isCertificateKind(kind)) return error("Choose which document.");
      await updateCandidate(id, (c) => ({
        ...c,
        declinedCertificates: (c.declinedCertificates ?? []).filter((k) => k !== kind),
      }));
      return json({ ok: true });
    }

    /*
     * The Workspace's temporary password, shown once — the mailbox rule. Whoever
     * opens it first sees it, a founder here or the candidate on their own page;
     * after that it is destroyed, and only a reset issues another.
     */
    case "reveal-workspace-password": {
      if (!candidate.workspace) return error("They do not have a Workspace login yet.", 409);

      const password = candidate.workspace.sealedPassword ? await claimWorkspacePassword(id) : null;
      return json({
        loginId: candidate.workspace.loginId,
        password,
        alreadyViewed: !password,
        loginUrl: workspaceLoginUrl(),
      });
    }

    // A fresh temporary password, and signed out of the Workspace everywhere.
    // The new one is sealed and revealed exactly like the first.
    // The Sales CRM's temporary password, shown once — the same rule.
    case "reveal-crm-password": {
      if (!candidate.crm) return error("They do not have a Sales CRM login.", 409);

      const password = candidate.crm.sealedPassword ? await claimCrmPassword(id) : null;
      return json({
        loginId: candidate.crm.loginId,
        password,
        alreadyViewed: !password,
        loginUrl: crmLoginUrl(),
      });
    }

    // A fresh CRM temporary password, and signed out of the CRM everywhere.
    case "reset-crm-password": {
      if (!candidate.crm) return error("They do not have a Sales CRM login.", 409);
      if (candidate.crm.offboarded) return error("Their Sales CRM login is switched off.", 409);
      if (!crmConfigured()) {
        return error("The Sales CRM is not connected. Set FOCUS_REALM_CRM_URL and FOCUS_REALM_CRM_SECRET first.", 409);
      }

      let login;
      try {
        login = await resetCrmPassword(id);
      } catch (cause) {
        console.error("CRM password reset failed", cause);
        return error(describeCrmFailure(cause).message, 502);
      }
      if (!login?.temporaryPassword) return error("The CRM did not issue a new password.", 502);

      const saved = await recordCrmLogin(id, login).catch((cause) => {
        console.error("Could not save the reset CRM password", cause);
        return null;
      });
      if (!saved) {
        return error("The CRM issued a new password, but it could not be saved here. Reset it again.", 500);
      }
      return json({ ok: true, loginId: login.loginId });
    }

    case "reset-workspace-password": {
      if (!candidate.workspace) return error("They do not have a Workspace login yet.", 409);
      if (!workspaceConfigured()) {
        return error(
          "The Workspace is not connected. Set FOCUS_REALM_WORKSPACE_URL and FOCUS_REALM_WORKSPACE_SECRET first.",
          409,
        );
      }

      let login;
      try {
        login = await resetWorkspacePassword(id);
      } catch (cause) {
        console.error("Workspace password reset failed", cause);
        return error(describeWorkspaceFailure(cause).message, 502);
      }
      if (!login?.temporaryPassword) return error("The Workspace did not issue a new password.", 502);

      const saved = await recordWorkspaceLogin(id, login).catch((cause) => {
        console.error("Could not save the reset Workspace password", cause);
        return null;
      });
      if (!saved) {
        return error("The Workspace issued a new password, but it could not be saved here. Reset it again.", 500);
      }
      return json({ ok: true, loginId: login.loginId });
    }

    default:
      return error("Unknown action.");
  }
}
