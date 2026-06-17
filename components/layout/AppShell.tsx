"use client";

import { useState, useCallback } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import type { Locale, Dictionary } from "@/lib/i18n/dictionaries";

interface AppShellProps {
  locale: Locale;
  dict: Dictionary;
  children: React.ReactNode;
}

export function AppShell({ locale, dict, children }: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        locale={locale}
        dict={dict}
        collapsed={sidebarCollapsed}
        onToggle={toggleSidebar}
      />
      <div
        className="transition-all duration-300"
        style={{
          marginInlineStart: sidebarCollapsed ? "70px" : "260px",
        }}
      >
        <Topbar
          locale={locale}
          dict={dict}
          sidebarCollapsed={sidebarCollapsed}
        />
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
}
