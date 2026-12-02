import type { Metadata } from "next";
import { SITE_URL } from "@/lib/blog/shared";

export const metadata: Metadata = {
  title: "Phoenix Token Blog",
  description: "Insights, updates, and stories from the Phoenix Token ecosystem.",
  alternates: {
    canonical: `${SITE_URL}/blog`,
    types: { "application/rss+xml": `${SITE_URL}/blog/rss.xml` },
  },
  openGraph: {
    title: "Phoenix Token Blog",
    description: "Insights, updates, and stories from the Phoenix Token ecosystem.",
    url: `${SITE_URL}/blog`,
    type: "website",
  },
};

// The root layout already renders <html>/<body>; this layout only adds metadata.
export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
