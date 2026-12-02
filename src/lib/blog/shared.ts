/**
 * Blog utilities shared by the public site (server) and the admin editor (client).
 * Keep this file free of Firebase imports so it can be bundled anywhere.
 */

export const SITE_URL = "https://www.phoenixtoken.community";

/** Single source of truth for categories (admin form + public filters). */
export const BLOG_CATEGORIES = [
  "General",
  "Updates",
  "Announcements",
  "Development",
  "Tutorials",
  "Community",
  "Education",
  "Tech",
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

/** Cache tag used for all public blog data; revalidated when admins save. */
export const BLOG_CACHE_TAG = "blog";

export interface BlogAuthor {
  email?: string;
  name?: string;
  photoURL?: string;
}

/** Lightweight shape used by listing pages (no markdown body). */
export interface BlogPostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  imageUrl?: string;
  category: string;
  tags: string[];
  author: BlogAuthor;
  publishedAt: number;
  updatedAt?: number;
  readingMinutes: number;
}

export interface BlogPost extends BlogPostSummary {
  content: string;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
  };
}

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

export function countWords(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/[#>*_~`\-[\]()]/g, " ")
    .trim();
  return text ? text.split(/\s+/).length : 0;
}

export function readingMinutes(markdown: string): number {
  return Math.max(1, Math.ceil(countWords(markdown) / 200));
}

/** Plain-text summary of markdown, for meta descriptions and fallbacks. */
export function plainExcerpt(markdown: string, max = 160): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)]\([^)]*\)/g, "$1")
    .replace(/[#>*_~`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Plain text of a heading node's children, used to build stable anchor ids. */
export function headingId(text: string): string {
  return slugify(text) || "section";
}

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

/** Extract h2/h3 headings from markdown for a table of contents. */
export function extractToc(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    // h1 is rendered with an id too (as an h2), so it must take part in de-duplication.
    const match = /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const text = match[2].replace(/[*_`~]/g, "").replace(/\[([^\]]*)]\([^)]*\)/g, "$1");
    const base = headingId(text);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    const level = Math.max(2, match[1].length) as 2 | 3;
    items.push({ id: n ? `${base}-${n}` : base, text, level });
  }
  return items;
}

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** Deterministic date formatting (same output on server and client). */
export function formatPostDate(ms: number): string {
  return ms ? dateFmt.format(ms) : "";
}

export function postUrl(slug: string): string {
  return `/blog/${slug}`;
}
