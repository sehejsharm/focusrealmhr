"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronsUpDown, Lock, Menu as MenuIcon, Plus, Search, UserPlus, UserRoundPlus } from "lucide-react";
import { Toaster } from "sonner";
import BrandMark from "@/components/BrandMark";
import { useAdminGate } from "@/components/onboarding/AdminGate";
import { ThemeToggle, useTheme } from "@/components/onboarding/ui";
import { inView } from "@/lib/console/people";
import { AppLinks, AppSwitcher } from "./AppSwitcher";
import { useConsole } from "./data";
import { NAV, PAGES, type NavItem } from "./nav";
import { NewPerson, type AddMode } from "./NewPerson";
import { Palette } from "./Palette";
import { Avatar, Button, Dialog, Menu, MenuItem, MenuLabel, MenuSeparator, cn } from "./ui";

/** Opens the "add someone" dialog from any page. */
export const ADD_PERSON_EVENT = "fr-hr-add-person";

/**
 * The frame around every console page: the Workspace's sidebar and top bar,
 * to the pixel. It stays put while pages change inside it.
 */
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { hub } = useAdminGate();
  const { resolved } = useTheme();
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<AddMode | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const onAdd = (event: Event) => setAdding((event as CustomEvent<AddMode>).detail ?? "invite");
    window.addEventListener(ADD_PERSON_EVENT, onAdd);
    return () => window.removeEventListener(ADD_PERSON_EVENT, onAdd);
  }, []);

  const current = PAGES.find((item) => item.href === path) ?? PAGES[1];

  return (
    <div className="relative min-h-dvh">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[image:var(--glow)]" />
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-surface px-4 py-2 text-sm font-medium shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <Sidebar path={path} />

      <div className="relative lg:pl-[260px]">
        <header className="glass sticky top-0 z-20 border-b border-line/70">
          <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-10">
            <Link href="/hr/admin" className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <BrandMark size={30} variant="tile" />
              <span className="truncate text-[15px] font-semibold tracking-tight">{current.label}</span>
            </Link>

            {hub && <AppSwitcher />}

            <button
              type="button"
              onClick={() => setSearching(true)}
              className="hidden h-9 w-full max-w-sm items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-fg-subtle shadow-xs transition hover:border-line-strong hover:text-fg-muted md:flex lg:max-w-md"
            >
              <Search className="size-4" aria-hidden />
              <span className="flex-1 text-left">Search or jump to…</span>
              <kbd className="rounded-md border border-line bg-surface-sunken px-1.5 py-0.5 font-sans text-[11px] font-medium">⌘K</kbd>
            </button>

            <div className="ml-auto flex shrink-0 items-center gap-1">
              <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSearching(true)} aria-label="Search">
                <Search aria-hidden />
              </Button>
              <div className="mr-1 hidden sm:flex">
                <Button size="sm" className="rounded-r-none" onClick={() => setAdding("invite")}>
                  <Plus aria-hidden /> New candidate
                </Button>
                <Menu
                  className="w-60"
                  trigger={
                    <Button size="sm" className="rounded-l-none border-l border-white/25 px-2" aria-label="More ways to add someone">
                      <ChevronDown aria-hidden />
                    </Button>
                  }
                >
                  <MenuItem onSelect={() => setAdding("invite")}>
                    <UserRoundPlus aria-hidden /> New candidate
                  </MenuItem>
                  <MenuItem onSelect={() => setAdding("existing")}>
                    <UserPlus aria-hidden /> Add existing employee
                  </MenuItem>
                </Menu>
              </div>
              <ThemeToggle look="quiet" />
              <LockButton />
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto max-w-[1400px] px-4 pt-6 pb-32 sm:px-6 sm:pt-8 lg:px-10 lg:pb-16">
          {children}
        </main>
      </div>

      <TabBar path={path} onAdd={() => setAdding("invite")} onMore={() => setMore(true)} />

      <Dialog open={more} onOpenChange={setMore} title="Menu" sheet>
        <div className="grid grid-cols-3 gap-2">
          {PAGES.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMore(false)}
              aria-current={item.href === path ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-center text-[12.5px] leading-tight font-medium transition active:scale-[0.97]",
                item.href === path ? "border-brand/30 bg-brand-soft text-brand-soft-fg" : "border-line bg-surface text-fg-muted",
              )}
            >
              <item.icon className="size-5" aria-hidden />
              {item.label}
            </Link>
          ))}
        </div>
        <Button
          variant="secondary"
          className="mt-3 h-11 w-full"
          onClick={() => {
            setMore(false);
            setAdding("existing");
          }}
        >
          <UserPlus aria-hidden /> Add existing employee
        </Button>
        {hub && (
          <div className="mt-4 border-t border-line pt-4">
            <AppLinks />
          </div>
        )}
      </Dialog>

      <Palette open={searching} onOpenChange={setSearching} onAdd={setAdding} />
      <NewPerson mode={adding} onClose={() => setAdding(null)} />
      <Toaster
        theme={resolved}
        position="bottom-right"
        offset={20}
        mobileOffset={{ bottom: "calc(92px + env(safe-area-inset-bottom))" }}
        gap={10}
        toastOptions={{
          classNames: {
            toast: "!rounded-2xl !border !border-line !bg-surface-2 !text-fg !shadow-lg !font-sans !gap-3 !py-3.5",
            title: "!text-[13.5px] !font-medium",
            success: "[&_[data-icon]]:!text-success",
            error: "[&_[data-icon]]:!text-danger",
            warning: "[&_[data-icon]]:!text-warning",
          },
        }}
      />
    </div>
  );
}

