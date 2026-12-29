"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Dialog as D } from "radix-ui";
import { Lock, Search, UserPlus, UserRoundPlus } from "lucide-react";
import { useAdminGate, useGateOpen } from "@/components/onboarding/AdminGate";
import { matches, nameOf } from "@/lib/console/people";
import { useConsole } from "./data";
import type { AddMode } from "./NewPerson";
import { NAV } from "./nav";
import { Avatar } from "./ui";

const ITEM =
  "flex h-11 cursor-pointer select-none items-center gap-3 rounded-xl px-3 text-[13.5px] text-fg outline-none data-[selected=true]:bg-surface-hover [&_svg]:size-4 [&_svg]:text-fg-subtle";
const GROUP =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-subtle [&_[cmdk-group-heading]]:uppercase";

/** ⌘K: jump to any person or page, or start something. Searches what is already loaded, so it answers at once. */
export function Palette({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (mode: AddMode) => void;
}) {
  const router = useRouter();
  const { people } = useConsole();
  const { lock } = useAdminGate();
  const unlocked = useGateOpen();
  const [query, setQuery] = useState("");

  function change(next: boolean) {
    onOpenChange(next);
    if (!next) setQuery("");
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
        setQuery("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const run = (action: () => void) => () => {
    change(false);
    action();
  };

  const q = query.trim().toLowerCase();
  const found = q ? (people ?? []).filter((row) => matches(row, q)).slice(0, 8) : [];
  const pages = NAV.flatMap((section) => section.items).filter((item) => item.label.toLowerCase().includes(q));
  const actions: { key: string; label: string; icon: ReactNode; run: () => void }[] = [
    { key: "new", label: "New candidate", icon: <UserRoundPlus aria-hidden />, run: () => onAdd("invite") },
    { key: "existing", label: "Add existing employee", icon: <UserPlus aria-hidden />, run: () => onAdd("existing") },
    { key: "lock", label: "Lock the console", icon: <Lock aria-hidden />, run: lock },
  ].filter((action) => action.label.toLowerCase().includes(q));

  return (
    <D.Root open={open && unlocked} onOpenChange={change}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-scrim backdrop-blur-[3px] data-[state=open]:animate-[fade-in_160ms_ease-out]" />
        <D.Content className="fixed top-[12dvh] left-1/2 z-50 w-[calc(100vw-1.5rem)] max-w-[640px] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface-2 shadow-lg outline-none data-[state=open]:animate-[fade-in_160ms_ease-out]">
          <D.Title className="sr-only">Search</D.Title>
          <D.Description className="sr-only">Find a person, or jump to any page.</D.Description>
          <Command shouldFilter={false} loop>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-[18px] shrink-0 text-fg-subtle" aria-hidden />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search people, or jump to…"
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-subtle"
              />
            </div>
            <Command.List className="max-h-[min(440px,60dvh)] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-10 text-center text-[13px] text-fg-muted">
                Nobody and nothing by that name.
              </Command.Empty>
              {found.length > 0 && (
                <Command.Group heading="People" className={GROUP}>
                  {found.map((row) => (
                    <Command.Item
                      key={row.id}
                      value={`person-${row.id}`}
                      onSelect={run(() => router.push(`/hr/admin/${row.id}`))}
                      className={ITEM}
                    >
                      <Avatar name={nameOf(row)} size="sm" dimmed={Boolean(row.removal)} />
                      <span className="truncate">{nameOf(row)}</span>
                      <span className="ml-auto truncate text-xs text-fg-subtle">
                        {[row.role.label, row.employeeId, row.removal && "Removed"].filter(Boolean).join(" · ")}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {actions.length > 0 && (
                <Command.Group heading="Actions" className={GROUP}>
                  {actions.map((action) => (
                    <Command.Item key={action.key} value={action.key} onSelect={run(action.run)} className={ITEM}>
                      {action.icon} {action.label}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {pages.length > 0 && (
                <Command.Group heading="Go to" className={GROUP}>
                  {pages.map((item) => (
                    <Command.Item
                      key={item.href}
                      value={item.href}
                      onSelect={run(() => router.push(item.href))}
                      className={ITEM}
                    >
                      <item.icon aria-hidden /> {item.label}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
