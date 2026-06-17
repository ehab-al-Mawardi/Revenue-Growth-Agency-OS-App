"use client";

import { Languages } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n/dictionaries";

interface LanguageSwitcherProps {
  currentLocale: Locale;
}

export function LanguageSwitcher({ currentLocale }: LanguageSwitcherProps) {
  const pathname = usePathname();
  const router = useRouter();

  function switchTo(nextLocale: Locale) {
    if (nextLocale === currentLocale) return;
    // Replace the locale segment in the pathname
    const newPath = pathname.replace(
      new RegExp(`^/${currentLocale}`),
      `/${nextLocale}`
    );
    router.push(newPath);
  }

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => switchTo(currentLocale === "ar" ? "en" : "ar")}
        className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={
          currentLocale === "ar" ? "Switch to English" : "التبديل إلى العربية"
        }
      >
        <Languages className="h-4 w-4" />
        <span className="hidden sm:inline">
          {currentLocale === "ar" ? "EN" : "عربي"}
        </span>
      </button>
    </div>
  );
}
