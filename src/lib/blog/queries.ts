import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { DocumentSnapshot } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import {
  BLOG_CACHE_TAG,
  readingMinutes,
  plainExcerpt,
  type BlogPost,
  type BlogPostSummary,
} from "./shared";

const COLLECTION = "news";
/** Safety net: even without on-demand revalidation, data refreshes hourly. */
const REVALIDATE_SECONDS = 3600;

function toPost(doc: DocumentSnapshot): BlogPost | null {
  const d = doc.data();
  if (!d) return null;
  const content = typeof d.content === "string" ? d.content : "";
  return {
    id: doc.id,
    slug: d.slug || doc.id,
    title: d.title ?? "Untitled",
    excerpt: d.excerpt || plainExcerpt(content),
    content,
    imageUrl: d.imageUrl && !String(d.imageUrl).includes("placehold.co") ? d.imageUrl : undefined,
    category: d.category || "General",
    tags: Array.isArray(d.tags) ? d.tags : [],
    author: {
      name: d.author?.name || "Phoenix Team",
      photoURL: d.author?.photoURL || undefined,
    },
    publishedAt: Number(d.publishedAt) || Number(d.createdAt) || 0,
    updatedAt: d.updatedAt ? Number(d.updatedAt) : undefined,
    readingMinutes: readingMinutes(content),
    seo: d.seo ?? undefined,
  };
}

function toSummary(post: BlogPost): BlogPostSummary {
  const { content, seo, ...summary } = post;
  void content;
  void seo;
  return summary;
}

const fetchPublished = unstable_cache(
  async (): Promise<BlogPost[]> => {
    const snap = await adminDb
      .collection(COLLECTION)
      .where("isPublished", "==", true)
      .orderBy("publishedAt", "desc")
      .get();
    return snap.docs.map(toPost).filter((p): p is BlogPost => p !== null);
  },
  ["blog:published"],
  { tags: [BLOG_CACHE_TAG], revalidate: REVALIDATE_SECONDS }
);

/** Published posts without markdown bodies — small payload for listings. */
export const getPublishedSummaries = cache(async (): Promise<BlogPostSummary[]> => {
  try {
    return (await fetchPublished()).map(toSummary);
  } catch (error) {
    console.error("[blog] failed to load posts", error);
    return [];
  }
});

export type PostLookup =
  | { kind: "found"; post: BlogPost }
  | { kind: "redirect"; slug: string }
  | { kind: "missing" };

/**
 * Resolve a URL segment to a post. Looks up by slug from the cached list
 * (no extra Firestore read), and falls back to legacy document-id URLs,
 * which are redirected to the canonical slug URL.
 */
export const getPostBySlug = cache(async (slug: string): Promise<PostLookup> => {
  let posts: BlogPost[] = [];
  try {
    posts = await fetchPublished();
  } catch (error) {
    console.error("[blog] failed to load post", slug, error);
    return { kind: "missing" };
  }
  const bySlug = posts.find((p) => p.slug === slug);
  if (bySlug) return { kind: "found", post: bySlug };
  const byId = posts.find((p) => p.id === slug);
  if (byId) return { kind: "redirect", slug: byId.slug };
  return { kind: "missing" };
});

/** Related posts: same category first, then shared tags, then most recent. */
export async function getRelatedPosts(post: BlogPost, limit = 3): Promise<BlogPostSummary[]> {
  const all = await getPublishedSummaries();
  const tagSet = new Set(post.tags);
  return all
    .filter((p) => p.id !== post.id)
    .map((p) => ({
      p,
      score:
        (p.category === post.category ? 2 : 0) + p.tags.filter((t) => tagSet.has(t)).length,
    }))
    .sort((a, b) => b.score - a.score || b.p.publishedAt - a.p.publishedAt)
    .slice(0, limit)
    .map(({ p }) => p);
}
