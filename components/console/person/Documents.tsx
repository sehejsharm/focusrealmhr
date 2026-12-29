"use client";

import { useState } from "react";
import { Award, Ban, Check, Download, FileText, LogOut, RotateCcw } from "lucide-react";
import { Field, Notice, formatDate, formatDateTime, inputClass } from "@/components/onboarding/ui";
import type { AdminCandidate } from "@/lib/onboarding/admin-view";
import {
  CERTIFICATE_KINDS,
  CERTIFICATE_LABEL,
  CERTIFICATE_WINDOW_DAYS,
  activeCertificate,
  documentNoun,
  draftCertificate,
  hasEarlierWording,
  isDeclined,
} from "@/lib/onboarding/certificates";
import { LETTERHEAD } from "@/lib/onboarding/letterhead";
import { EXIT_QUESTIONS, OFFBOARDING_LINK_DAYS_BEFORE_END } from "@/lib/onboarding/offboarding";
import type { Candidate, CertificateKind } from "@/lib/onboarding/types";
import { Badge, Button, Confirm, Dialog, DialogActions, LinkBox, Panel, PanelBody, PanelHeader, buttonClass, cn } from "../ui";
import CertificatePreview from "./CertificatePreview";
import type { TabProps } from "./PersonPage";

/** Leaving: the offboarding link, and the documents a founder approves. */
export default function Documents(props: TabProps) {
  const { record, name, frozen } = props;
  const [reviewing, setReviewing] = useState<CertificateKind | null>(null);
  const timing = record.certificateWindow;
  const withdrawn = (record.certificates ?? []).filter((c) => c.withdrawn);
  const issued = CERTIFICATE_KINDS.some((kind) => activeCertificate(record, kind));

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-5">
        <Panel>
          <PanelHeader
            icon={<Award aria-hidden />}
            title="At the end of their term"
            description={
              timing.status === "open" || issued
                ? `Nothing is issued until you approve it, one document at a time. ${name} downloads what you approve at the end of offboarding.`
                : timing.status === "not-yet"
                  ? `Drafts open on ${formatDate(timing.opensOn)}, ${CERTIFICATE_WINDOW_DAYS} days before the term ends. They show up on your overview then.`
                  : timing.reason
            }
          />
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {CERTIFICATE_KINDS.map((kind) => (
              <DocumentRow
                key={kind}
                {...props}
                kind={kind}
                canIssue={timing.status === "open" && !frozen}
                onReview={() => setReviewing(kind)}
              />
            ))}
          </ul>
        </Panel>

        {/* At any time, for anyone past or present, once a founder approves it. */}
        <Panel>
          <PanelHeader
            icon={<FileText aria-hidden />}
            title="On request"
            description="Only when someone asks for it. They can download it from their own page once you approve it."
          />
          <ul className="mt-3 divide-y divide-line border-t border-line">
            <DocumentRow {...props} frozen={false} kind="offer-letter" canIssue onReview={() => setReviewing("offer-letter")} />
          </ul>
        </Panel>

        {withdrawn.length > 0 && (
          <Panel>
            <PanelHeader title="Withdrawn" />
            <PanelBody>
              <ul className="space-y-2 text-[13px] leading-relaxed text-fg-muted">
                {withdrawn.map((cert) => (
                  <li key={cert.serial}>
                    {CERTIFICATE_LABEL[cert.kind]} {cert.serial}, issued {formatDate(cert.issuedAt)} by{" "}
                    {cert.approvedBy.typedName}, withdrawn {formatDate(cert.withdrawn!.at)}: {cert.withdrawn!.reason}
                  </li>
                ))}
              </ul>
            </PanelBody>
          </Panel>
        )}
      </div>

      <Offboarding record={record} name={name} />

      {[...CERTIFICATE_KINDS, "offer-letter" as const].map((kind) => (
        <ReviewDialog
          key={kind}
          {...props}
          kind={kind}
          open={reviewing === kind}
          onOpenChange={(open) => setReviewing(open ? kind : null)}
        />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Offboarding                                                                */
/* -------------------------------------------------------------------------- */

function Offboarding({ record, name }: { record: AdminCandidate; name: string }) {
  const state = record.offboardingState;
  const { offboarding: submission } = record;
  const link = record.offboardingLink && `${window.location.origin}${record.offboardingLink}`;
  const opensOn = "opensAt" in state ? formatDate(state.opensAt) : "";

  const copy = {
    "not-eligible": { badge: null, text: state.status === "not-eligible" ? state.reason : "" },
    "not-yet": {
      badge: null,
      text:
        state.status === "not-yet"
          ? `Their link appears here on ${formatDate(state.linkFrom)}, ${OFFBOARDING_LINK_DAYS_BEFORE_END} days before the last day, and opens for them on ${opensOn}.`
          : "",
    },
    "link-ready": {
      badge: <Badge tone="warning">Ready to send</Badge>,
      text: `Send it now. It opens for ${name} on ${opensOn}, the day after their last day. Before that it just says when to come back.`,
    },
    open: { badge: <Badge tone="brand">Open</Badge>, text: `${name} can offboard now. They have not answered the exit questions yet.` },
    done: {
      badge: <Badge tone="success">Done</Badge>,
      text: submission ? `Offboarded ${formatDateTime(submission.submittedAt)}.` : "",
    },
  }[state.status];

  return (
    <Panel>
      <PanelHeader icon={<LogOut aria-hidden />} title="Offboarding" description={copy.text} action={copy.badge} />
      <PanelBody className="space-y-4">
        {link && <LinkBox link={link} />}
        {submission ? (
          <>
            {link && (
              <p className="text-xs leading-relaxed text-fg-muted">
                Their link keeps working, so they can download their documents again, including any you approve from here
                on.
              </p>
            )}
            <dl className="space-y-4 border-t border-line pt-4">
              {EXIT_QUESTIONS.map((question) => {
                const answer = submission.answers[question.id];
                return (
                  <div key={question.id}>
                    <dt className="text-xs text-fg-subtle">{question.label}</dt>
                    <dd className="mt-1 text-[13.5px] leading-relaxed break-words whitespace-pre-line text-fg">
                      {answer ? (question.kind === "scale" ? `${answer} / 5` : answer) : "No answer"}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-fg-muted">
            A few exit questions, then the documents you approved, ready to download.
          </p>
        )}
      </PanelBody>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Documents                                                                  */
/* -------------------------------------------------------------------------- */

function DocumentRow({
  record,
  name,
  frozen,
  act,
  kind,
  canIssue,
  onReview,
}: TabProps & { kind: CertificateKind; canIssue: boolean; onReview: () => void }) {
  const [busy, setBusy] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [reason, setReason] = useState("");
  const issued = activeCertificate(record, kind);
  const declined = isDeclined(record, kind);
  const isOffer = kind === "offer-letter";
  const noun = documentNoun(kind);

  async function change(payload: Record<string, unknown>, done: string) {
    setBusy(true);
    await act({ ...payload, kind }, done);
    setBusy(false);
  }

  return (
    <li className="px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-fg">
            {CERTIFICATE_LABEL[kind]}
            {issued ? (
              <Badge tone="success">Issued</Badge>
            ) : declined ? (
              <Badge>Not issuing</Badge>
            ) : (
              canIssue && !isOffer && <Badge tone="warning">Waiting for you</Badge>
            )}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">
            {issued
              ? `${issued.serial}. Approved by ${issued.approvedBy.typedName}, ${issued.approvedBy.designation}, ${formatDateTime(issued.issuedAt)}.`
              : declined
                ? `${name} will not see this document at offboarding.`
                : canIssue
                  ? isOffer
                    ? "Not issued. Approve it if they ask for one."
                    : "Drafted from their record, ready for you to read."
                  : "Not issued."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {issued ? (
            <>
              <a
                href={`/api/onboarding/admin/candidates/${record.id}/certificates/${kind}/pdf`}
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                <Download aria-hidden /> PDF
              </a>
              {!frozen && (
                <Button variant="ghost" size="sm" onClick={() => setWithdrawing(true)}>
                  Withdraw
                </Button>
              )}
            </>
          ) : declined ? (
            !frozen && (
              <Button variant="secondary" size="sm" loading={busy} onClick={() => change({ action: "undo-decline" }, "Undone.")}>
                <RotateCcw aria-hidden /> Undo
              </Button>
            )
          ) : (
            canIssue && (
              <>
                <Button size="sm" variant={isOffer ? "secondary" : "primary"} disabled={busy} onClick={onReview}>
                  Review and approve
                </Button>
                {!isOffer && (
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={busy}
                    onClick={() => change({ action: "decline-certificate" }, `Marked as not issuing the ${noun}.`)}
                  >
                    <Ban aria-hidden /> Not issuing
                  </Button>
                )}
              </>
            )
          )}
        </div>
      </div>

      {issued && kind !== "completion" && hasEarlierWording(issued.text) && (
        <div className="mt-3">
          <Notice tone="warn">
            Issued with the earlier wording. It prints on the letterhead, but its text is what was approved then. To use
            the current formal wording, withdraw it and approve it again.
          </Notice>
        </div>
      )}

      <Confirm
        open={withdrawing}
        onOpenChange={setWithdrawing}
        title={`Withdraw the ${noun}?`}
        confirm={`Withdraw ${noun}`}
        danger
        onConfirm={async () => {
          const done = await act({ action: "withdraw-certificate", kind, reason: reason.trim() }, "Withdrawn.");
          if (done) setReason("");
          return Boolean(done);
        }}
      >
        <p>They can no longer download it. You can issue a corrected one.</p>
        <Field label="Why is it being withdrawn?" hint="Kept on the record.">
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={inputClass} />
        </Field>
      </Confirm>
    </li>
  );
}

/** The document exactly as it would be issued, beside what a founder fills in to approve it. */
function ReviewDialog({
  record,
  name,
  act,
  kind,
  open,
  onOpenChange,
}: TabProps & { kind: CertificateKind; open: boolean; onOpenChange: (open: boolean) => void }) {
  const isLetter = kind !== "completion";
  const noun = documentNoun(kind);
  const [typedName, setTypedName] = useState("");
  const [designation, setDesignation] = useState("Co-Founder");
  const [highlights, setHighlights] = useState("");
  const [contactEmail, setContactEmail] = useState<string>(LETTERHEAD.email);
  const [contactPhone, setContactPhone] = useState<string>(LETTERHEAD.phone);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);

  // The live draft, exactly as it would be frozen if approved now.
  const preview =
    open &&
    draftCertificate(record as unknown as Candidate, kind, {
      signatory: {
        name: typedName.trim() || "Founder's name",
        designation: designation.trim() || "Designation",
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
      },
      highlights,
      issuedOn: new Date().toISOString(),
      serial: "(assigned on approval)",
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      size="xl"
      title={`${name}'s ${noun}`}
      description="An A4 PDF with a security watermark. This is exactly what will be printed."
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          const done = await act(
            {
              action: "issue-certificate",
              kind,
              typedName: typedName.trim(),
              designation: designation.trim(),
              highlights: kind === "recommendation" ? highlights.trim() || undefined : undefined,
              contactEmail: isLetter ? contactEmail.trim() || undefined : undefined,
              contactPhone: isLetter ? contactPhone.trim() || undefined : undefined,
            },
            `The ${noun} is issued.`,
          );
          setBusy(false);
          if (done) {
            setApproved(false);
            onOpenChange(false);
          }
        }}
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="max-h-[42dvh] overflow-y-auto rounded-xl border border-line lg:max-h-[62dvh]">
            {preview && <CertificatePreview text={preview} />}
          </div>
          <div className="space-y-4">
            {kind === "recommendation" && (
              <Field
                label="A few words of your own (optional)"
                hint="Something specific they did well. It is what makes a recommendation worth reading, and prints as its own paragraph."
              >
                <textarea
                  value={highlights}
                  onChange={(e) => setHighlights(e.target.value)}
                  rows={4}
                  maxLength={1200}
                  className={cn(inputClass, "resize-y")}
                />
              </Field>
            )}
            <Field label="Approving founder's full name" hint="Printed as the signature.">
              <input required value={typedName} onChange={(e) => setTypedName(e.target.value)} className={inputClass} autoComplete="off" />
            </Field>
            <Field label="Designation">
              <input required value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputClass} />
            </Field>
            {isLetter && (
              <>
                <Field label="Phone for verification" hint="Printed so background checks can reach the signing founder.">
                  <input type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className={inputClass} />
                </Field>
                <Field label="Email for verification">
                  <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={inputClass} />
                </Field>
              </>
            )}
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface-sunken p-3.5 text-[13.5px] leading-snug">
              <input
                type="checkbox"
                checked={approved}
                onChange={(e) => setApproved(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]"
              />
              <span>
                I have read this {noun} and approve issuing it to {name} on behalf of Focus Realm.
              </span>
            </label>
          </div>
        </div>
        <DialogActions>
          <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!typedName.trim() || !designation.trim() || !approved}>
            <Check aria-hidden /> Approve and issue
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
