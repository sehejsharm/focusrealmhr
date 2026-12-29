"use client";

import { useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";
import { Dialog as D, DropdownMenu as M } from "radix-ui";
import { Check, ChevronDown, Copy, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { useGateOpen } from "@/components/onboarding/AdminGate";
import { inputClass } from "@/components/onboarding/ui";

/**
 * The founders' console's own controls. They mirror the Focus Realm Workspace
 * (src/components/ui) size for size, so the two read as one product. Pages for
 * candidates keep the larger controls in components/onboarding/ui.tsx.
 */

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/* -------------------------------------------------------------------------- */
/* Buttons                                                                    */
/* -------------------------------------------------------------------------- */

const VARIANTS = {
  primary: "bg-brand-solid text-brand-fg shadow-press hover:bg-brand-solid-hover hover:shadow-brand",
  secondary: "border border-line bg-surface text-fg shadow-xs hover:border-line-strong hover:bg-surface-hover",
  ghost: "text-fg-muted hover:bg-surface-hover hover:text-fg",
  soft: "bg-brand-soft text-brand-soft-fg hover:brightness-95 dark:hover:brightness-110",
  danger: "bg-danger-solid text-white shadow-xs hover:brightness-95",
} as const;

const SIZES = {
  sm: "h-8 gap-1.5 rounded-[9px] px-3 text-[13px] pointer-coarse:h-9",
  md: "h-9 gap-2 rounded-[10px] px-3.5 text-sm pointer-coarse:h-10",
  icon: "size-9 rounded-[10px] pointer-coarse:size-10",
  "icon-sm": "size-8 rounded-[9px] pointer-coarse:size-9",
} as const;

export type ButtonLook = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

/** The look of a button, for links that act like one. */
export function buttonClass({ variant = "primary", size = "md" }: ButtonLook = {}, className?: string): string {
  return cn(
    "relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium",
    "transition-[background-color,border-color,color,box-shadow,transform,filter] duration-150 ease-out active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function Button({
  variant,
  size,
  loading,
  disabled,
  className,
  type = "button",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & ButtonLook & { loading?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size }, className)}
      {...props}
    >
      {loading && <LoaderCircle className="absolute animate-spin" aria-hidden />}
      <span className={cn("inline-flex items-center gap-[inherit]", loading && "invisible")}>{children}</span>
    </button>
  );
}

/** Copies text and says so, on the button itself. */
export function CopyButton({
  value,
  label = "Copy link",
  copied: copiedLabel = "Copied",
  variant = "secondary",
  size,
  className,
}: { value: string; label?: string; copied?: string; className?: string } & ButtonLook) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          toast.error("Your browser would not copy that. Select the link and copy it by hand.");
        }
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? copiedLabel : label}
    </Button>
  );
}

/** A personal link, shown in full with a copy button. */
export function LinkBox({ link, label }: { link: string; label?: string }) {
  return (
    <div className="@container rounded-xl border border-line bg-surface-sunken p-2">
      <div className="flex flex-col items-start gap-2 @lg:flex-row @lg:items-center">
        <p className="min-w-0 flex-1 px-2 py-1 font-mono text-xs leading-relaxed break-all text-fg-muted select-all">{link}</p>
        <CopyButton value={link} label={label} size="sm" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Surfaces                                                                   */
/* -------------------------------------------------------------------------- */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-w-0 sm:min-w-[16rem] sm:flex-1">
        {eyebrow && <div className="mb-2 text-[12px] font-medium tracking-[0.14em] text-brand uppercase">{eyebrow}</div>}
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.025em] text-balance text-fg wrap-anywhere sm:text-[30px]">
          {title}
        </h1>
        {description && <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </div>
  );
}

export function Panel({ className, children, ...props }: ComponentProps<"section">) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-line bg-surface shadow-sm", className)} {...props}>
      {children}
    </section>
  );
}

