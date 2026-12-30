"use client";

import { useState, type ReactNode } from "react";
import {
  Check,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FileWarning,
  History,
  MessageSquareText,
  PenLine,
  Plus,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/components/onboarding/AdminGate";
import ContractDocument from "@/components/onboarding/ContractDocument";
import { Field, Notice, formatDate, formatDateTime, inputClass } from "@/components/onboarding/ui";
import type { AdminCandidate } from "@/lib/onboarding/admin-view";
import { DEFAULT_TERM_MONTHS, type ContractSuggestion } from "@/lib/onboarding/types";
import { readJson, useConsole } from "../data";
import { Badge, Button, Confirm, Dialog, DialogActions, EmptyState, Fact, Panel, PanelBody, PanelHeader, cn } from "../ui";
import { OpenLink, type TabProps } from "./PersonPage";

/**
 * Everything about one intern's agreement. The document itself on the left,
 * what a founder can do about it on the right. Before signing, changes simply
 * show in the intern's portal. After signing, saving voids the signature (kept
 * in the record with the exact text it covered) and the intern signs the new
 * version: a signature never covers words it did not see.
 */
export default function Agreement(props: TabProps & { onEditDates: () => void }) {
  const { record, name, frozen, onEditDates } = props;
  const [editing, setEditing] = useState(false);
  const plan = record.agreement ?? { kind: "standard" as const };
  const uploaded = plan.kind === "bespoke" ? plan.document : undefined;
  const missing = plan.kind === "bespoke" && !uploaded;
  // They sign the uploaded file, so the standard agreement must never be shown as theirs.
  const contract = plan.kind === "bespoke" ? null : record.contract;
  const months = record.termMonths ?? DEFAULT_TERM_MONTHS;

  const document = editing ? (
    <Wording {...props} onClose={() => setEditing(false)} />
  ) : contract ? (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <p className="mr-auto text-[13px] text-fg-muted">
          {record.contractEdits ? "Edited for this intern" : "The standard agreement"}
        </p>
        {!frozen && (
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
            <PenLine aria-hidden /> Edit wording
          </Button>
        )}
        {!frozen && record.contractEdits && <BackToStandard {...props} />}
      </div>
      <div className="max-h-[75dvh] overflow-y-auto bg-surface-sunken p-2 sm:p-4">
        <ContractDocument
          contract={contract}
          signature={record.signature}
          companySignature={record.companySignature}
        />
      </div>
    </Panel>
  ) : uploaded ? (
    <UploadedDocument {...props} originalName={uploaded.originalName} />
  ) : missing ? (
    <Panel>
      <EmptyState
        icon={<FileWarning aria-hidden />}
        title="No agreement yet"
        description="This role has its own agreement. Upload it, or the job description it is drawn from, before they finish the assessments."
      />
    </Panel>
  ) : (
    <Panel>
      <EmptyState
        icon={<FileText aria-hidden />}
        title="Ready, waiting for their details"
        description="The standard agreement is written with their name and address once they fill in the first step. You can read and edit it here then."
      />
    </Panel>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      {/* First on a phone: what there is to do comes before the long document. */}
      <div className="min-w-0 space-y-5 xl:order-2">
        <Status {...props} missing={missing} />
        {(record.contractSuggestions?.length ?? 0) > 0 && <Suggestions {...props} />}
        {record.contractEdits?.importedFrom && <Imported from={record.contractEdits.importedFrom} />}

        <Panel>
          <PanelHeader
            title="Dates"
            action={
              !frozen && (
                <Button variant="ghost" size="sm" className="-my-1 -mr-2" onClick={onEditDates}>
                  Change
                </Button>
              )
            }
          />
          <PanelBody>
            <dl className="grid grid-cols-3 gap-3">
              <Fact label="Starts">{formatDate(record.startDate)}</Fact>
              <Fact label="Term">
                {months} {months === 1 ? "month" : "months"}
              </Fact>
              <Fact label="Ends">{formatDate(record.lastDay)}</Fact>
            </dl>
          </PanelBody>
        </Panel>

        {!frozen && (
          <UploadPanel key={`${uploaded?.storedAs ?? ""}${record.contractEdits?.editedAt ?? ""}`} record={record} name={name} first={missing} />
        )}
        {(record.supersededSignatures?.length ?? 0) > 0 && <Earlier record={record} />}
      </div>
      <div className="min-w-0 xl:order-1">{document}</div>
    </div>
  );
}

/** Said before anything that would set a signature aside. */
export function SignedWarning({ record }: { record: AdminCandidate }) {
  if (!record.signature) return null;
  return (
    <Notice tone="warn">
      {record.signature.typedName} has signed this agreement{record.companySignature ? " and it is countersigned" : ""}.
      Saving a change voids {record.companySignature ? "those signatures" : "that signature"}. The record keeps the exact
      text it covered, and they are asked to sign the new version.
    </Notice>
  );
}

/* -------------------------------------------------------------------------- */
/* Where it stands, and countersigning                                        */
/* -------------------------------------------------------------------------- */

function Status({ record, name, frozen, act, missing }: TabProps & { missing: boolean }) {
  const { signature, companySignature } = record;
  const pdf = record.contract && signature && record.agreement?.kind !== "bespoke" && (
    <OpenLink download href={`/api/onboarding/admin/candidates/${record.id}/contract/pdf`}>
      <Download aria-hidden /> Download PDF
    </OpenLink>
  );

  if (!signature) {
    return (
      <Panel>
        <PanelHeader
          icon={missing ? <FileWarning aria-hidden /> : <FileCheck2 aria-hidden />}
          title={missing ? "They cannot sign yet" : "Ready for them to sign"}
          description={
            missing
              ? "Upload their agreement below and they can sign it."
              : record.contractEdits
                ? "Their own wording, in the standard agreement's format."
                : record.agreement?.kind === "bespoke"
                  ? "They sign the document you uploaded."
                  : "Every clause matches the Founder's Office agreement. Only the role title, the duties and the term differ."
          }
        />
        <div className="h-5" />
      </Panel>
    );
  }

  return (
    <Panel className={cn(!companySignature && !frozen && "border-brand/30")}>
      <PanelHeader
        icon={<FileCheck2 aria-hidden />}
        title={companySignature ? "Signed by both sides" : "Signed by them, waiting for you"}
        description={`${signature.typedName} signed on ${formatDateTime(signature.signedAt)}${signature.ip ? ` from ${signature.ip}` : ""}.`}
      />
      <PanelBody className="space-y-4">
        {companySignature ? (
          <p className="text-[13px] leading-relaxed text-fg-muted">
            Countersigned by {companySignature.typedName}, {companySignature.designation}, on{" "}
            {formatDateTime(companySignature.signedAt)}. Fully executed.
          </p>
        ) : (
          !frozen && <Countersign record={record} name={name} act={act} />
        )}
        {pdf}
      </PanelBody>
    </Panel>
  );
}

function Countersign({ record, name, act }: Pick<TabProps, "record" | "name" | "act">) {
  const [typedName, setTypedName] = useState("");
  const [designation, setDesignation] = useState("Authorized Signatory");
  const [busy, setBusy] = useState(false);
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState("");
  const verified = Boolean(record.contractVerifiedAt);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        await act(
          { action: "countersign", typedName: typedName.trim(), designation: designation.trim() },
          "Countersigned. The agreement is fully executed.",
        );
        setBusy(false);
      }}
    >
      {verified && (
        <Notice tone="warn">
          Verified earlier, before countersigning existed. Signing completes the company side and does not disturb
          anything the intern has already done.
        </Notice>
      )}
      <Field label="Signatory's full name">
        <input
          required
          value={typedName}
          onChange={(e) => setTypedName(e.target.value)}
          placeholder="Whoever signs for Focus Realm"
          className={inputClass}
          autoComplete="off"
        />
      </Field>
      <Field label="Designation">
        <input required value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputClass} />
      </Field>
      <p className="text-xs leading-relaxed text-fg-muted">
        Typing the name is the company&apos;s electronic signature. It is recorded with the time and IP address, and
        cannot be undone.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={!typedName.trim() || !designation.trim()}>
          <Check aria-hidden /> Countersign for Focus Realm
        </Button>
        {!verified && (
          <Button variant="ghost" onClick={() => setReturning(true)}>
            <Undo2 aria-hidden /> Send back
          </Button>
        )}
      </div>

      <Dialog
        open={returning}
        onOpenChange={setReturning}
        title="Send it back for correction"
        description={`${name} sees your note, and signs again after fixing it.`}
      >
        <Field label="What needs correcting?">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} className={cn(inputClass, "resize-y")} />
        </Field>
        <DialogActions>
          <Button variant="ghost" onClick={() => setReturning(false)}>
            Cancel
          </Button>
          <SendBack
            disabled={!note.trim()}
            onSend={async () => {
              if (await act({ action: "reject", note: note.trim() }, "Sent back to them.")) setReturning(false);
            }}
          />
        </DialogActions>
      </Dialog>
    </form>
  );
}

