"use client";

import { Briefcase, ChevronsUpDown, LayoutGrid, Mail, Users2 } from "lucide-react";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./ui";

/**
 * Moves between the apps on the single Focus Realm website: the same button,
 * in the same place, as in the Workspace and the Sales CRM. Plain <a>: each
 * app is a separate site behind the same address, so it is a full page load.
 * /launch/... signs the founder in to the other app and re-checks their access.
 */
const APPS = [
  { href: "/", label: "Workspace", Icon: LayoutGrid },
  { href: "/launch/crm", label: "Sales CRM", Icon: Briefcase },
  { href: "/launch/mail", label: "Mail Merge", Icon: Mail },
] as const;

export function AppSwitcher() {
  return (
    <Menu
      align="start"
      className="w-56"
      trigger={
        <button
          type="button"
          aria-label="Switch app"
          className="hidden h-9 shrink-0 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-medium text-fg-muted shadow-xs transition hover:border-line-strong hover:text-fg sm:flex"
        >
          <Users2 className="size-4 text-fg-subtle" aria-hidden />
          <span>HR console</span>
          <ChevronsUpDown className="size-3.5 text-fg-subtle" aria-hidden />
        </button>
      }
    >
      <MenuLabel>Focus Realm</MenuLabel>
      <MenuItem disabled>
        <Users2 aria-hidden /> HR console
        <span className="ml-auto text-[11px] font-medium text-fg-subtle">Current</span>
      </MenuItem>
      <MenuSeparator />
      {APPS.map(({ href, label, Icon }) => (
        <MenuItem key={href} asChild>
          <a href={href}>
            <Icon aria-hidden /> {label}
          </a>
        </MenuItem>
      ))}
    </Menu>
  );
}

/** The same links for the phone menu. */
export function AppLinks() {
  return (
    <div className="space-y-1.5">
      <p className="px-1 text-[11px] font-semibold tracking-wider text-fg-subtle uppercase">Switch app</p>
      {APPS.map(({ href, label, Icon }) => (
        <a
          key={href}
          href={href}
          className="flex h-11 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-[13.5px] font-medium text-fg"
        >
          <Icon className="size-4 text-fg-subtle" aria-hidden /> {label}
        </a>
      ))}
    </div>
  );
}
