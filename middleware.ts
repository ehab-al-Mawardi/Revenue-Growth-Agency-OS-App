import { NextRequest, NextResponse } from "next/server";

const supportedLocales = ["ar", "en"] as const;
type SupportedLocale = (typeof supportedLocales)[number];

function getLocale(request: NextRequest): SupportedLocale {
  // Check if the pathname already has a locale prefix
  const pathname = request.nextUrl.pathname;
  const pathLocale = supportedLocales.find(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );
  if (pathLocale) return pathLocale;

  // Check the cookie for a stored preference
  const cookieLocale = request.cookies.get("NEXT_LOCALE")?.value;
  if (cookieLocale && supportedLocales.includes(cookieLocale as SupportedLocale)) {
    return cookieLocale as SupportedLocale;
  }

  // Check Accept-Language header
  const acceptLanguage = request.headers.get("accept-language") || "";
  if (acceptLanguage.includes("ar")) return "ar";

  return "en";
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Skip middleware for static files, _next, api, etc.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/static") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Check if the pathname already has a locale
  const pathnameHasLocale = supportedLocales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  if (pathnameHasLocale) {
    // Set cookie for persistence
    const locale = pathname.split("/")[1] as SupportedLocale;
    const response = NextResponse.next();
    response.cookies.set("NEXT_LOCALE", locale, {
      path: "/",
      maxAge: 365 * 24 * 60 * 60, // 1 year
    });
    return response;
  }

  // Redirect to the detected locale
  const locale = getLocale(request);
  const newUrl = new URL(`/${locale}${pathname === "/" ? "/dashboard" : pathname}`, request.url);
  newUrl.search = request.nextUrl.search;

  const response = NextResponse.redirect(newUrl);
  response.cookies.set("NEXT_LOCALE", locale, {
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  });

  return response;
}

export const config = {
  matcher: ["/((?!_next|api|static|favicon.ico).*)"],
};
