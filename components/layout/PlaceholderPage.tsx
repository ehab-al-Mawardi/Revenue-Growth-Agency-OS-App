import Link from "next/link";
import { Construction } from "lucide-react";
import type { Locale, Dictionary } from "@/lib/i18n/dictionaries";

interface PlaceholderPageProps {
  locale: Locale;
  dict: Dictionary;
  title: string;
}

export function PlaceholderPage({ locale, dict, title }: PlaceholderPageProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
        <Construction className="h-8 w-8 text-muted-foreground" />
      </div>
      <h2 className="mt-6 text-2xl font-bold text-foreground">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground max-w-md text-center">
        {dict.placeholder.description}
      </p>
      <Link
        href={`/${locale}/dashboard`}
        className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
      >
        {dict.placeholder.backToDashboard}
      </Link>
    </div>
  );
}
