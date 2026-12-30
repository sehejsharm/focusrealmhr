"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Briefcase, Eye, KeyRound, LayoutGrid, Link2, Mail, RotateCcw } from "lucide-react";
import { Field, formatDate, formatDateTime, inputClass } from "@/components/onboarding/ui";
import { nameOf, sharingEmail } from "@/lib/console/people";
import { useConsole } from "../data";
import { Badge, Button, Confirm, CopyButton, Fact, LinkBox, Panel, PanelBody, PanelHeader, type Tone } from "../ui";
import type { Act, TabProps } from "./PersonPage";

const CRM_ROLE_LABEL: Record<string, string> = {
  sales_rep: "Sales team member",
  sales_head: "Sales head",
  legion: "Legion",
};

/** Their personal link, their logins, and their company mailbox. */
export default function Accounts(props: TabProps) {
  const { record, name, frozen, act } = props;
  const { people } = useConsole();
  const { workspace, crm } = record;
  const sharing = sharingEmail(record.id, [record.invitedEmail, record.mailbox?.address], people ?? []);

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      {!frozen && (
        <Panel className="xl:col-span-2">
          <PanelHeader
            icon={<Link2 aria-hidden />}
            title={record.existing ? "Their portal link" : "Their personal link"}
            description={`${record.existing ? "Opens their employee portal." : "Onboarding while that is in progress, then their employee portal."} There is no password: anyone holding it can open their record, so send it only to them.`}
          />
          <PanelBody>
            <LinkBox link={`${window.location.origin}/hr/${record.token}`} />
            {sharing.length > 0 && (
              <p className="mt-3 text-[13px] leading-relaxed text-fg-muted">
                Their email is shared with{" "}
                {sharing.map((other, i) => (
                  <span key={other.id}>
                    {i > 0 && ", "}
                    <Link href={`/hr/admin/${other.id}`} className="font-medium text-brand hover:underline">
                      {nameOf(other)}
                    </Link>
                  </span>
                ))}
                . Each of them has their own record and their own employee ID.
              </p>
            )}
          </PanelBody>
        </Panel>
      )}

      {(workspace || (record.workspaceLoginUrl && !frozen)) && (
        <Login
          icon={<LayoutGrid aria-hidden />}
          system="Workspace"
          name={name}
          login={workspace}
          url={record.workspaceLoginUrl}
          missing={`${name} does not have a Workspace login yet.`}
          frozen={frozen}
          note={
            workspace &&
            (workspace.offboarded
              ? `Former employee since ${formatDateTime(workspace.offboarded.at)}${workspace.offboarded.cause === "term-ended" ? ", after their last day" : ", when removed"}. Signed out everywhere; their login no longer works.`
              : record.lastDayOver || frozen
                ? "They have left, but the Workspace has not confirmed it yet. They are signed out everywhere on the next nightly run, or now if you sync everyone in Logins & storage."
                : `Their last day is ${formatDate(record.lastDay)}. When it is over (midnight, Indian time) they become a former employee and are signed out everywhere, automatically.`)
          }
          act={act}
          reveal="reveal-workspace-password"
          reset="reset-workspace-password"
        />
      )}

      {(crm || (record.wantsCrm && record.crmLoginUrl && !frozen)) && (
        <Login
          icon={<Briefcase aria-hidden />}
          system="Sales CRM"
          name={name}
          login={crm}
          url={record.crmLoginUrl}
          role={crm?.crmRole ? (CRM_ROLE_LABEL[crm.crmRole] ?? crm.crmRole) : undefined}
          missing={`${name} is in sales but does not have a CRM login yet. It comes after their Workspace login, so both use the same employee ID.`}
          frozen={frozen}
          note={
            crm?.offboarded
              ? `Switched off ${formatDateTime(crm.offboarded.at)}${
                  crm.offboarded.cause === "term-ended"
                    ? ", after their last day"
                    : crm.offboarded.cause === "removed"
                      ? ", when removed"
                      : ", when they left sales"
                }. Signed out everywhere; their CRM history is kept and their open prospects are flagged to the founders for reassignment.`
              : crm && frozen
                ? "They have been removed. The CRM confirms switching this login off on the next nightly run or sync."
                : null
          }
          act={act}
          reveal="reveal-crm-password"
          reset="reset-crm-password"
        />
      )}

      <Mailbox {...props} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Workspace and CRM logins                                                   */
/* -------------------------------------------------------------------------- */

/**
 * A login and its temporary password, which is shown once: to a founder here,
 * or to them on their own page, whoever opens it first.
 */
function Login({
  icon,
  system,
  name,
  login,
  url,
  role,
  missing,
  note,
  frozen,
  act,
  reveal,
  reset,
}: {
  icon: ReactNode;
  system: "Workspace" | "Sales CRM";
  name: string;
  login: { loginId: string; viewedAt: string | null; collected: boolean; offboarded: unknown } | null;
  url: string | null;
  role?: string;
  missing: string;
  note: ReactNode;
  frozen: boolean;
  act: Act;
  reveal: string;
  reset: string;
}) {
  const [password, setPassword] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);

  if (!login) {
    return (
      <Panel>
        <PanelHeader
          icon={icon}
          title={`${system} login`}
          description={
            <>
              {missing}{" "}
              <Link href="/hr/admin/settings" className="font-medium text-brand hover:underline">
                Sync everyone
              </Link>{" "}
              creates it.
            </>
          }
        />
        <div className="h-5" />
      </Panel>
    );
  }

  const off = Boolean(login.offboarded);
  const state: { label: string; tone: Tone; detail: string } = off
    ? { label: "Switched off", tone: "neutral", detail: "" }
    : frozen
      ? { label: "Removed", tone: "neutral", detail: "Restore them to reveal or reset this password." }
      : password
        ? {
            label: "Shown to you",
            tone: "warning",
            detail: "Shown to you just now, and not again, here or on their page. Hand it to them in person, never by email or chat.",
          }
        : !login.collected
          ? {
              label: "Password waiting",
              tone: "warning",
              detail: `Their temporary password can be opened once: by you here, or by ${name} on their own page, whoever is first.`,
            }
          : login.viewedAt
            ? { label: "Password collected", tone: "success", detail: `Temporary password collected ${formatDateTime(login.viewedAt)}.` }
            : {
                label: "No password on record",
                tone: "neutral",
                detail: "They already had an account, or the password was never collected. Reset it to issue one.",
              };

  return (
    <Panel>
      <PanelHeader
        icon={icon}
        title={`${system} login`}
        description="They sign in with this employee ID, not their email, and choose their own password the first time."
        action={<Badge tone={state.tone}>{state.label}</Badge>}
      />
      <PanelBody className="space-y-4">
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Fact label="Employee ID">{login.loginId}</Fact>
          {role && <Fact label="CRM role">{role}</Fact>}
          <Fact label="Sign in at" wide={Boolean(role)}>
            {url ? (
              <a href={url} target="_blank" rel="noreferrer" className="break-all text-brand hover:underline">
                {url.replace(/^https?:\/\//, "")}
              </a>
            ) : (
              "Not connected"
            )}
          </Fact>
        </dl>

        {password && <Secret label="Temporary password" value={password} />}
        {note && <p className="text-[13px] leading-relaxed text-fg-muted">{note}</p>}
        {state.detail && <p className="text-[13px] leading-relaxed text-fg-muted">{state.detail}</p>}

        {!frozen && !off && (
          <div className="flex flex-wrap gap-2">
            {!login.collected && !password && (
              <Button
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  const data = await act({ action: reveal });
                  setBusy(false);
                  if (typeof data?.password === "string") setPassword(data.password);
                }}
              >
                <Eye aria-hidden /> Reveal password
              </Button>
            )}
            <Button variant="secondary" disabled={busy} onClick={() => setResetting(true)}>
              <RotateCcw aria-hidden /> Reset password
            </Button>
          </div>
        )}
      </PanelBody>

      <Confirm
        open={resetting}
        onOpenChange={setResetting}
        title={`Reset ${name}'s ${system} password?`}
        confirm="Reset password"
        danger
        onConfirm={async () => {
          const done = await act({ action: reset }, "Password reset. The new one is ready to reveal.");
          if (done) setPassword(null);
          return Boolean(done);
        }}
      >
        <p>
          This signs {name} out of the {system} on every device and replaces their password with a new temporary one,
          shown once like the first.
        </p>
      </Confirm>
    </Panel>
  );
}

