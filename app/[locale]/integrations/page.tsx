import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export default function IntegrationsPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  const dict = getDictionary(locale);
  return <PlaceholderPage locale={locale} dict={dict} title={dict.nav.integrations} />;
}
