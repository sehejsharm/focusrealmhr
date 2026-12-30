"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { adminFetch } from "@/components/onboarding/AdminGate";
import { Field, Notice, inputClass } from "@/components/onboarding/ui";
import type { PersonRow } from "@/lib/onboarding/admin-view";
import { ALL_COMPANIES, COMPANIES } from "@/lib/onboarding/content";
import {
  BUILT_IN_TRACKS,
  DEFAULT_TERM_MONTHS,
  MAX_TERM_MONTHS,
  MIN_TERM_MONTHS,
  type AgreementPlan,
  type Company,
} from "@/lib/onboarding/types";
import { readJson, useConsole } from "./data";
import { Button, Dialog, DialogActions, LinkBox, Select, cn } from "./ui";

/** "invite" creates an onboarding link. "existing" records someone already onboarded outside the console. */
export type AddMode = "invite" | "existing";

interface Created {
  mode: AddMode;
  id: string;
  name: string;
  link: string;
  workspace: { loginId: string } | null;
  workspaceError: string | null;
  crm: { loginId: string } | null;
  crmError: string | null;
  sharedWith: { id: string; name: string; email: string }[];
  needsAgreement: boolean;
}

const EMPTY = {
  invitedName: "",
  invitedEmail: "",
  track: "founders-office",
  startDate: "",
  termMonths: String(DEFAULT_TERM_MONTHS),
  companies: ALL_COMPANIES as Company[],
  agreementKind: "standard" as AgreementPlan["kind"],
  label: "",
  roleTitle: "",
  duties: "",
  companyEmail: "",
  note: "",
};

