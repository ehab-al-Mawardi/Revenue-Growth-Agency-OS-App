import ar from "./ar.json";
import en from "./en.json";

export type Locale = "ar" | "en";

export const locales: Locale[] = ["ar", "en"];

export const defaultLocale: Locale = "en";

export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = {
  ar: ar as Dictionary,
  en,
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries[defaultLocale];
}

export function getLocaleDirection(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

export const localeNames: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
};

export const localeLabels: Record<Locale, { native: string; english: string }> = {
  ar: { native: "العربية", english: "Arabic" },
  en: { native: "English", english: "English" },
};
