import { DoorOpen, LayoutDashboard, RefreshCw, Route, UserMinus, Users2, type LucideIcon } from "lucide-react";
import type { PeopleView } from "@/lib/console/people";

export interface NavItem {
  href: string;
  label: string;
  /** For the phone's tab bar. */
  short: string;
  icon: LucideIcon;
  /** Shows how many people are in this view. */
  view?: PeopleView;
}

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [{ href: "/hr/admin", label: "Overview", short: "Home", icon: LayoutDashboard }],
  },
  {
    section: "People",
    items: [
      { href: "/hr/admin/people", label: "Everyone", short: "People", icon: Users2, view: "everyone" },
      { href: "/hr/admin/onboarding", label: "Onboarding", short: "Onboarding", icon: Route, view: "onboarding" },
      { href: "/hr/admin/leaving", label: "Leaving soon", short: "Leaving", icon: DoorOpen, view: "leaving" },
      { href: "/hr/admin/removed", label: "Removed", short: "Removed", icon: UserMinus, view: "removed" },
    ],
  },
  {
    section: "Settings",
    items: [{ href: "/hr/admin/settings", label: "Logins & storage", short: "Settings", icon: RefreshCw }],
  },
];

export const PAGES = NAV.flatMap((section) => section.items);
