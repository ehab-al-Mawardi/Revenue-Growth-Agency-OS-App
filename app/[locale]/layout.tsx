import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getDictionary,
  getLocaleDirection,
  locales,
  type Locale,
} from "@/lib/i18n/dictionaries";
import { AppShell } from "@/components/layout/AppShell";

interface LocaleLayoutProps {
  children: React.ReactNode;
  params: { locale: string };
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Metadata {
  const locale = params.locale as Locale;
  const dict = getDictionary(locale);
  const dir = getLocaleDirection(locale);

  return {
    title: {
      default: dict.common.appName,
      template: `%s | ${dict.common.appName}`,
    },
    description: dict.common.appDescription,
    openGraph: {
      title: dict.common.appName,
      description: dict.common.appDescription,
      locale: locale === "ar" ? "ar_SA" : "en_US",
    },
    // Set text direction metadata
    other: {
      "dir": dir,
    },
  };
}

export default function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const locale = params.locale as Locale;

  // Validate locale
  if (!locales.includes(locale)) {
    notFound();
  }

  const dict = getDictionary(locale);

  return <AppShell locale={locale} dict={dict}>{children}</AppShell>;
}
