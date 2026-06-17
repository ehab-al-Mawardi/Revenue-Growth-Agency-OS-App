"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";
import { LanguageSwitcher } from "./LanguageSwitcher";
import type { Locale } from "@/lib/i18n/dictionaries";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface TopbarProps {
  locale: Locale;
  dict: Dictionary;
  sidebarCollapsed: boolean;
}

/**
 * Maps URL path segments to navigation label keys.
 * Used to display the current page title in the top bar.
 */
function getPageTitle(
  pathname: string,
  locale: Locale,
  dict: Dictionary
): string {
  const path = pathname.replace(`/${locale}`, "") || "/";
  const segments = path.split("/").filter(Boolean);
  const mainSegment = segments[0];

  const titleMap: Record<string, keyof Dictionary["nav"]> = {
    dashboard: "dashboard",
    users: "users",
    clients: "clients",
    projects: "projects",
    tasks: "tasks",
    agents: "agents",
    approvals: "approvals",
    vault: "vault",
    reports: "reports",
    memory: "memory",
    integrations: "integrations",
    settings: "settings",
  };

  if (mainSegment && mainSegment in titleMap) {
    return dict.nav[titleMap[mainSegment]];
  }

  return dict.nav.dashboard;
}

export function Topbar({ locale, dict, sidebarCollapsed }: TopbarProps) {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname, locale, dict);

  return (
    <header
      className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-border bg-background px-4 transition-all duration-300"
      style={{
        marginInlineStart: sidebarCollapsed ? "70px" : "260px",
      }}
    >
      <div className="flex-1">
        <h1 className="text-lg font-semibold text-foreground">{pageTitle}</h1>
      </div>
      <div className="flex items-center gap-2">
        <LanguageSwitcher currentLocale={locale} />
        <ThemeToggle />
      </div>
    </header>
  );
}
