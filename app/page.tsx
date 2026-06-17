import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default function RootPage() {
  const locale = cookies().get("NEXT_LOCALE")?.value === "ar" ? "ar" : "en";
  redirect(`/${locale}/dashboard`);
}
