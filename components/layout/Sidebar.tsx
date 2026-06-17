"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  FolderKanban,
  ListTodo,
  Bot,
  CheckSquare,
  Shield,
  BarChart3,
  Brain,
  Puzzle,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { Locale } from "@/lib/i18n/dictionaries";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface NavItem {
  key: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: keyof Dictionary["nav"];
}

const navItems: NavItem[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard, labelKey: "dashboard" },
  { key: "users", href: "/users", icon: Users, labelKey: "users" },
  { key: "clients", href: "/clients", icon: Briefcase, labelKey: "clients" },
  { key: "projects", href: "/projects", icon: FolderKanban, labelKey: "projects" },
  { key: "tasks", href: "/tasks", icon: ListTodo, labelKey: "tasks" },
  { key: "agents", href: "/agents", icon: Bot, labelKey: "agents" },
  { key: "approvals", href: "/approvals", icon: CheckSquare, labelKey: "approvals" },
  { key: "vault", href: "/vault", icon: Shield, labelKey: "vault" },
  { key: "reports", href: "/reports", icon: BarChart3, labelKey: "reports" },
  { key: "memory", href: "/memory", icon: Brain, labelKey: "memory" },
  { key: "integrations", href: "/integrations", icon: Puzzle, labelKey: "integrations" },
  { key: "settings", href: "/settings", icon: Settings, labelKey: "settings" },
];

interface SidebarProps {
  locale: Locale;
  dict: Dictionary;
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ locale, dict, collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();

  function isActive(href: string): boolean {
    return pathname === `/${locale}${href}` || pathname.startsWith(`/${locale}${href}/`);
  }

  return (
    <aside
      className={cn(
        "sidebar fixed inset-y-0 start-0 z-30 flex flex-col border-e border-border bg-sidebar transition-all duration-300",
        collapsed ? "w-[70px]" : "w-[260px]"
      )}
    >
      {/* Logo / Brand */}
      <div
        className={cn(
          "flex h-14 items-center border-b border-sidebar-border px-4",
          collapsed ? "justify-center" : "gap-3"
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
          OS
        </div>
        {!collapsed && (
          <span className="font-semibold text-sidebar-foreground truncate">
            {dict.common.appName}
          </span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-4">
        <ul className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <li key={item.key}>
                <Link
                  href={`/${locale}${item.href}`}
                  className={cn(
                    "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    collapsed ? "justify-center" : "gap-3",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                  title={collapsed ? dict.nav[item.labelKey] : undefined}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span>{dict.nav[item.labelKey]}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Collapse toggle */}
      <div className="border-t border-sidebar-border p-2">
        <button
          onClick={onToggle}
          className={cn(
            "flex w-full items-center rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors",
            collapsed ? "justify-center" : "gap-3"
          )}
          aria-label={collapsed ? dict.sidebar.expand : dict.sidebar.collapse}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>{dict.sidebar.collapse}</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
