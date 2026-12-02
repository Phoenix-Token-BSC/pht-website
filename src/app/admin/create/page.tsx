import { redirect } from "next/navigation";

// Legacy route (was a duplicate of the news list). Article creation lives at /admin/news/create.
export default function LegacyCreateRedirect() {
  redirect("/admin/news/create");
}