function LockButton() {
  const { lock } = useAdminGate();
  return (
    <Button variant="ghost" size="icon" onClick={lock} aria-label="Lock the console" title="Lock the console">
      <Lock aria-hidden />
    </Button>
  );
}

function useCounts() {
  const { people } = useConsole();
  return (item: NavItem) => (item.view && people ? inView(people, item.view).length : null);
}

function Sidebar({ path }: { path: string }) {
  const { founder, lock } = useAdminGate();
  const count = useCounts();
  // A person's own page belongs to Everyone.
  const activeHref = PAGES.some((item) => item.href === path) ? path : "/hr/admin/people";

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-line bg-surface/80 backdrop-blur-xl lg:flex">
      <Link href="/hr/admin" className="group flex h-16 items-center gap-3 px-5">
        <BrandMark
          size={36}
          variant="tile"
          className="transition-transform duration-200 ease-out-expo group-hover:scale-105 group-hover:-rotate-6"
        />
        <span className="leading-none">
          <span className="block text-[15px] font-semibold tracking-[-0.01em]">Focus Realm</span>
          <span className="mt-1 block text-[10px] font-medium tracking-[0.2em] text-fg-subtle uppercase">HR console</span>
        </span>
      </Link>

      <nav aria-label="Console" className="flex-1 space-y-6 overflow-y-auto px-3 pt-3 pb-4">
        {NAV.map(({ section, items }) => (
          <div key={section}>
            <p className="mb-1.5 px-3 text-[10.5px] font-semibold tracking-[0.14em] text-fg-subtle uppercase">{section}</p>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = item.href === activeHref;
                const n = count(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex h-9 items-center gap-3 rounded-[10px] border px-3 text-[13.5px] font-medium transition-colors",
                        active
                          ? "border-line bg-surface text-fg shadow-xs before:absolute before:top-1/2 before:-left-[13px] before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-brand"
                          : "border-transparent text-fg-muted hover:bg-surface-hover hover:text-fg",
                      )}
                    >
                      <item.icon
                        aria-hidden
                        className={cn("size-[17px]", active ? "text-brand" : "text-fg-subtle group-hover:text-fg-muted")}
                      />
                      <span className="flex-1">{item.label}</span>
                      {n !== null && n > 0 && <span className="text-xs text-fg-subtle tabular">{n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <Menu
          align="start"
          side="top"
          className="w-60"
          trigger={
            <button type="button" className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-surface-hover">
              <Avatar name={founder.name ?? "Founder"} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">{founder.name ?? "Founder"}</span>
                <span className="block truncate text-xs text-fg-subtle">
                  {founder.employeeCode ? `Founder · ${founder.employeeCode}` : "Signed in with the passcode"}
                </span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-fg-subtle" aria-hidden />
            </button>
          }
        >
          <MenuLabel>HR console</MenuLabel>
          <MenuSeparator />
          <MenuItem tone="danger" onSelect={lock}>
            <Lock aria-hidden /> Lock the console
          </MenuItem>
        </Menu>
      </div>
    </aside>
  );
}

/** The phone's tab bar: the main pages, adding someone, and the rest under More. */
function TabBar({ path, onAdd, onMore }: { path: string; onAdd: () => void; onMore: () => void }) {
  const tab = (item: NavItem) => {
    const active = item.href === path;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn("flex flex-col items-center gap-1 text-[10.5px] font-medium", active ? "text-brand" : "text-fg-subtle")}
      >
        <item.icon className="size-5" aria-hidden />
        {item.short}
      </Link>
    );
  };
  return (
    <nav
      aria-label="Main"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface shadow-[0_-6px_20px_-12px_rgba(10,20,38,0.18)] lg:hidden"
    >
      <div className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-center px-2">
        {tab(PAGES[0])}
        {tab(PAGES[1])}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onAdd}
            aria-label="New candidate"
            className="-mt-7 flex size-14 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-brand ring-4 ring-bg transition active:scale-95"
          >
            <Plus className="size-6" aria-hidden />
          </button>
        </div>
        {tab(PAGES[3])}
        <button type="button" onClick={onMore} className="flex flex-col items-center gap-1 text-[10.5px] font-medium text-fg-subtle">
          <MenuIcon className="size-5" aria-hidden />
          More
        </button>
      </div>
    </nav>
  );
}