function SendBack({ disabled, onSend }: { disabled: boolean; onSend: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="danger"
      loading={busy}
      disabled={disabled}
      onClick={async () => {
        setBusy(true);
        await onSend();
        setBusy(false);
      }}
    >
      Send back
    </Button>
  );
}

/* -------------------------------------------------------------------------- */
/* What the intern asked for                                                  */
/* -------------------------------------------------------------------------- */

function Suggestions({ record, name, frozen, act }: TabProps) {
  const all = record.contractSuggestions ?? [];
  const open = all.filter((s) => s.status === "open").length;
  return (
    <Panel className={cn(open > 0 && !frozen && "border-brand/30")}>
      <PanelHeader
        icon={<MessageSquareText aria-hidden />}
        title={`Changes ${name} asked for`}
        description={
          open > 0
            ? `${open} waiting for your answer. Accepting records it; change the wording too, so they sign the new text.`
            : "All answered."
        }
      />
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {all.map((suggestion) => (
          <Suggestion key={suggestion.id} suggestion={suggestion} frozen={frozen} act={act} />
        ))}
      </ul>
    </Panel>
  );
}

const ANSWER = {
  open: { label: "Waiting", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "neutral" },
} as const;

function Suggestion({ suggestion, frozen, act }: { suggestion: ContractSuggestion } & Pick<TabProps, "frozen" | "act">) {
  const [reply, setReply] = useState(suggestion.reply ?? "");
  const [busy, setBusy] = useState<"accepted" | "declined" | null>(null);
  const [changing, setChanging] = useState(false);
  const answering = !frozen && (suggestion.status === "open" || changing);
  const { label, tone } = ANSWER[suggestion.status];

  async function answer(status: "accepted" | "declined") {
    setBusy(status);
    const done = await act(
      { action: "resolve-suggestion", suggestionId: suggestion.id, status, reply },
      status === "accepted" ? "Accepted. They can see your answer." : "Declined. They can see your answer.",
    );
    setBusy(null);
    if (done) setChanging(false);
  }

  return (
    <li className="space-y-2.5 px-5 py-4 text-[13.5px]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs leading-relaxed text-fg-subtle">
          {suggestion.clause ?? "The whole agreement"}
          <br />
          {formatDateTime(suggestion.at)}
        </p>
        <Badge tone={tone}>{label}</Badge>
      </div>
      <p className="whitespace-pre-wrap text-fg">{suggestion.text}</p>
      {answering ? (
        <>
          <input
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            maxLength={2000}
            aria-label="Reply to the intern"
            placeholder="Reply (optional)"
            className={inputClass}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={busy === "accepted"} disabled={busy !== null} onClick={() => answer("accepted")}>
              <Check aria-hidden /> Accept
            </Button>
            <Button size="sm" variant="secondary" loading={busy === "declined"} disabled={busy !== null} onClick={() => answer("declined")}>
              <X aria-hidden /> Decline
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-end justify-between gap-3">
          <p className="min-w-0 text-[13px] text-fg-muted">{suggestion.reply && `You replied: ${suggestion.reply}`}</p>
          {!frozen && (
            <Button variant="ghost" size="sm" className="-mr-3" onClick={() => setChanging(true)}>
              Change answer
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Uploading                                                                  */
/* -------------------------------------------------------------------------- */

/** Uploads the agreement or job description for a role the template misses, or a revised one. */
function UploadPanel({ record, name, first }: { record: AdminCandidate; name: string; first: boolean }) {
  const { loadRecord } = useConsole();
  const [open, setOpen] = useState(first);
  const [file, setFile] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const body = new FormData();
    body.set("document", file);
    if (reason.trim()) body.set("reason", reason.trim());
    let response: Response;
    try {
      response = await adminFetch(`/api/onboarding/admin/candidates/${record.id}/agreement`, { method: "POST", body });
    } catch {
      setBusy(false);
      setMessage("Could not reach the server. Nothing was uploaded. Try again.");
      return;
    }
    const data = await readJson(response);
    if (!response.ok) {
      setBusy(false);
      if (response.status !== 401) setMessage(typeof data.error === "string" ? data.error : "Could not upload that.");
      return;
    }
    // Uploads are put into the standard agreement's format on arrival; say so plainly when one could not be.
    const [warning] = (data.warnings as string[] | undefined) ?? [];
    if (data.converted === false && warning) toast.warning(warning, { duration: 15_000 });
    else toast.success(record.signature ? "Uploaded. They have been asked to sign the new version." : "Uploaded. They can sign it now.");
    await loadRecord(record.id);
    setBusy(false);
  }

  return (
    <Panel className={cn(first && "border-brand/30")}>
      <PanelHeader
        icon={<Upload aria-hidden />}
        title={first ? "Upload their agreement" : "Use a different document"}
        description={
          open
            ? "PDF or Word, up to 12 MB. Its clauses go into the standard agreement's format. The parties, Focus Realm (to be incorporated), the authorised signatory, dates and signatures come from the record."
            : undefined
        }
        action={
          !open && (
            <Button variant="ghost" size="sm" className="-mr-2" onClick={() => setOpen(true)}>
              Upload
            </Button>
          )
        }
      />
      {open ? (
        <PanelBody>
          <form onSubmit={submit} className="space-y-4">
            <label
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface-sunken px-4 py-6 text-center transition focus-within:border-brand hover:border-brand hover:bg-brand-soft"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                setFile(e.dataTransfer.files[0] ?? null);
              }}
            >
              <Upload className="size-5 text-brand" aria-hidden />
              <span className="max-w-full truncate text-[13.5px] font-medium text-fg">{file ? file.name : "Choose a file, or drop it here"}</span>
              <span className="text-xs text-fg-muted">{file ? "Choose another" : "The agreement, or a job description"}</span>
              <input
                type="file"
                className="sr-only"
                accept="application/pdf,.doc,.docx"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            {!first && (
              <Field label="What changed (optional)" hint={`${name} sees this.`}>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  placeholder="Updated clause 5 as you suggested"
                  className={inputClass}
                />
              </Field>
            )}
            <SignedWarning record={record} />
            {message && <Notice tone="bad">{message}</Notice>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={busy} disabled={!file}>
                {first ? "Upload agreement" : "Upload and send to them"}
              </Button>
              {!first && (
                <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </PanelBody>
      ) : (
        <div className="h-5" />
      )}
    </Panel>
  );
}

/** An upload that could not be put into the standard format: it can be opened, or converted by hand. */
function UploadedDocument({ record, frozen, originalName }: TabProps & { originalName: string }) {
  const { loadRecord } = useConsole();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const plan = record.agreement;
  const uploadedAt = plan?.kind === "bespoke" ? plan.uploadedAt : undefined;

  async function convert() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await adminFetch(`/api/onboarding/admin/candidates/${record.id}/agreement/convert`, { method: "POST" });
      const data = await readJson(response);
      if (response.ok) {
        toast.success("Converted. Check it over before they sign.");
        await loadRecord(record.id);
      } else if (response.status !== 401) {
        setMessage(typeof data.error === "string" ? data.error : "Could not convert the document.");
      }
    } catch {
      setMessage("Could not reach the server. Try again.");
    }
    setBusy(false);
  }

  return (
    <Panel>
      <PanelHeader
        icon={<FileText aria-hidden />}
        title="Your own document"
        description={`${originalName}${uploadedAt ? `, uploaded ${formatDateTime(uploadedAt)}` : ""}. They sign against it as it is.`}
      />
      <PanelBody className="space-y-4">
        <OpenLink href={`/api/onboarding/admin/candidates/${record.id}/agreement`}>
          <ExternalLink aria-hidden /> <span className="truncate">Open {originalName}</span>
        </OpenLink>
        {!record.signature && !frozen && (
          <div className="space-y-3 border-t border-line pt-4">
            <p className="text-[13px] leading-relaxed text-fg-muted">
              Convert it into an agreement you can edit here: the parties, dates and signatures come from the record,
              Aadhaar numbers are masked, the term clause is written from the start date and term, and anything missing is
              flagged. You review the result before the intern sees it.
            </p>
            <Button variant="secondary" loading={busy} onClick={convert}>
              Convert to editable agreement
            </Button>
            {message && <Notice tone="bad">{message}</Notice>}
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}

function Imported({ from }: { from: NonNullable<NonNullable<AdminCandidate["contractEdits"]>["importedFrom"]> }) {
  return (
    <Panel>
      <PanelHeader
        icon={<FileText aria-hidden />}
        title={from.warnings.length > 0 ? "Check before they sign" : "Converted from your document"}
        description={`From ${from.originalName}, ${formatDateTime(from.importedAt)}.`}
      />
      <PanelBody>
        <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed text-fg-muted">
          {from.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      </PanelBody>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Wording                                                                    */
/* -------------------------------------------------------------------------- */

function BackToStandard({ record, act }: TabProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setAsking(true)}>
        Use the standard wording
      </Button>
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title="Go back to the standard agreement?"
        confirm="Use the standard wording"
        onConfirm={async () => Boolean(await act({ action: "reset-contract" }, "Back to the standard agreement."))}
      >
        <p>The wording edited for this intern is dropped.</p>
        <SignedWarning record={record} />
      </Confirm>
    </>
  );
}

interface Line {
  key: number;
  heading: string;
  body: string;
}
let lineKeys = 0;
const line = (heading: string, body: string): Line => ({ key: ++lineKeys, heading, body });

function Wording({ record, act, onClose }: TabProps & { onClose: () => void }) {
  const [recitals, setRecitals] = useState(() => (record.contract?.recitals ?? []).map((text) => line("", text)));
  const [clauses, setClauses] = useState(() => (record.contract?.clauses ?? []).map((c) => line(c.heading, c.body)));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const signed = Boolean(record.signature);

  const change = (set: typeof setClauses, key: number, next: Partial<Line>) =>
    set((all) => all.map((l) => (l.key === key ? { ...l, ...next } : l)));
  const remove = (set: typeof setClauses, key: number) => set((all) => all.filter((l) => l.key !== key));

  return (
    <Panel>
      <PanelHeader
        icon={<PenLine aria-hidden />}
        title="Edit the wording"
        description="For this intern only. The parties, dates and signatures come from the record."
      />
      <PanelBody className="space-y-6">
        <SignedWarning record={record} />
        <Section title="Recitals" add="Add recital" onAdd={() => setRecitals((all) => [...all, line("", "")])}>
          {recitals.map((r) => (
            <div key={r.key} className="flex items-start gap-1.5">
              <textarea
                aria-label="Recital"
                value={r.body}
                rows={2}
                onChange={(e) => change(setRecitals, r.key, { body: e.target.value })}
                className={cn(inputClass, "field-sizing-content resize-y")}
              />
              <Button variant="ghost" size="icon" aria-label="Remove recital" onClick={() => remove(setRecitals, r.key)}>
                <X aria-hidden />
              </Button>
            </div>
          ))}
        </Section>
        <Section
          title="Clauses"
          add="Add clause"
          onAdd={() => setClauses((all) => [...all, line(`${all.length + 1}. `, "")])}
        >
          {clauses.map((c) => (
            <div key={c.key} className="space-y-2 rounded-xl border border-line bg-surface-sunken/50 p-3">
              <div className="flex items-start gap-1.5">
                <input
                  aria-label="Clause heading"
                  value={c.heading}
                  onChange={(e) => change(setClauses, c.key, { heading: e.target.value })}
                  className={cn(inputClass, "font-medium")}
                />
                <Button variant="ghost" size="icon" aria-label="Remove clause" onClick={() => remove(setClauses, c.key)}>
                  <X aria-hidden />
                </Button>
              </div>
              <textarea
                aria-label="Clause text"
                value={c.body}
                rows={4}
                onChange={(e) => change(setClauses, c.key, { body: e.target.value })}
                className={cn(inputClass, "field-sizing-content resize-y leading-relaxed")}
              />
            </div>
          ))}
        </Section>
        <Field label="What changed (optional)" hint="The intern sees this.">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="Updated working hours as you asked"
            className={inputClass}
          />
        </Field>
      </PanelBody>
      <div className="sticky bottom-[calc(68px+env(safe-area-inset-bottom))] flex flex-wrap justify-end gap-2 rounded-b-2xl border-t border-line bg-surface-2 px-5 py-3.5 lg:bottom-0">
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const done = await act(
              {
                action: "edit-contract",
                recitals: recitals.map((r) => r.body),
                clauses: clauses.map(({ heading, body }) => ({ heading, body })),
                reason: reason.trim() || undefined,
              },
              signed ? "Saved. They have been asked to sign again." : "Agreement saved.",
            );
            setBusy(false);
            if (done) onClose();
          }}
        >
          {signed ? "Save and ask them to sign again" : "Save agreement"}
        </Button>
      </div>
    </Panel>
  );
}

function Section({ title, add, onAdd, children }: { title: string; add: string; onAdd: () => void; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-[13px] font-semibold text-fg">{title}</h3>
      {children}
      <Button variant="secondary" size="sm" onClick={onAdd}>
        <Plus aria-hidden /> {add}
      </Button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Versions signed before a change                                            */
/* -------------------------------------------------------------------------- */

function Earlier({ record }: { record: AdminCandidate }) {
  return (
    <Panel>
      <PanelHeader icon={<History aria-hidden />} title="Earlier signed versions" />
      <ul className="mt-3 divide-y divide-line border-t border-line text-[13px]">
        {record.supersededSignatures!.map((version) => (
          <li key={version.supersededAt} className="px-5 py-3">
            <details>
              <summary className="cursor-pointer leading-relaxed text-fg-muted">
                Signed by {version.signature.typedName} on {formatDateTime(version.signature.signedAt)}, replaced{" "}
                {formatDateTime(version.supersededAt)}: {version.reason}
              </summary>
              <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-surface-sunken p-3 text-xs whitespace-pre-wrap">
                {version.signature.contractSnapshot}
              </pre>
            </details>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