function Secret({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3">
      <KeyRound className="size-4 shrink-0 text-warning-soft-fg" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-warning-soft-fg">{label}</p>
        <p className="mt-0.5 font-mono text-[15px] font-semibold break-all text-fg select-all">{value}</p>
      </div>
      {copy && <CopyButton value={value} label="Copy" size="sm" />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Company mailbox                                                            */
/* -------------------------------------------------------------------------- */

function Mailbox({ record, frozen, act }: TabProps) {
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // The only time the founder sees the password they must set in SpaceMail.
  const [issued, setIssued] = useState<{ address: string; password: string } | null>(null);
  const { mailbox } = record;

  const header = (description: string, badge?: ReactNode) => (
    <PanelHeader icon={<Mail aria-hidden />} title="Company mailbox" description={description} action={badge} />
  );

  if (issued) {
    return (
      <Panel>
        {header("Recorded. Create this mailbox in SpaceMail with exactly this password. They see it once, on their own page.")}
        <PanelBody className="space-y-4">
          <dl>
            <Fact label="Address">{issued.address}</Fact>
          </dl>
          <Secret label="Password to set in SpaceMail" value={issued.password} copy />
        </PanelBody>
      </Panel>
    );
  }

  if (mailbox) {
    return (
      <Panel>
        {header(
          `Added ${formatDateTime(mailbox.provisionedAt)}`,
          <Badge tone={mailbox.collected ? "success" : "warning"}>
            {mailbox.collected ? "Password collected" : "Password waiting"}
          </Badge>,
        )}
        <PanelBody>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Fact label="Address">{mailbox.address}</Fact>
            {mailbox.viewedAt && <Fact label="Collected">{formatDateTime(mailbox.viewedAt)}</Fact>}
          </dl>
        </PanelBody>
      </Panel>
    );
  }

  if (frozen || record.existing || !record.contractVerifiedAt) {
    return (
      <Panel>
        {header(
          frozen
            ? "None was created before they were removed."
            : record.existing
              ? "None on record."
              : "Comes after their agreement is countersigned.",
        )}
        <div className="h-5" />
      </Panel>
    );
  }

  return (
    <Panel className={record.emailRequestedAt ? "border-brand/30" : undefined}>
      {header(record.emailRequestedAt ? `Requested ${formatDateTime(record.emailRequestedAt)}` : "They have not asked for one yet.")}
      <PanelBody>
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            const data = await act({ action: "provision", address: address.trim(), password: password.trim() }, "Mailbox recorded.");
            setBusy(false);
            if (typeof data?.address === "string" && typeof data.password === "string") {
              setIssued({ address: data.address, password: data.password });
            }
          }}
        >
          <Field label="Address" hint="The address you are creating in SpaceMail.">
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="firstname@focusrealm.org"
              autoComplete="off"
              className={inputClass}
            />
          </Field>
          <Field
            label="Temporary password (optional)"
            hint="Leave blank to have one made for you. It must match what you set in SpaceMail."
          >
            <input value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" className={inputClass} />
          </Field>
          <Button type="submit" loading={busy} disabled={!address.trim()}>
            Record and release to them
          </Button>
        </form>
      </PanelBody>
    </Panel>
  );
}