export function PanelHeader({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-5 pt-5">
      {icon && (
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-soft text-brand-soft-fg [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        {/* The action sits beside the title only, so it never squeezes the description. */}
        <div className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1", !description && "min-h-9")}>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-fg">{title}</h2>
          {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </div>
        {description && <p className="mt-0.5 text-[13px] leading-relaxed text-pretty text-fg-muted">{description}</p>}
      </div>
    </div>
  );
}

export function PanelBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("px-5 pt-4 pb-5", className)}>{children}</div>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-5 text-center", compact ? "py-9" : "py-16")}>
      {icon && (
        <span className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-line bg-surface text-brand shadow-sm [&_svg]:size-5">
          {icon}
        </span>
      )}
      <p className="text-[15px] font-semibold text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-fg-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** A native select, so phones use their own picker, with room around the arrow. */
export function Select({ compact, className, children, ...props }: ComponentProps<"select"> & { compact?: boolean }) {
  return (
    <span className={cn("relative flex min-w-0", className)}>
      <select className={cn(inputClass, "appearance-none truncate pr-9!", compact && "h-9 py-0! pl-3!")} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className ?? "h-4")} aria-hidden />;
}

/** A label and its value, in a <dl>. */
export function Fact({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="mt-0.5 text-[13.5px] leading-snug font-medium break-words text-fg">{children}</dd>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Badges and people                                                          */
/* -------------------------------------------------------------------------- */

const TONES = {
  neutral: "bg-surface-sunken text-fg-muted ring-line",
  brand: "bg-brand-soft text-brand-soft-fg ring-brand/15",
  success: "bg-success-soft text-success-soft-fg ring-success/15",
  warning: "bg-warning-soft text-warning-soft-fg ring-warning/20",
  danger: "bg-danger-soft text-danger-soft-fg ring-danger/15",
} as const;

export type Tone = keyof typeof TONES;

export function Badge({ tone = "neutral", dot, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset [&_svg]:size-3.5",
        TONES[tone],
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const AVATAR_SIZES = {
  sm: "size-7 text-[11px]",
  md: "size-9 text-[13px]",
  xl: "size-14 text-lg sm:size-16 sm:text-xl",
} as const;

/** Initials on a soft brand-blue gradient, the shade picked from the name. */
export function Avatar({ name, size = "md", dimmed }: { name: string; size?: keyof typeof AVATAR_SIZES; dimmed?: boolean }) {
  const words = name.trim().split(/\s+/);
  const initials = ((words[0]?.[0] ?? "?") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = 192 + (hash % 42);
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight text-white select-none",
        dimmed && "opacity-60 grayscale",
        AVATAR_SIZES[size],
      )}
      style={{ backgroundImage: `linear-gradient(140deg, hsl(${hue} 85% 60%), hsl(${hue + 18} 72% 42%))` }}
    >
      {initials}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Menus                                                                      */
/* -------------------------------------------------------------------------- */

/** Not modal: if the session ends while one is open, it must not hold the page. */
export function Menu({ trigger, children, align = "end", side, className }: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  side?: "top" | "bottom";
  className?: string;
}) {
  return (
    <M.Root modal={false}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            "z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[12rem] overflow-y-auto rounded-xl border border-line bg-surface-2 p-1 shadow-lg outline-none",
            "data-[state=closed]:animate-[pop-out_100ms_ease-in] data-[state=open]:animate-[pop-in_160ms_var(--ease-out-expo)]",
            className,
          )}
        >
          {children}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}

export function MenuItem({ tone, className, ...props }: ComponentProps<typeof M.Item> & { tone?: "danger" }) {
  return (
    <M.Item
      className={cn(
        "flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] outline-none select-none [&_svg]:size-4",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        tone === "danger"
          ? "text-danger data-[highlighted]:bg-danger-soft"
          : "text-fg data-[highlighted]:bg-surface-hover [&_svg]:text-fg-subtle",
        className,
      )}
      {...props}
    />
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <M.Label className="px-2.5 pt-2 pb-1 text-[11px] font-medium tracking-wider text-fg-subtle uppercase">{children}</M.Label>
  );
}

export function MenuSeparator() {
  return <M.Separator className="-mx-1 my-1 h-px bg-line" />;
}

/* -------------------------------------------------------------------------- */
/* Dialogs                                                                    */
/* -------------------------------------------------------------------------- */

const WIDTHS = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-5xl" } as const;

/**
 * A dialog, or a bottom sheet with `sheet`. While the session has ended it
 * steps aside for the passcode and comes back after it, so keep what is typed
 * in state above it, never in the dialog's own children.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  sheet,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  size?: keyof typeof WIDTHS;
  sheet?: boolean;
  children: ReactNode;
}) {
  const unlocked = useGateOpen();
  return (
    <D.Root open={open && unlocked} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-scrim backdrop-blur-[3px] data-[state=closed]:animate-[fade-out_150ms_ease-in] data-[state=open]:animate-[fade-in_200ms_ease-out]" />
        <D.Content
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden border-line bg-surface shadow-lg outline-none",
            sheet
              ? "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl border-t data-[state=open]:animate-[sheet-in-up_320ms_var(--ease-out-expo)]"
              : cn(
                  "top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border",
                  "data-[state=closed]:animate-[dialog-out_150ms_ease-in] data-[state=open]:animate-[dialog-in_260ms_var(--ease-out-expo)]",
                  WIDTHS[size],
                ),
          )}
        >
          {sheet && <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line-strong" />}
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <D.Title className="text-[16px] font-semibold tracking-[-0.01em] text-fg">{title}</D.Title>
              <D.Description className={description ? "mt-1 text-[13px] leading-relaxed text-fg-muted" : "sr-only"}>
                {description ?? title}
              </D.Description>
            </div>
            <D.Close
              aria-label="Close"
              className="-mt-1.5 -mr-2.5 rounded-lg p-2.5 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
            >
              <X className="size-4" aria-hidden />
            </D.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function DialogActions({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-5 mt-6 -mb-5 flex flex-col-reverse gap-2 border-t border-line bg-surface-sunken/60 px-5 py-3.5 sm:flex-row sm:justify-end">
      {children}
    </div>
  );
}

/** Asks before doing something. Stays open, showing progress, until it is done. */
export function Confirm({
  open,
  onOpenChange,
  title,
  children,
  confirm,
  danger,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  confirm: string;
  danger?: boolean;
  /** Return true to close; anything else leaves it open to try again. */
  onConfirm: () => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)} title={title}>
      <div className="space-y-3 text-sm leading-relaxed text-fg-muted">{children}</div>
      <DialogActions>
        <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const done = await onConfirm();
            setBusy(false);
            if (done) onOpenChange(false);
          }}
        >
          {confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
