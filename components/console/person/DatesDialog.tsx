"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/onboarding/ui";
import { DEFAULT_TERM_MONTHS, MAX_TERM_MONTHS, MIN_TERM_MONTHS } from "@/lib/onboarding/types";
import { Button, Dialog, DialogActions } from "../ui";
import type { TabProps } from "./PersonPage";
import { SignedWarning } from "./Agreement";

/** Start date, term and end date. After signing, a change means the intern signs again. */
export default function DatesDialog({
  open,
  onOpenChange,
  record,
  name,
  act,
}: TabProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const before = {
    startDate: record.startDate.slice(0, 10),
    termMonths: String(record.termMonths ?? DEFAULT_TERM_MONTHS),
    endDate: record.endDate?.slice(0, 10) ?? "",
  };
  const [startDate, setStartDate] = useState(before.startDate);
  const [termMonths, setTermMonths] = useState(before.termMonths);
  const [endDate, setEndDate] = useState(before.endDate);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const signed = Boolean(record.signature);
  const changed = startDate !== before.startDate || termMonths !== before.termMonths || endDate !== before.endDate;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={`${name}'s dates`}
      description={
        record.existing
          ? "Their last day decides when their documents and offboarding open, and when their logins stop."
          : "Written into their agreement. Their last day also decides when their documents and offboarding open, and when their logins stop."
      }
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          const done = await act(
            {
              action: "edit-dates",
              startDate,
              termMonths: Number(termMonths),
              endDate: endDate || null,
              reason: reason.trim() || undefined,
            },
            signed ? "Dates saved. They have been asked to sign again." : "Dates saved.",
          );
          setBusy(false);
          if (done) onOpenChange(false);
        }}
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date">
              <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Term in months">
              <input
                type="number"
                required
                min={MIN_TERM_MONTHS}
                max={MAX_TERM_MONTHS}
                step={1}
                value={termMonths}
                onChange={(e) => setTermMonths(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="End date (optional)" hint="Leave empty to end that many months after the start.">
            <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
          </Field>
          {!record.existing && (
            <Field label="What changed (optional)" hint="The intern sees this.">
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={inputClass} />
            </Field>
          )}
          <SignedWarning record={record} />
        </div>
        <DialogActions>
          <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!changed}>
            {signed ? "Save and ask them to sign again" : "Save dates"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