export function NewPerson({ mode, onClose }: { mode: AddMode | null; onClose: () => void }) {
  const router = useRouter();
  const { addPerson } = useConsole();
  // Kept here rather than in the dialog, so closing it by accident loses nothing.
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  // Holds the wording still while the dialog closes.
  const [last, setLast] = useState<AddMode>("invite");
  if (mode && mode !== last) setLast(mode);

  const isExisting = (mode ?? last) === "existing";
  const custom = form.track === "custom";
  // Only the Founder's Office agreement exists as a reviewed document.
  const onFile = Boolean(BUILT_IN_TRACKS[form.track]?.agreementOnFile);
  const set = (change: Partial<typeof EMPTY>) => setForm((now) => ({ ...now, ...change }));

  function close() {
    onClose();
    if (created) {
      setCreated(null);
      setForm(EMPTY);
    }
    setMessage(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const agreementKind = onFile || isExisting ? "standard" : form.agreementKind;
    let response: Response;
    try {
      response = await adminFetch("/api/onboarding/admin/candidates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          invitedName: form.invitedName,
          invitedEmail: form.invitedEmail,
          track: form.track,
          startDate: form.startDate,
          termMonths: Number(form.termMonths),
          agreementKind,
          companies: form.companies,
          existing: isExisting ? { companyEmail: form.companyEmail, note: form.note } : undefined,
          customRole: custom ? { label: form.label, roleTitle: form.roleTitle, duties: form.duties } : undefined,
        }),
      });
    } catch {
      setBusy(false);
      setMessage("Could not reach the server. Nothing was created. Try again.");
      return;
    }
    const data = await readJson(response);
    setBusy(false);
    if (response.status === 401) return;
    if (!response.ok) {
      setMessage(typeof data.error === "string" ? data.error : "Could not create them.");
      return;
    }
    const row = data.row as PersonRow | undefined;
    if (row) addPerson(row);
    setCreated({
      mode: isExisting ? "existing" : "invite",
      id: data.id as string,
      name: form.invitedName.trim(),
      link: `${window.location.origin}/hr/${data.token as string}`,
      workspace: (data.workspace as Created["workspace"]) ?? null,
      workspaceError: (data.workspaceError as string) ?? null,
      crm: (data.crm as Created["crm"]) ?? null,
      crmError: (data.crmError as string) ?? null,
      sharedWith: (data.sharedWith as Created["sharedWith"]) ?? [],
      needsAgreement: agreementKind === "bespoke",
    });
    toast.success(isExisting ? `${form.invitedName.trim()} is on the roster.` : `${form.invitedName.trim()} is ready to invite.`);
  }

  if (created) {
    return (
      <Dialog
        open={mode !== null}
        onOpenChange={(open) => !open && close()}
        title={created.mode === "existing" ? `${created.name} is added` : `Send ${created.name} their link`}
        description={
          created.mode === "existing"
            ? "This opens their employee portal. There is no password, so treat the link like one."
            : "It is the only way into their onboarding. Anyone holding it can act as them, so send it to them alone."
        }
      >
        <div className="space-y-3">
          <LinkBox link={created.link} />
          {created.workspace && (
            <Notice tone="good">
              Workspace login created. They sign in with the employee ID <strong>{created.workspace.loginId}</strong>, not
              their email.
            </Notice>
          )}
          {created.workspaceError && (
            <Notice tone="warn">
              Their Workspace login could not be created: {created.workspaceError} Logins &amp; storage can try again.
            </Notice>
          )}
          {created.crm && <Notice tone="good">Sales CRM login created too, with the same employee ID.</Notice>}
          {created.crmError && (
            <Notice tone="warn">
              Their Sales CRM login is not created yet: {created.crmError} Logins &amp; storage can try again.
            </Notice>
          )}
          {created.sharedWith.length > 0 && (
            <Notice tone="info">
              This email is also used by {created.sharedWith.map((p) => p.name).join(", ")}. That is fine: each person has
              their own record and employee ID.
            </Notice>
          )}
          {created.needsAgreement && (
            <Notice tone="warn">They cannot sign until you upload their agreement. Open their record to add it.</Notice>
          )}
        </div>
        <DialogActions>
          <Button variant="secondary" onClick={close}>
            Done
          </Button>
          <Button
            onClick={() => {
              const { id, needsAgreement } = created;
              close();
              router.push(`/hr/admin/${id}${needsAgreement ? "?tab=agreement" : ""}`);
            }}
          >
            Open their record
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={mode !== null}
      onOpenChange={(open) => !open && !busy && close()}
      size="lg"
      title={isExisting ? "Add existing employee" : "New candidate"}
      description={
        isExisting
          ? "For someone who joined before this console. They skip onboarding and get a link to their employee portal. Nothing is signed or recorded on their behalf."
          : "Creates their personal onboarding link and their Workspace login."
      }
    >
      <form onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input
              required
              value={form.invitedName}
              onChange={(e) => set({ invitedName: e.target.value })}
              className={inputClass}
              autoComplete="off"
            />
          </Field>
          <Field label="Personal email">
            <input
              required
              type="email"
              value={form.invitedEmail}
              onChange={(e) => set({ invitedEmail: e.target.value })}
              className={inputClass}
              autoComplete="off"
            />
          </Field>
          <Field label="Role">
            <Select value={form.track} onChange={(e) => set({ track: e.target.value })}>
              {Object.values(BUILT_IN_TRACKS).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
              <option value="custom">Another role…</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start date">
              <input
                required
                type="date"
                value={form.startDate}
                onChange={(e) => set({ startDate: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Months">
              <input
                required
                type="number"
                min={MIN_TERM_MONTHS}
                max={MAX_TERM_MONTHS}
                step={1}
                value={form.termMonths}
                onChange={(e) => set({ termMonths: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        </div>

        {custom && (
          <div className="mt-4 space-y-4 rounded-xl border border-line bg-surface-sunken p-4">
            <p className="text-xs leading-relaxed text-fg-muted">
              Written into their agreement exactly as you type it, and fixed on their record.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role name">
                <input
                  required
                  maxLength={60}
                  placeholder="Design"
                  value={form.label}
                  onChange={(e) => set({ label: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Title in the agreement">
                <input
                  required
                  maxLength={80}
                  placeholder="Design Intern"
                  value={form.roleTitle}
                  onChange={(e) => set({ roleTitle: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Duties" hint="Completes the sentence “assisting with …”">
              <textarea
                required
                rows={3}
                maxLength={600}
                placeholder="product and brand design support, and asset production for the founding team"
                value={form.duties}
                onChange={(e) => set({ duties: e.target.value })}
                className={cn(inputClass, "resize-y")}
              />
            </Field>
          </div>
        )}

        <fieldset className="mt-5">
          <legend className="text-[13px] font-medium text-fg">{isExisting ? "Works with" : "Onboards into"}</legend>
          <p className="mt-0.5 mb-2 text-xs text-fg-muted">
            {isExisting
              ? "Shown on the roster and on their documents."
              : "Each company adds its own handbook, video and assessment."}
          </p>
          <div className="flex flex-wrap gap-2">
            {COMPANIES.map((company) => (
              <Choice
                key={company.id}
                type="checkbox"
                checked={form.companies.includes(company.id)}
                onChange={(on) =>
                  set({
                    companies: ALL_COMPANIES.filter((c) => (c === company.id ? on : form.companies.includes(c))),
                  })
                }
              >
                {company.label}
              </Choice>
            ))}
          </div>
          {form.companies.length === 0 && (
            <p className="mt-2 text-xs font-medium text-danger-soft-fg">Choose at least one company.</p>
          )}
        </fieldset>

        {isExisting && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Company email (optional)">
              <input
                type="email"
                placeholder="firstname@focusrealm.org"
                value={form.companyEmail}
                onChange={(e) => set({ companyEmail: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Note (optional)">
              <input
                maxLength={500}
                placeholder="Where their signed agreement is filed"
                value={form.note}
                onChange={(e) => set({ note: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        )}

        {/* Only the Founder's Office agreement is a reviewed document, so for any other role a founder decides here. */}
        {!onFile && !isExisting && (
          <fieldset className="mt-5">
            <legend className="mb-2 text-[13px] font-medium text-fg">Which agreement do they sign?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <Choice
                type="radio"
                name="agreementKind"
                checked={form.agreementKind === "standard"}
                onChange={() => set({ agreementKind: "standard" })}
                detail="The Founder's Office agreement with this role's title, duties and term. Ready to sign at once."
              >
                The standard agreement
              </Choice>
              <Choice
                type="radio"
                name="agreementKind"
                checked={form.agreementKind === "bespoke"}
                onChange={() => set({ agreementKind: "bespoke" })}
                detail="You upload the document on their record. They cannot sign until you have."
              >
                My own document
              </Choice>
            </div>
          </fieldset>
        )}

        {message && (
          <div className="mt-5">
            <Notice tone="bad">{message}</Notice>
          </div>
        )}

        <DialogActions>
          <Button variant="ghost" disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={form.companies.length === 0}>
            {isExisting ? "Add to the roster" : "Create their link"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function Choice({
  type,
  name,
  checked,
  onChange,
  detail,
  children,
}: {
  type: "checkbox" | "radio";
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-h-10 cursor-pointer gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13.5px] font-medium transition-colors",
        detail ? "items-start" : "items-center",
        checked ? "border-brand bg-brand-soft text-fg" : "border-line bg-surface text-fg-muted hover:border-line-strong",
      )}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className={cn("size-4 shrink-0", detail && "mt-0.5")}
      />
      <span className="min-w-0">
        {children}
        {detail && <span className="mt-1 block text-xs leading-relaxed font-normal text-fg-muted">{detail}</span>}
      </span>
    </label>
  );
}
